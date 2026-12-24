// dsh-auto-tick —— 精简宿主插件（v6）
//
// 一个文件装完：配置解析 / 单一调度循环 / 计划闸 / 槽守卫 / 会话投递 / 回执历史 / HTTP 路由。
// 设计取舍：不再有 lib/、多目标驱动、外部计划任务、切票、槽位池、croner。
// 规则只留三条：命中前的计划闸（plan-next 判 done/plan/exec）+ 槽守卫（guard 判 done/run）+ 会话空闲。
// 所有工作区路径/文件名都从 preset 的 advanceLayout 读取，不在插件里写死任何仓库路径。

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'

function runNodeTool(args, opts) {
  return new Promise((resolve) => {
    let settled = false
    try {
      const child = execFile(process.execPath, args, {
        cwd: opts && opts.cwd, encoding: 'utf8', timeout: opts && opts.timeout,
        windowsHide: true, maxBuffer: 8 * 1024 * 1024,
      }, (error, stdout, stderr) => {
        if (settled) return
        settled = true
        let status = 0
        let err = null
        if (error) {
          if (typeof error.code === 'number') status = error.code
          else { err = error; status = (typeof child.exitCode === 'number') ? child.exitCode : null }
        }
        resolve({ error: err, status, stdout: String(stdout || ''), stderr: String(stderr || '') })
      })
    } catch (e) { resolve({ error: e, status: null, stdout: '', stderr: '' }) }
  })
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROUTE_PREFIX = '/plugin-auto-tick'
const ROUTES = {
  status: ROUTE_PREFIX + '/status',
  history: ROUTE_PREFIX + '/history',
  config: ROUTE_PREFIX + '/config',
  sessions: ROUTE_PREFIX + '/sessions',
  cards: ROUTE_PREFIX + '/cards',
  enable: ROUTE_PREFIX + '/enable',
  arm: ROUTE_PREFIX + '/arm',
  disarm: ROUTE_PREFIX + '/disarm',
  tick: ROUTE_PREFIX + '/tick',
  dryRun: ROUTE_PREFIX + '/dry-run',
  bootstrap: ROUTE_PREFIX + '/bootstrap',
}

const DEFAULT_LAYOUT = {
  planDir: '.auto-tick/plans',
  planNameTemplate: '{date}.md',
  planSegments: [],
  runsDir: '.auto-tick/runs',
  disciplineRel: '.auto-tick/DISCIPLINE.md',
  guardRel: '',
  closeRel: '',
  cardDir: ['.auto-tick', 'cards'],
  configProbeRel: '',
  snapshotToolRel: '',
  clockToolRel: '',
  nextToolRel: '',
}

const ADVANCE_LEVELS = ['aggressive', 'standard', 'cautious']
const QUALITY_FLOOR = [
  '判据照跑：该跑的验证一条不省',
  '安全默认留痕：自己定的写清依据与回滚',
  '自证四读数：用例数/失败数/脚本数/违规数如实报',
  '拿不准小步：不确定就做最小改动并说明',
  '交付前自检：构建/语法/关键路径先过一遍',
]

const KEY_PRIORITY = ['_note', '_howto', 'version', 'preset', 'managedBy', 'workspace', 'session',
  'intervalMinutes', 'timeoutMinutes', 'peak', 'quietHours', 'retention', 'trigger',
  'advanceLevel', 'askUserHours', 'lightHours', 'uiLocale', 'advanceLayout']

const ALLOWED_PATCH = ['managedBy', 'intervalMinutes', 'timeoutMinutes', 'peak', 'quietHours', 'retention',
  'trigger', 'workspace', 'advanceLevel', 'askUserHours', 'lightHours', 'advanceLayout',
  'uiLocale', 'session']

const MERGEABLE_PATCH = new Set(['trigger', 'session', 'peak', 'quietHours', 'retention', 'advanceLayout'])

const RUNTIME_TRIGGER_KEYS = ['sessionRunning', 'lastBusyAt', 'lastDeliver', 'nextRetryAt', 'state', 'linked',
  'deliverMode', 'lastError', 'lastSkip', 'advancing', 'armed', 'running', 'pending', 'pendingUntil', 'secondsLeft']

// ---------------- 小工具 ----------------
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const pad2 = (n) => String(n).padStart(2, '0')
const dayKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
const hourKey = (d) => dayKey(d) + '-' + pad2(d.getHours()) + '00'
const sha1 = (s) => crypto.createHash('sha1').update(String(s || ''), 'utf8').digest('hex')
const posix = (p) => String(p || '').replace(/\\/g, '/')
const samePath = (a, b) => {
  if (!a || !b) return false
  const norm = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
  return norm(a) === norm(b)
}
const baseName = (p) => {
  const parts = String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').split('/')
  return parts[parts.length - 1] || ''
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {} } catch { return null }
}
function writeJsonAtomic(file, obj) {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true })
  const tmp = file + '.tmp-' + process.pid + '-' + Math.random().toString(36).slice(2, 8)
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n', 'utf8')
  try { fs.renameSync(tmp, file) } catch (e) { try { fs.rmSync(tmp, { force: true }) } catch { /* ignore */ } throw e }
}
function orderLike(prev, next) {
  const out = {}
  for (const k of KEY_PRIORITY) if (Object.prototype.hasOwnProperty.call(next, k)) out[k] = next[k]
  for (const k of Object.keys(prev || {})) {
    if (!Object.prototype.hasOwnProperty.call(out, k) && Object.prototype.hasOwnProperty.call(next, k)) out[k] = next[k]
  }
  for (const k of Object.keys(next)) if (!Object.prototype.hasOwnProperty.call(out, k)) out[k] = next[k]
  return out
}
function diffKeys(a, b, prefix, out) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})])
  for (const k of keys) {
    const key = prefix ? prefix + '.' + k : k
    const av = a ? a[k] : undefined
    const bv = b ? b[k] : undefined
    const ao = av && typeof av === 'object' && !Array.isArray(av)
    const bo = bv && typeof bv === 'object' && !Array.isArray(bv)
    if (ao && bo) diffKeys(av, bv, key, out)
    else if (JSON.stringify(av) !== JSON.stringify(bv)) out.push(key)
  }
  return out
}
function inMinutes(mins, ranges) {
  for (const r of ranges || []) {
    if (!r) continue
    const m = String(r).match(/^(\d{1,2}):(\d{2})\s*[-~]\s*(\d{1,2}):(\d{2})$/)
    if (m) {
      const a = Number(m[1]) * 60 + Number(m[2]); const b = Number(m[3]) * 60 + Number(m[4])
      if (a <= b ? (mins >= a && mins < b) : (mins >= a || mins < b)) return true
    } else {
      const mm = String(r).match(/^(\d{1,2}):(\d{2})$/)
      if (mm && mins === Number(mm[1]) * 60 + Number(mm[2])) return true
    }
  }
  return false
}
function quietRangesOf(q) {
  if (!Array.isArray(q)) return []
  if (q.length >= 2 && /^\d{1,2}:\d{2}$/.test(String(q[0]).trim()) && /^\d{1,2}:\d{2}$/.test(String(q[1]).trim())) {
    return [String(q[0]).trim() + '-' + String(q[1]).trim()]
  }
  const out = []
  for (const x of q) {
    const s = String(x == null ? '' : x).trim()
    if (/^\d{1,2}:\d{2}\s*[-~]\s*\d{1,2}:\d{2}$/.test(s) || /^\d{1,2}:\d{2}$/.test(s)) out.push(s)
  }
  return out
}
function normalizeLayout(raw) {
  const out = Object.assign({}, DEFAULT_LAYOUT, raw || {})
  if (typeof out.cardDir === 'string') out.cardDir = out.cardDir.split('/').filter(Boolean)
  if (!Array.isArray(out.cardDir)) out.cardDir = DEFAULT_LAYOUT.cardDir.slice()
  if (!Array.isArray(out.planSegments)) out.planSegments = []
  return out
}
function absIn(root, rel) {
  const s = String(rel || '').trim()
  if (!s) return ''
  return path.isAbsolute(s) ? s : path.join(root, ...s.split('/'))
}
function validatePatch(p) {
  const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b
  const time = '(?:[01]\\d|2[0-3]):[0-5]\\d'
  const rangeRe = new RegExp('^' + time + '-(?:' + time + '|24:00)$')
  const clockRe = new RegExp('^' + time + '$')
  for (const [k, a, b] of [['intervalMinutes', 1, 1440], ['timeoutMinutes', 0, 1440]]) {
    if (p[k] !== undefined && !num(p[k], a, b)) return k
  }
  if (p.advanceLevel !== undefined && !ADVANCE_LEVELS.includes(p.advanceLevel)) return 'advanceLevel'
  for (const k of ['askUserHours', 'lightHours']) {
    if (p[k] !== undefined && (typeof p[k] !== 'string' || !rangeRe.test(p[k]))) return k
  }
  if (p.quietHours !== undefined && p.quietHours !== null) {
    const arr = typeof p.quietHours === 'string' ? [p.quietHours] : p.quietHours
    if (!Array.isArray(arr) || !arr.every((x) => typeof x === 'string' && (rangeRe.test(x) || clockRe.test(x)))) return 'quietHours'
  }
  if (p.session !== undefined) {
    if (!p.session || typeof p.session !== 'object' || Array.isArray(p.session)) return 'session'
    if (p.session.mode !== undefined && !['new', 'attach'].includes(p.session.mode)) return 'session.mode'
  }
  if (p.peak !== undefined) {
    const pk = p.peak
    if (!pk || typeof pk !== 'object' || Array.isArray(pk)) return 'peak'
    if (pk.ranges !== undefined && (!Array.isArray(pk.ranges) || !pk.ranges.every((x) => typeof x === 'string' && rangeRe.test(x)))) return 'peak.ranges'
    if (pk.workdays !== undefined && (!Array.isArray(pk.workdays) || !pk.workdays.every((n) => Number.isInteger(n) && n >= 0 && n <= 7))) return 'peak.workdays'
    if (pk.holidays !== undefined && (!Array.isArray(pk.holidays) || !pk.holidays.every((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)))) return 'peak.holidays'
  }
  if (p.trigger !== undefined) {
    const t = p.trigger
    if (!t || typeof t !== 'object' || Array.isArray(t)) return 'trigger'
    if (t.mode !== undefined && !['onIdle', 'interval'].includes(t.mode)) return 'trigger.mode'
    for (const k of ['enabled', 'continueNext', 'requireSession']) {
      if (t[k] !== undefined && typeof t[k] !== 'boolean') return 'trigger.' + k
    }
    for (const [k, a, b] of [['idleDelaySeconds', 0, 86400], ['armDelaySeconds', 1, 300], ['retryMinutes', 1, 1440], ['continueMaxPerHour', 1, 60], ['continueGapSeconds', 0, 3600]]) {
      if (t[k] !== undefined && !num(t[k], a, b)) return 'trigger.' + k
    }
    for (const k of ['card', 'deliver', 'sessionId']) {
      if (t[k] !== undefined && typeof t[k] !== 'string') return 'trigger.' + k
    }
  }
  return ''
}

// ---------------- preset / 工作区解析 ----------------
function loadPreset(name, workspace) {
  const raw = String(name || '').trim() || 'generic'
  const candidates = []
  if (raw.includes('/') || raw.includes('\\') || raw.endsWith('.json')) {
    candidates.push(path.isAbsolute(raw) ? raw : path.join(workspace || HERE, raw))
    candidates.push(path.join(HERE, 'presets', path.basename(raw)))
  } else {
    candidates.push(path.join(HERE, 'presets', raw + '.json'))
    if (workspace) candidates.push(path.join(workspace, '.auto-tick', raw + '.json'))
  }
  for (const f of candidates) {
    const j = readJson(f)
    if (j) return j
  }
  return null
}
function workspaceFromPointers() {
  try {
    const base = path.join(os.homedir(), '.dsh', 'profiles')
    for (const name of fs.readdirSync(base)) {
      const f = path.join(base, name, 'auto-tick-workspace.txt')
      try {
        const line = fs.readFileSync(f, 'utf8').split(/\r?\n/)[0].trim()
        if (line && fs.existsSync(line)) return line
      } catch { /* next profile */ }
    }
  } catch { /* no profiles dir */ }
  return null
}
function workspaceFromSelf() {
  let cur = HERE
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(cur, '.git'))) return cur
    if (fs.existsSync(path.join(cur, '.auto-tick', 'config.json'))) return cur
    const up = path.dirname(cur)
    if (!up || up === cur) break
    cur = up
  }
  return null
}
function resolveWorkspace(ctx, pluginConfig) {
  const env = process.env
  const candidates = []
  const push = (v) => { if (typeof v === 'string' && v.trim()) candidates.push(v.trim()) }
  push(pluginConfig && pluginConfig.workspace)
  push(env.AUTO_TICK_WORKSPACE)
  let wd = null
  try { wd = ctx.workingDirectory && (ctx.workingDirectory.current ? ctx.workingDirectory.current() : ctx.workingDirectory.defaultDirectory ? ctx.workingDirectory.defaultDirectory() : null) } catch { wd = null }
  push(wd)
  push(workspaceFromPointers())
  push(workspaceFromSelf())
  push(process.cwd())
  for (const c of candidates) {
    try { if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return c } catch { /* next */ }
  }
  return null
}

// ---------------- 窗口判定（忙闲 / 推进等级） ----------------
function inWorkday(peak, now) {
  const holidays = Array.isArray(peak && peak.holidays) ? peak.holidays : []
  if (holidays.some((h) => String(h == null ? '' : h).trim() === dayKey(now))) return false
  const raw = Number(now.getDay())
  const wd = raw === 0 ? 7 : raw // 统一 1=Mon..7=Sun（UI parseDays 同口径）
  const days = (Array.isArray(peak && peak.workdays) && peak.workdays.length ? peak.workdays : [1, 2, 3, 4, 5]).map((n) => Number(n) === 0 ? 7 : Number(n))
  return days.includes(wd)
}
function windowState(cfg, now) {
  const at = now instanceof Date ? now : new Date(now || Date.now())
  const mins = at.getHours() * 60 + at.getMinutes()
  const peak = cfg.peak || {}
  const inPeak = inWorkday(peak, at) && inMinutes(mins, peak.ranges || [])
  const inQuiet = inMinutes(mins, quietRangesOf(cfg.quietHours))
  const load = inPeak ? 'peak' : 'offpeak'
  const mode = inQuiet ? 'quiet' : (inPeak ? 'peak' : 'offpeak')
  return { inQuiet, inPeak, load, mode }
}
function advanceInfo(cfg, now, running) {
  const level = ADVANCE_LEVELS.includes(cfg.advanceLevel) ? cfg.advanceLevel : 'standard'
  const win = windowState(cfg, now)
  return {
    level,
    running: running === true,
    heavyAllowed: !win.inPeak,
    levels: ADVANCE_LEVELS.slice(),
    default: 'standard',
    qualityFloor: QUALITY_FLOOR.slice(),
  }
}

// ---------------- 插件主体 ----------------
export const name = 'auto-tick'
export const inject = ['workspaceRegistry']

export function apply(ctx, pluginConfig = {}) {
  const env = process.env
  const workspace = resolveWorkspace(ctx, pluginConfig)
  const stateRoot = workspace || process.cwd()
  const explicitFile = (pluginConfig && pluginConfig.configFile) || null
  const baseFile = explicitFile
    ? (path.isAbsolute(explicitFile) ? explicitFile : path.resolve(stateRoot, explicitFile))
    : path.join(stateRoot, '.auto-tick', 'config.json')
  const fileConfig = readJson(baseFile) || {}
  const presetName = pluginConfig.preset || env.AUTO_TICK_PRESET || fileConfig.preset || 'generic'
  const preset = loadPreset(presetName, workspace) || {}
  const presetLayout = normalizeLayout(preset.advanceLayout || {})
  const probeRel = presetLayout.configProbeRel
  const probeFile = workspace && probeRel ? path.join(workspace, ...probeRel.split('/')) : null
  const configFile = preset.configFile
    ? (path.isAbsolute(preset.configFile) ? preset.configFile : path.resolve(stateRoot, preset.configFile))
    : (probeFile && fs.existsSync(probeFile) ? probeFile : baseFile)
  const planSync = pluginConfig.planSync !== false
  const kickOnEnable = pluginConfig.kickOnEnable !== false

  const svc = (n) => { try { return ctx.get(n) } catch { return null } }

  function rootForRaw(raw) {
    try {
      const w = raw && raw.workspace
      if (typeof w === 'string' && w.trim() && fs.existsSync(w.trim()) && fs.statSync(w.trim()).isDirectory()) return w.trim()
    } catch { /* fallback */ }
    return workspace || stateRoot
  }
  function rootNow() { return rootForRaw(readJson(configFile) || {}) }
  function rawConfig() { return readJson(configFile) || fileConfig || {} }
  function layoutOf(cfg) {
    return normalizeLayout(Object.assign({}, presetLayout, (cfg && cfg.advanceLayout) || {}))
  }
  function mergeConfig(raw) {
    const obj = Object.assign({}, preset, raw || {})
    for (const k of ['trigger', 'session', 'peak', 'retention', 'advanceLayout']) {
      if (raw && raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k])) {
        obj[k] = Object.assign({}, (preset[k] && typeof preset[k] === 'object' && !Array.isArray(preset[k])) ? preset[k] : {}, raw[k])
      }
    }
    obj.workspace = rootForRaw(raw)
    obj.cwd = obj.workspace
    if (!obj.trigger || typeof obj.trigger !== 'object') obj.trigger = {}
    return obj
  }
  function effectiveConfig() { return mergeConfig(rawConfig()) }
  function stateDirNow() {
    const cfg = effectiveConfig()
    return absIn(rootNow(), cfg.stateDir || preset.stateDir || '.auto-tick/state')
  }
  function configRevision() {
    try { return sha1(fs.readFileSync(configFile, 'utf8')).slice(0, 12) } catch { return '' }
  }
  function slotName(cfg) {
    const t = (cfg && cfg.trigger) || {}
    return String(t.card || '').trim() || 'tick-1h'
  }

  // ---- 状态存储：stateDir/trigger.json + stateDir/history.jsonl ----
  let stateDir = stateDirNow()
  let stateFile = path.join(stateDir, 'trigger.json')
  let historyFile = path.join(stateDir, 'history.jsonl')
  try { fs.mkdirSync(stateDir, { recursive: true }) } catch { /* ignore */ }
  function normalizeState(s) {
    const out = s || {}
    out.continues = Array.isArray(out.continues) ? out.continues : []
    out.deliveries = Number(out.deliveries) || 0
    out.errors = Number(out.errors) || 0
    delete out.skips
    return out
  }
  let state = normalizeState(readJson(stateFile) || {})
  function saveState() {
    try {
      fs.mkdirSync(stateDir, { recursive: true })
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n', 'utf8')
    } catch { /* 状态写盘失败不影响投递 */ }
  }
  function historyAppend(rec) {
    try {
      fs.mkdirSync(stateDir, { recursive: true })
      const line = JSON.stringify(Object.assign({ at: new Date().toISOString(), ts: Date.now() }, rec)) + '\n'
      fs.appendFileSync(historyFile, line, 'utf8')
      const cfg = effectiveConfig()
      const max = Number(cfg.retention && cfg.retention.records) || 500
      try {
        const lines = fs.readFileSync(historyFile, 'utf8').split(/\r?\n/).filter(Boolean)
        if (lines.length > max) fs.writeFileSync(historyFile, lines.slice(lines.length - max).join('\n') + '\n', 'utf8')
      } catch { /* ignore */ }
    } catch { /* ignore */ }
  }
  function historyRead(before, limit) {
    let lines = []
    try { lines = fs.readFileSync(historyFile, 'utf8').split(/\r?\n/).filter(Boolean) } catch { lines = [] }
    const items = []
    for (let i = lines.length - 1; i >= 0; i--) {
      let rec = null
      try { rec = JSON.parse(lines[i]) } catch { continue }
      if (!rec) continue
      if (before && Number(rec.ts) >= before) continue
      items.push({
        at: rec.at, ts: rec.ts, kind: rec.kind || '', ok: rec.ok === true, code: rec.code || '',
        slot: rec.slot || '', plan: rec.plan || '', message: rec.message || '',
      })
      if (items.length >= limit) break
    }
    return { items, total: lines.length, nextBefore: items.length ? items[items.length - 1].ts : null }
  }

  // ---- 会话 helper ----
  function fullSessions() {
    try { const s = svc('sessions'); return (s && s.list && s.list()) || [] } catch { return [] }
  }
  function sessionSeq(id) {
    try { const s = svc('sessions'); const v = s && s.get && s.get(id); return v ? (Number(v.seq) || 0) : null } catch { return null }
  }
  function sessionCreatedAt(id) {
    try { const s = svc('sessions'); const v = s && s.get && s.get(id); const h = v && v.header; return h ? (Number(h.createdAt) || 0) : 0 } catch { return 0 }
  }
  function sessionUpdatedAt(id) {
    try { const s = svc('sessions'); const v = s && s.get && s.get(id); const h = v && v.header; return h ? (Number(h.updatedAt) || 0) : 0 } catch { return 0 }
  }
  function titleOfSession(id) {
    try {
      const titles = svc('sessionTitle'); const sessions = svc('sessions')
      if (!titles || !sessions || !sessions.get) return ''
      const session = sessions.get(id)
      if (!session) return ''
      const snap = titles.get(session)
      return (snap && snap.title) || ''
    } catch { return '' }
  }
  function sessionItems(cfg) {
    const c = cfg || effectiveConfig()
    const ws = c.workspace || rootNow()
    const keep = String((c.trigger && c.trigger.sessionId) || '')
    const rawList = fullSessions()
    const items = []
    const seen = new Set()
    for (const s of rawList) {
      if (!s || !s.id) continue
      const header = s.header || {}
      if (header.parentSession) continue
      const cwd = String(header.cwd || '')
      if (ws && cwd && !samePath(cwd, ws)) continue
      const id = String(s.id)
      seen.add(id)
      items.push({
        id, title: String(titleOfSession(id) || '') || baseName(cwd) || id, cwd,
        seq: Number(s.seq) || 0, createdAt: Number(header.createdAt) || 0,
        updatedAt: Number(header.updatedAt) || 0, live: true, stale: false, selected: Boolean(keep) && id === keep,
      })
    }
    if (keep && !seen.has(keep)) {
      const known = rawList.find((s) => s && String(s.id) === keep)
      const reason = known ? ((known.header && known.header.parentSession) ? 'subagent' : 'other-workspace') : 'not-live'
      items.push({ id: keep, title: '(已选 · 不在候选内)', cwd: String((known && known.header && known.header.cwd) || ws || ''), seq: -1, createdAt: 0, live: false, stale: true, reason, selected: true })
    }
    items.sort((a, b) => (b.seq - a.seq) || (b.createdAt - a.createdAt))
    return { workspace: ws, items, choice: checkSessionChoice(items, keep) }
  }
  function checkSessionChoice(items, sessionId) {
    const id = String(sessionId || '').trim()
    if (!id) return { ok: false, code: 'no-session' }
    const hit = (items || []).find((x) => x.id === id)
    if (!hit) return { ok: false, code: 'session-not-in-workspace' }
    if (hit.stale) {
      return { ok: false, code: hit.reason === 'subagent' ? 'session-is-subagent' : hit.reason === 'other-workspace' ? 'session-not-in-workspace' : 'session-not-live' }
    }
    return { ok: true, code: 'ok' }
  }
  function rootSessions() {
    try {
      const roots = svc('agents').roots() || []
      return roots.map((a) => ({
        id: String(a.id), seq: sessionSeq(a.id) || 0,
        createdAt: sessionCreatedAt(a.id), updatedAt: sessionUpdatedAt(a.id),
      }))
    } catch { return [] }
  }
  function pickTarget(cfg) {
    const trig = (cfg && cfg.trigger) || {}
    const modeRaw = String((cfg && cfg.session && cfg.session.mode) || 'attach')
    let id = String(trig.sessionId || '').trim()
    if (modeRaw === 'new') {
      const roots = rootSessions()
      if (roots.length) {
        const newest = roots.slice().sort((a, b) => (b.createdAt - a.createdAt) || (b.updatedAt - a.updatedAt) || (a.seq - b.seq))[0]
        return { id: newest.id, why: 'follow-newest' }
      }
      return { id: id || '', why: id ? 'pinned-fallback' : 'no-session-selected' }
    }
    if (id) return { id, why: 'pinned' }
    if (trig.requireSession === false) {
      const roots = rootSessions()
      if (roots.length) {
        const top = roots.slice().sort((a, b) => b.seq - a.seq)[0]
        return { id: top.id, why: 'newest-unlocked' }
      }
    }
    return { id: '', why: 'no-session-selected' }
  }
  async function sessionRunning(sessionId) {
    const ctl = svc('sessionController')
    if (!ctl || typeof ctl.list !== 'function') return null
    try {
      const signal = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(5000) : new AbortController().signal
      const out = await ctl.list({}, signal)
      const rows = (out && out.items) || []
      const hit = rows.find((r) => r && String(r.sessionId) === String(sessionId))
      return hit ? hit.running === true : null
    } catch { return null }
  }
  // ---- 计划闸 ----
  async function planFileToday(cfg, rootArg) {
    const L = layoutOf(cfg)
    const root = rootArg || rootNow()
    try {
      const st = await planState(cfg, root)
      if (st && st.file) return st.file
    } catch { /* fallback */ }
    const dir = absIn(root, L.planDir)
    const date = dayKey(new Date())
    const tmpl = String(L.planNameTemplate || '{date}.md')
    const seg = (L.planSegments && L.planSegments[0]) || ''
    return path.join(dir, tmpl.replace('{date}', date).replace('{segment}', seg))
  }
  function carryoverItemsOf(L, rootArg) {
    const p = path.join(absIn(rootArg || rootNow(), L.planDir), '_runs', 'carryover.json')
    try {
      const j = JSON.parse(fs.readFileSync(p, 'utf8'))
      const out = []
      for (const e of Array.isArray(j && j.entries) ? j.entries : []) {
        for (const x of (Array.isArray(e && e.items) ? e.items : [])) {
          if (x != null && String(x).trim()) out.push(String(x))
        }
      }
      return out
    } catch { return [] }
  }

  async function builtinPlan(cfg, rootArg) {
    const L = layoutOf(cfg)
    const root = rootArg || rootNow()
    const now = new Date()
    let clock = null
    const clockTool = L.clockToolRel ? absIn(root, L.clockToolRel) : null
    if (clockTool && fs.existsSync(clockTool)) {
      try {
        const r = await runNodeTool([clockTool, '--json'], { cwd: root, timeout: 10000 })
        if (!r.error && r.stdout) clock = JSON.parse(r.stdout)
      } catch { clock = null }
    }
    const date = (clock && clock.date) || dayKey(now)
    const planDate = (clock && clock.planDate) || date
    const inWindow = clock ? clock.inWindow !== false : true
    const segment = (clock && clock.segment) || null
    const tmpl = String(L.planNameTemplate || '{date}.md')
    const dir = absIn(root, L.planDir)
    let file = null
    const segs = (L.planSegments && L.planSegments.length) ? L.planSegments : (segment ? [segment] : [])
    const candidates = []
    if (tmpl.includes('{segment}') && segs.length) for (const s of segs) candidates.push(path.join(dir, tmpl.replace('{date}', planDate).replace('{segment}', s)))
    else candidates.push(path.join(dir, tmpl.replace('{date}', planDate).replace('{segment}', '')))
    for (const c of candidates) { if (fs.existsSync(c)) { file = c; break } }
    if (!file) file = candidates[0]
    let text = ''
    let size = -1
    try { text = fs.readFileSync(file, 'utf8'); size = Buffer.byteLength(text, 'utf8') } catch { size = -1 }
    const items = []
    for (const ln of text.split(/\r?\n/)) {
      const m = ln.match(/^- \[( |x|X)\] (.+)$/)
      if (m) items.push({ done: m[1] !== ' ', text: m[2] })
    }
    const totalItems = items.length
    const doneItems = items.filter((x) => x.done).length
    const openItems = totalItems - doneItems
    const rel = posix(path.relative(root, file))
    const carryoverItems = carryoverItemsOf(L, root)
    const carryoverCount = carryoverItems.length
    const base = { exists: size >= 200, required: true, dir: posix(L.planDir), file, rel, bytes: size, openItems, totalItems, doneItems, carriedFrom: null, itemized: totalItems > 0, carryoverItems, carryoverCount }
    if (openItems > 0) return Object.assign(base, { action: 'exec', reason: '剩余 ' + openItems + '/' + totalItems + ' 条未完成' + (carryoverCount > 0 ? '（另有上一槽结转 ' + carryoverCount + ' 项）' : '') })
    if (totalItems > 0 && carryoverCount > 0) return Object.assign(base, { action: 'exec', reason: '计划条目已全部勾选（' + totalItems + ' 条），但上一槽还有 ' + carryoverCount + ' 项结转未清' })
    if (totalItems > 0) return Object.assign(base, { action: 'done', reason: '计划条目已全部勾选（' + totalItems + ' 条）' })
    if (carryoverCount > 0) return Object.assign(base, { action: 'exec', reason: '上一槽还有 ' + carryoverCount + ' 项结转未清' })
    if (size >= 200) return Object.assign(base, { action: 'exec', reason: '计划在（' + size + ' 字节，无勾选条目）' })
    if (!inWindow) return Object.assign(base, { action: 'wait', reason: '不在执行窗' })
    return Object.assign(base, { action: 'plan', reason: (size < 0 ? '文件不存在' : size + ' 字节 < 200') + '，先出计划' })
  }
  async function planState(cfg, rootArg) {
    const L = layoutOf(cfg)
    const root = rootArg || rootNow()
    const tool = L.nextToolRel ? absIn(root, L.nextToolRel) : null
    if (tool && fs.existsSync(tool)) {
      try {
        const dirAbs = absIn(root, L.planDir)
        const r = await runNodeTool([tool, '--json', '--dir', dirAbs], { cwd: root, timeout: 15000 })
        if (!r.error && r.stdout && r.stdout.trim()) {
          const j = JSON.parse(r.stdout)
          if (j && j.action) {
            return {
              exists: j.planExists === true, required: true, dir: posix(L.planDir), file: j.planFile || null,
              rel: j.planRel || null, bytes: typeof j.planBytes === 'number' ? j.planBytes : null,
              action: j.action, reason: j.reason || '', openItems: typeof j.openItems === 'number' ? j.openItems : null,
              totalItems: typeof j.totalItems === 'number' ? j.totalItems : null,
              doneItems: typeof j.doneItems === 'number' ? j.doneItems : null,
              itemized: j.itemized === true, carriedFrom: j.planDateTarget || null, source: 'tool',
              carryoverItems: Array.isArray(j.carryoverItems) ? j.carryoverItems : [],
              carryoverCount: typeof j.carryoverCount === 'number' ? j.carryoverCount : (Array.isArray(j.carryoverItems) ? j.carryoverItems.length : 0),
            }
          }
        }
      } catch { /* fall through to builtin */ }
    }
    return Object.assign(await builtinPlan(cfg, root), { source: 'builtin' })
  }

  // ---- 槽守卫 ----
  function builtinGuard(cfg) {
    const L = layoutOf(cfg)
    const slot = slotName(cfg)
    let slotDone = false
    try {
      const runs = absIn(rootNow(), L.runsDir)
      const files = fs.readdirSync(runs).filter((f) => f.endsWith('-' + slot + '-slot.done.json'))
        .map((f) => { const p = path.join(runs, f); return { p, m: fs.statSync(p).mtimeMs } })
        .sort((a, b) => b.m - a.m)
      if (files.length) {
        const j = readJson(files[0].p)
        if (j && Array.isArray(j.remaining)) slotDone = j.remaining.length === 0
      }
    } catch { /* ignore */ }
    const done = slotDone || state.slotKey === hourKey(new Date())
    return { rc: done ? 3 : 0, slot, done, slotDone, why: slotDone ? 'slot-done' : (done ? 'slot-delivered' : 'run') }
  }
  async function guardState(cfg) {
    const L = layoutOf(cfg)
    const slot = slotName(cfg)
    const guard = L.guardRel ? absIn(rootNow(), L.guardRel) : null
    if (!guard) return builtinGuard(cfg)
    if (!fs.existsSync(guard)) return { rc: -1, code: 'guard-missing', slot, done: false, slotDone: false, why: 'guard-missing' }
    const r = await runNodeTool([guard, slot, '--json'], { cwd: rootNow(), timeout: 30000 })
    if (r.error || r.status === null) return { rc: -1, code: 'guard-failed', slot, done: false, slotDone: false, why: String(r.error || 'spawn-failed') }
    let j = null
    try { j = JSON.parse(String(r.stdout || '')) } catch { j = null }
    if (!j || typeof j !== 'object') return { rc: -1, code: 'guard-bad-output', slot, done: r.status === 3, slotDone: false, why: String(r.stdout || '').slice(0, 200) }
    return {
      rc: r.status, slot: j.slot || slot, done: j.done === true || r.status === 3, slotDone: j.slotDone === true,
      why: String(j.why || ''),
      commits: typeof j.commits === 'number' ? j.commits : undefined,
      substantive: typeof j.substantive === 'number' ? j.substantive : undefined,
    }
  }

  // ---- 连续推进策略 ----
  function continuePolicy(cfg, now) {
    const trig = (cfg && cfg.trigger) || {}
    const rawGap = trig.continueGapSeconds
    const gap = rawGap === 0 ? 0 : clamp(Number.isFinite(Number(rawGap)) ? Number(rawGap) : 60, 30, 3600)
    const maxPerHour = clamp(Number.isFinite(Number(trig.continueMaxPerHour)) ? Number(trig.continueMaxPerHour) : 4, 1, 60)
    const t = now || Date.now()
    state.continues = (state.continues || []).filter((x) => Number(x) && t - Number(x) < 3600000)
    return { on: trig.continueNext === true, maxPerHour, gapSeconds: gap, used: state.continues.length }
  }

  // ---- 卡与提示词 ----
  function cardFile(cfg) {
    const L = layoutOf(cfg)
    const card = slotName(cfg)
    return absIn(rootNow(), L.cardDir.join('/') + '/' + card + '.md')
  }
  function buildTickPrompt(cfg, plan) {
    const L = layoutOf(cfg)
    const slot = slotName(cfg)
    const p = plan || {}
    const cardRel = L.cardDir.join('/') + '/' + slot + '.md'
    const hasCard = fs.existsSync(cardFile(cfg))
    const stats = p.totalItems > 0 ? ('剩余 ' + p.openItems + '/' + p.totalItems + ' 条') : '无勾选条目'
    const lines = [
      '【推进槽】' + slot + ' · 计划 ' + (p.rel || '(无)') + ' · ' + stats + ' · 动作 ' + (p.action || '?'),
    ]
    if (p.reason) lines.push('判定：' + p.reason)
    if (p.carryoverCount > 0) lines.push('上一槽结转 ' + p.carryoverCount + ' 项未清：' + (p.carryoverItems || []).join('；'))
    lines.push(hasCard
      ? '先读卡：' + cardRel + '；按卡和计划文件做未完成条目，确实无事可做就写 nowork 回执。'
      : '卡文件缺失（' + cardRel + '）：按计划文件做未完成条目，确实无事可做就写 nowork 回执；收尾仍按下方命令。')
    if (L.disciplineRel) lines.push('纪律：' + L.disciplineRel)
    if (L.closeRel) lines.push('收尾：node ' + L.closeRel + ' ' + slot + ' --item "…"')
    return lines.join('\n')
  }
  function buildContinuePrompt(kind, cfg, plan, guard) {
    const L = layoutOf(cfg)
    const slot = slotName(cfg)
    const head = kind === 'continue' ? '继续下一槽：上一槽已收尾，别重复已做过的事。' : '接着做完本槽：还没有收尾标记，只算做了一批。'
    const lines = [
      head,
      '计划 ' + (plan && plan.rel ? plan.rel : '(无)') + ' · 未完成 ' + (plan && typeof plan.openItems === 'number' ? plan.openItems : '?') + '/' + (plan && typeof plan.totalItems === 'number' ? plan.totalItems : '?') + ' · 守卫 ' + (guard && guard.why ? guard.why : ''),
    ]
    if (plan && plan.carryoverCount > 0) lines.push('上一槽结转 ' + plan.carryoverCount + ' 项未清：' + (plan.carryoverItems || []).join('；'))
    lines.push('收尾：' + (L.closeRel ? ('node ' + L.closeRel + ' ' + slot + ' --item "..."') : '写收尾标记') + '；纪律：' + (L.disciplineRel || '(无)'))
    return lines.join('\n')
  }

  // ---- 投递 ----
  async function deliverToSession(sessionId, text) {
    const ctl = svc('sessionController')
    if (!ctl || typeof ctl.prompt !== 'function') return { ok: false, code: 'no-controller', message: 'sessionController.prompt 不可用' }
    try {
      const requestId = 'auto-tick-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)
      const signal = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(30000) : new AbortController().signal
      const res = await ctl.prompt({ requestId, sessionId, mode: 'queue', content: [{ type: 'text', text }] }, signal)
      if (res && res.ok === false) return { ok: false, code: res.code || 'prompt-refused', message: res.message || '' }
      return { ok: true, code: (res && res.code) || 'queued', requestId }
    } catch (e) { return { ok: false, code: 'prompt-failed', message: String((e && e.message) || e) } }
  }

  // ---- 运行时 ----
  let timer = null
  let pendingTimer = null
  let pendingUntil = 0
  let busy = false
  const runtime = { lastBusyAt: Date.now(), lastSeq: null, lastRunning: null }

  const TOOL_CACHE_MS = 2000
  let planCache = null, planInflight = null, guardCache = null, guardInflight = null
  async function cachedPlanState(cfg) {
    const key = String(cfg.workspace || '') + '|' + slotName(cfg)
    const now = Date.now()
    if (planCache && planCache.key === key && now - planCache.at < TOOL_CACHE_MS) return planCache.value
    if (planInflight && planInflight.key === key) return planInflight.promise
    const promise = planState(cfg).then((v) => { planCache = { key, at: Date.now(), value: v }; return v })
      .finally(() => { if (planInflight && planInflight.promise === promise) planInflight = null })
    planInflight = { key, promise }
    return promise
  }
  async function cachedGuardState(cfg) {
    const key = String(cfg.workspace || '') + '|' + slotName(cfg) + '|' + String(state.slotKey || '')
    const now = Date.now()
    if (guardCache && guardCache.key === key && now - guardCache.at < TOOL_CACHE_MS) return guardCache.value
    if (guardInflight && guardInflight.key === key) return guardInflight.promise
    const promise = guardState(cfg).then((v) => { guardCache = { key, at: Date.now(), value: v }; return v })
      .finally(() => { if (guardInflight && guardInflight.promise === promise) guardInflight = null })
    guardInflight = { key, promise }
    return promise
  }

  function quietNow(cfg, at) { return windowState(cfg, at).inQuiet }

  // 决策：不产生副作用。返回 {code, wouldDeliver, reason, slot, kind, sessionId, plan, guard, prompt}
  async function decideCycle(now, opts) {
    const force = Boolean(opts && opts.force)
    const cfg = effectiveConfig()
    const trig = cfg.trigger || {}
    const slot = slotName(cfg)
    const out = { at: now, code: '', wouldDeliver: false, reason: '', slot, kind: '', sessionId: '', plan: null, guard: null, prompt: '' }
    const pick = pickTarget(cfg)
    out.sessionId = pick.id
    if (!force) {
      if (trig.enabled !== true) return Object.assign(out, { code: 'disabled', reason: '自动推进未开启' })
      if (cfg.managedBy !== 'schedule') return Object.assign(out, { code: 'observe', reason: '非 schedule 托管，只观察' })
      if (now < (Number(state.nextRetryAt) || 0)) return Object.assign(out, { code: 'retry-cooldown', reason: '失败后的重试冷却中' })
      if (quietNow(cfg, new Date(now))) return Object.assign(out, { code: 'quiet', reason: '静默时段' })
    }
    if (!pick.id) return Object.assign(out, { code: 'no-session', reason: '未选中可推进的会话' })
    const running = await sessionRunning(pick.id)
    runtime.lastRunning = running
    const seq = sessionSeq(pick.id)
    if (seq !== null && runtime.lastSeq !== null && seq !== runtime.lastSeq) runtime.lastBusyAt = now
    runtime.lastSeq = seq
    if (running === true) runtime.lastBusyAt = now
    if (!force && running === true) return Object.assign(out, { code: 'session-busy', reason: '会话正在运行' })
    const [planRes, guardRes] = await Promise.allSettled([cachedPlanState(cfg), cachedGuardState(cfg)])
    out.plan = planRes.status === 'fulfilled' ? planRes.value : { exists: false, action: 'error', reason: String((planRes.reason && planRes.reason.message) || planRes.reason) }
    out.guard = guardRes.status === 'fulfilled' ? guardRes.value : { rc: -1, slot, done: false, slotDone: false, why: String((guardRes.reason && guardRes.reason.message) || guardRes.reason) }
    if (out.guard && out.guard.rc === -1) return Object.assign(out, { code: 'guard-failed', reason: '守卫不可用：' + out.guard.why })

    if (!force) {
      const plan = out.plan
      const guard = out.guard
      const hk = hourKey(new Date(now))
      if (guard.rc === 3 && plan.action !== 'plan') {
        if (plan.action === 'done' || plan.action === 'wait' || plan.action === 'out-of-window') {
          return Object.assign(out, { code: 'plan-done', reason: plan.action === 'done' ? '计划条目已全部勾选' : '当前无计划要执行' })
        }
        const cont = continuePolicy(cfg, now)
        if (!cont.on) return Object.assign(out, { code: 'continue-off', reason: '未开启连续推进，本小时已收尾' })
        if (guard.substantive === 0 && guard.slotDone !== true) return Object.assign(out, { code: 'no-progress', reason: '本小时无实质进展' })
        if (cont.used >= cont.maxPerHour) return Object.assign(out, { code: 'hour-cap', reason: '本小时连续推进已达上限' })
        const since = now - (Number(state.lastContinueAt) || 0)
        if (since < cont.gapSeconds * 1000) return Object.assign(out, { code: 'continue-gap', reason: '距上次连续推进不足间隔' })
        if (state.seqAtContinue !== undefined && state.seqAtContinue !== null && seq !== null && seq === state.seqAtContinue) {
          return Object.assign(out, { code: 'turn-not-finished', reason: '上一轮尚未结束（会话 seq 未变）' })
        }
        const kind = guard.slotDone ? 'continue' : 'resume'
        return Object.assign(out, { code: kind, kind, wouldDeliver: true, reason: kind === 'continue' ? '推进下一槽' : '继续完成本槽', prompt: buildContinuePrompt(kind, cfg, plan, guard) })
      }
      if (plan.action === 'done') return Object.assign(out, { code: 'plan-done', reason: '计划条目已全部勾选' })
      if (plan.action === 'wait') return Object.assign(out, { code: 'plan-wait', reason: '不在执行窗或该段计划不需要建' })
      if (plan.action === 'out-of-window') return Object.assign(out, { code: 'out-of-window', reason: '静默时段' })
      if (state.slotKey === hk) return Object.assign(out, { code: 'slot-delivered', reason: '本小时已投递过推进' })
      if ((trig.mode || 'onIdle') === 'onIdle') {
        const delay = (Number(trig.idleDelaySeconds) || 30) * 1000
        if (now - (runtime.lastBusyAt || 0) < delay) return Object.assign(out, { code: 'not-idle', reason: '会话刚空闲不足 ' + Math.round(delay / 1000) + ' 秒' })
      } else {
        const iv = (Number(cfg.intervalMinutes) || 60) * 60 * 1000
        if (now - (Number(state.lastTickAt) || 0) < iv) return Object.assign(out, { code: 'not-due', reason: '未到投递间隔' })
      }
    }
    const kind = 'tick'
    return Object.assign(out, { code: 'tick', kind, wouldDeliver: true, reason: (out.plan && out.plan.action === 'plan') ? '先出计划' : '执行计划', prompt: buildTickPrompt(cfg, out.plan) })
  }

  async function tickOnce(opts) {
    const force = Boolean(opts && opts.force)
    const now = Date.now()
    const cfg = effectiveConfig()
    const dec = await decideCycle(now, { force })
    const slot = dec.slot
    const recBase = { slot, plan: (dec.plan && dec.plan.rel) || '', sessionId: dec.sessionId || '' }
    if (!dec.wouldDeliver) {
      const last = state.lastSkip || {}
      if (last.code !== dec.code || last.reason !== dec.reason) {
        state.lastSkip = { at: new Date(now).toISOString(), code: dec.code, reason: dec.reason }
        saveState()
      }
      return { ok: true, delivered: false, code: dec.code, message: dec.reason || dec.code, slot, decision: dec }
    }
    const res = await deliverToSession(dec.sessionId, dec.prompt)
    if (!res.ok) {
      const wait = Math.max(1, Number(cfg.trigger && cfg.trigger.retryMinutes) || 10) * 60000
      state.nextRetryAt = now + wait
      state.lastError = res.message || res.code
      state.lastDeliver = { at: new Date(now).toISOString(), ok: false, code: res.code, kind: dec.kind, slot, sessionId: dec.sessionId }
      state.errors += 1
      saveState()
      historyAppend(Object.assign({ kind: dec.kind, ok: false, code: res.code, message: res.message || res.code }, recBase))
      return { ok: false, delivered: false, code: res.code, message: res.message || res.code, slot }
    }
    const hk = hourKey(new Date(now))
    if (dec.kind === 'tick') { state.slotKey = hk; state.lastTickAt = now }
    else {
      state.continues = (state.continues || []).filter((x) => now - Number(x) < 3600000)
      state.continues.push(now)
      state.lastContinueAt = now
      state.seqAtContinue = sessionSeq(dec.sessionId)
    }
    state.nextRetryAt = 0
    state.lastError = ''
    state.lastDeliver = { at: new Date(now).toISOString(), ok: true, code: res.code, kind: dec.kind, slot, sessionId: dec.sessionId }
    state.deliveries += 1
    saveState()
    historyAppend(Object.assign({ kind: dec.kind, ok: true, code: res.code, message: dec.reason }, recBase))
    return { ok: true, delivered: true, code: 'delivered', message: '已投递到会话', slot }
  }

  async function cycle() {
    if (busy) return
    busy = true
    try { await tickOnce({ force: false }) } catch (e) {
      try { state.lastError = String((e && e.message) || e); state.nextRetryAt = Date.now() + 10 * 60000; saveState() } catch { /* ignore */ }
    } finally { busy = false }
  }

  async function dryRunOnce() {
    const now = Date.now()
    const dec = await decideCycle(now, { force: false })
    return {
      ok: true, code: dec.code, wouldDeliver: dec.wouldDeliver, reason: dec.reason,
      plan: dec.plan, guard: dec.guard, session: dec.sessionId || null, slot: dec.slot, kind: dec.kind,
    }
  }

  // ---- 计划快照同步 ----
  async function syncPlanSnapshot(cfgFileArg, cfgOverride) {
    if (!planSync) return { attempted: false, reason: 'disabled' }
    const cfg = cfgOverride || effectiveConfig()
    const root = rootForRaw(cfg)
    const L = layoutOf(cfg)
    if (!L.snapshotToolRel) return { attempted: false, reason: 'no-tool' }
    const tool = absIn(root, L.snapshotToolRel)
    if (!fs.existsSync(tool)) return { attempted: false, reason: 'no-tool' }
    const plan = await planFileToday(cfg, root)
    if (!fs.existsSync(plan)) return { attempted: false, reason: 'no-plan' }
    let backup = null
    try { backup = fs.readFileSync(plan) } catch { backup = null }
    const r = await runNodeTool([tool, '--config', cfgFileArg, '--write-plan', plan], { cwd: root, timeout: 20000 })
    if (r.error || r.status === null) return { attempted: true, ok: false, reason: 'spawn-failed', message: String(r.error || ''), backup: { file: plan, bytes: backup } }
    const revNow = sha1(fs.readFileSync(cfgFileArg, 'utf8')).slice(0, 12)
    let planRevision = ''
    try { const m = fs.readFileSync(plan, 'utf8').match(/^<!-- auto-tick-config revision=([0-9a-f]{6,40}) -->/m); planRevision = m ? m[1] : '' } catch { /* ignore */ }
    const ok = revNow === planRevision
    return { attempted: true, ok, reason: ok ? 'synced' : (r.status === 0 ? 'not-synced' : 'exit-' + r.status), revision: revNow, planRevision, file: plan, backup: { file: plan, bytes: backup }, status: r.status }
  }

  // ---- 启用/开关 ----
  async function setEnabled(enabled, via) {
    const raw = rawConfig()
    const next = Object.assign({}, raw, { trigger: Object.assign({}, raw.trigger || {}, { enabled: Boolean(enabled) }) })
    const pending = configFile + '.tmp-' + process.pid
    try {
      if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null }
      pendingUntil = 0
      fs.mkdirSync(path.dirname(configFile), { recursive: true })
      fs.writeFileSync(pending, JSON.stringify(orderLike(raw, next), null, 2) + '\n', 'utf8')
      const snap = await syncPlanSnapshot(pending, mergeConfig(next))
      if (snap.attempted && snap.ok === false) {
        if (snap.backup && snap.backup.bytes) { try { fs.writeFileSync(snap.backup.file, snap.backup.bytes) } catch { /* ignore */ } }
        try { fs.rmSync(pending, { force: true }) } catch { /* ignore */ }
        return { ok: false, code: 'plan-snapshot-failed', message: '计划快照写入失败，开关未保存', state: enabled ? 'off' : 'on', planSnapshot: { attempted: snap.attempted, ok: false, reason: snap.reason, file: snap.file, revision: snap.revision, planRevision: snap.planRevision } }
      }
      try { fs.copyFileSync(configFile, configFile + '.bak-ui') } catch { /* first write */ }
      fs.renameSync(pending, configFile)
      runtime.lastBusyAt = Date.now()
      runtime.lastSeq = null
      state.lastError = ''
      if (enabled) state.nextRetryAt = 0
      saveState()
      historyAppend({ kind: 'enable', ok: true, code: enabled ? 'on' : 'off', message: 'via=' + (via || 'route') })
      return { ok: true, state: enabled ? 'on' : 'off', notice: enabled ? '自动推进已开启' : '自动推进已关闭', revision: configRevision(), planSnapshot: { attempted: snap.attempted, ok: snap.ok, reason: snap.reason } }
    } catch (e) { try { fs.rmSync(pending, { force: true }) } catch { /* ignore */ } return { ok: false, code: 'write-failed', message: String((e && e.message) || e), state: enabled ? 'off' : 'on' } }
  }
  function arm() {
    const cfg = effectiveConfig()
    const trig = cfg.trigger || {}
    if (trig.enabled === true) return { ok: true, state: 'on', notice: '自动推进已开启' }
    const now = Date.now()
    if (pendingUntil && pendingUntil > now && pendingTimer) {
      return { ok: true, state: 'pending', delaySeconds: Math.ceil((pendingUntil - now) / 1000), pendingUntil, secondsLeft: Math.ceil((pendingUntil - now) / 1000), notice: '已在倒数中' }
    }
    const delay = clamp(Number(trig.armDelaySeconds) || 30, 1, 300)
    pendingUntil = now + delay * 1000
    if (pendingTimer) clearTimeout(pendingTimer)
    pendingTimer = setTimeout(() => {
      pendingTimer = null; pendingUntil = 0
      void (async () => {
        try { await setEnabled(true, 'arm') } catch (e) { try { state.lastError = String((e && e.message) || e); saveState() } catch { /* ignore */ } }
        if (kickOnEnable) setTimeout(() => { void cycle() }, 50)
      })()
    }, delay * 1000)
    if (pendingTimer.unref) pendingTimer.unref()
    historyAppend({ kind: 'arm', ok: true, code: 'pending', message: delay + 's' })
    return { ok: true, state: 'pending', delaySeconds: delay, pendingUntil, secondsLeft: delay, notice: delay + ' 秒后开启自动推进' }
  }
  function disarm() {
    const wasPending = Boolean(pendingUntil)
    if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null }
    pendingUntil = 0
    const cfg = effectiveConfig()
    const on = cfg.trigger && cfg.trigger.enabled === true
    historyAppend({ kind: 'disarm', ok: true, code: wasPending ? 'cancelled' : 'noop' })
    return { ok: true, state: on ? 'on' : 'off', notice: wasPending ? '已撤销：不会自动开启' : (on ? '当前已开启，若要关闭请用开关' : '当前未开启') }
  }

  // ---- 配置保存 ----
  async function saveConfig(body) {
    const patchIn = (body && body.patch && typeof body.patch === 'object') ? body.patch : (body || {})
    const expected = body && body.expected
    let prevBytes = null
    try { prevBytes = fs.readFileSync(configFile, 'utf8') } catch { prevBytes = null }
    const prev = prevBytes ? (JSON.parse(prevBytes) || {}) : {}
    const rev = prevBytes ? sha1(prevBytes).slice(0, 12) : ''
    if (expected !== undefined && expected !== null && String(expected) !== rev) {
      return { ok: false, code: 'conflict', expected: String(expected), current: rev, message: '配置已被改动（revision 不一致），请刷新后重试' }
    }
    const invalid = validatePatch(patchIn)
    if (invalid) return { ok: false, code: 'invalid-config', message: '配置字段不合法：' + invalid }
    const next = JSON.parse(JSON.stringify(prev))
    for (const k of ALLOWED_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(patchIn, k)) continue
      const v = patchIn[k]
      if (MERGEABLE_PATCH.has(k) && v && typeof v === 'object' && !Array.isArray(v)) {
        const cur = next[k] && typeof next[k] === 'object' && !Array.isArray(next[k]) ? next[k] : {}
        next[k] = Object.assign({}, cur, v)
      } else next[k] = v
    }
    if (next.trigger && typeof next.trigger === 'object') {
      for (const k of RUNTIME_TRIGGER_KEYS) delete next.trigger[k]
    }
    if (Object.prototype.hasOwnProperty.call(patchIn, 'workspace') && next.workspace !== undefined && next.workspace !== null && String(next.workspace).trim()) {
      try {
        if (!fs.existsSync(next.workspace) || !fs.statSync(next.workspace).isDirectory()) return { ok: false, code: 'invalid-workspace', message: '工作区目录不存在：' + next.workspace }
      } catch { return { ok: false, code: 'invalid-workspace', message: '工作区目录不可访问：' + next.workspace } }
    }
    if (patchIn.trigger && typeof patchIn.trigger === 'object' && Object.prototype.hasOwnProperty.call(patchIn.trigger, 'sessionId')) {
      const sid = String(patchIn.trigger.sessionId || '').trim()
      if (sid) {
        const cfgNow = effectiveConfig()
        const probeCfg = Object.assign({}, cfgNow, { trigger: Object.assign({}, cfgNow.trigger || {}, { sessionId: sid }) })
        const items = sessionItems(probeCfg)
        const chk = checkSessionChoice(items.items, sid)
        if (!chk.ok) return { ok: false, code: 'invalid-' + chk.code, message: '关联会话不可用：' + chk.code, items: items.items.map((x) => ({ id: x.id, title: x.title })) }
      }
    }
    const changed = diffKeys(prev, next, '', [])
    if (!changed.length) return { ok: true, changed: [], unchanged: true, revision: rev, planSnapshot: { attempted: false, reason: 'unchanged' } }
    const pending = configFile + '.tmp-' + process.pid
    try {
      fs.mkdirSync(path.dirname(configFile), { recursive: true })
      fs.writeFileSync(pending, JSON.stringify(orderLike(prev, next), null, 2) + '\n', 'utf8')
      const snap = await syncPlanSnapshot(pending, mergeConfig(next))
      if (snap.attempted && snap.ok === false) {
        if (snap.backup && snap.backup.bytes) { try { fs.writeFileSync(snap.backup.file, snap.backup.bytes) } catch { /* ignore */ } }
        try { fs.rmSync(pending, { force: true }) } catch { /* ignore */ }
        const outSnap = { attempted: snap.attempted, ok: false, reason: snap.reason, file: snap.file, revision: snap.revision, planRevision: snap.planRevision }
        return { ok: false, code: 'plan-snapshot-failed', message: '计划快照写入失败，配置未保存', planSnapshot: outSnap }
      }
      try { fs.copyFileSync(configFile, configFile + '.bak-ui') } catch { /* first write */ }
      fs.renameSync(pending, configFile)
      const revNew = configRevision()
      state.lastError = ''
      saveState()
      historyAppend({ kind: 'config-ui', ok: true, code: 'saved', message: changed.join(', ') })
      const outSnap = { attempted: snap.attempted, ok: snap.ok === true, reason: snap.reason || '', planRevision: snap.planRevision || null, file: snap.file || null }
      return { ok: true, changed, revision: revNew, planSnapshot: outSnap, file: configFile }
    } catch (e) {
      try { fs.rmSync(pending, { force: true }) } catch { /* ignore */ }
      return { ok: false, code: 'write-failed', message: String((e && e.message) || e) }
    }
  }

  // ---- 引导脚手架 ----
  function bootstrapScaffold() {
    const cfg = effectiveConfig()
    const L = layoutOf(cfg)
    const root = rootForRaw(cfg)
    const created = []
    const kept = []
    const dirs = [stateDir, absIn(root, L.planDir), absIn(root, L.runsDir), absIn(root, L.cardDir.join('/'))]
    for (const d of dirs) {
      if (!d) continue
      try { if (!fs.existsSync(d)) { fs.mkdirSync(d, { recursive: true }); created.push(posix(path.relative(root, d)) + '/') } } catch { /* ignore */ }
    }
    const disc = L.disciplineRel ? absIn(root, L.disciplineRel) : null
    if (disc && !fs.existsSync(disc)) {
      try {
        fs.mkdirSync(path.dirname(disc), { recursive: true })
        fs.writeFileSync(disc, '# 自动推进纪律\n\n- 每槽开始先看计划里未完成的条目，不要重复已完成的事。\n- 按卡片与计划执行；确实无事可做就写 nowork 回执，不空转。\n- 做完把条目勾上并写收尾标记。\n', 'utf8')
        created.push(posix(path.relative(root, disc)))
      } catch { /* ignore */ }
    } else if (disc) kept.push(posix(path.relative(root, disc)))
    return { ok: true, created, kept }
  }

  // ---- 状态快照 ----
  async function snapshot() {
    const now = new Date()
    const cfg = effectiveConfig()
    const trig = cfg.trigger || {}
    const [planRes, guardRes] = await Promise.allSettled([cachedPlanState(cfg), cachedGuardState(cfg)])
    const plan = planRes.status === 'fulfilled' ? planRes.value : { exists: false, action: 'error', reason: String((planRes.reason && planRes.reason.message) || planRes.reason) }
    const guard = guardRes.status === 'fulfilled' ? guardRes.value : { rc: -1, slot: slotName(cfg), done: false, slotDone: false, why: String((guardRes.reason && guardRes.reason.message) || guardRes.reason) }
    const cont = continuePolicy(cfg, now.getTime())
    const win = windowState(cfg, now)
    const pick = pickTarget(cfg)
    const advancing = trig.enabled === true && cfg.managedBy === 'schedule'
    const pending = pendingUntil > now.getTime()
    const seq = pick.id ? sessionSeq(pick.id) : null
    return {
      ok: true, at: now.toISOString(), workspace: cfg.workspace || rootNow(), mountWorkspace: workspace,
      revision: configRevision(), preset: rawConfig().preset || presetName, presetName, configFile, stateDir,
      config: {
        workspace: cfg.workspace || rootNow(), managedBy: cfg.managedBy || 'schedule',
        intervalMinutes: Number(cfg.intervalMinutes) || 60, timeoutMinutes: Number(cfg.timeoutMinutes) || 0,
        peak: cfg.peak || {}, quietHours: Array.isArray(cfg.quietHours) ? cfg.quietHours : null,
        retention: cfg.retention || { days: 30, records: 500 },
        session: cfg.session || { mode: 'attach' },
        trigger: Object.assign({}, trig, {
          sessionRunning: runtime.lastRunning, mode: trig.mode || 'onIdle', pickWhy: pick.why,
          pickedSessionId: pick.id, lastBusyAt: runtime.lastBusyAt || 0,
        }),
        advanceLevel: ADVANCE_LEVELS.includes(cfg.advanceLevel) ? cfg.advanceLevel : 'standard',
        askUserHours: cfg.askUserHours || '06:00-19:00', lightHours: cfg.lightHours || '06:00-19:00',
        uiLocale: cfg.uiLocale || 'auto',
      },
      trigger: Object.assign({}, trig, {
        linked: trig.sessionId || '', deliverMode: trig.deliver || 'session',
        state: {
          advancing, armed: advancing, running: runtime.lastRunning === true,
          pending, pendingUntil: pending ? pendingUntil : null,
          secondsLeft: pending ? Math.max(0, Math.ceil((pendingUntil - now.getTime()) / 1000)) : 0,
          lastDeliver: state.lastDeliver || null, lastError: state.lastError || '',
          nextRetryAt: Number(state.nextRetryAt) || 0, lastContinueAt: Number(state.lastContinueAt) || 0,
          seq, lastSkip: state.lastSkip || null,
        },
      }),
      plan, guard, continue: cont, window: win, advance: advanceInfo(cfg, now, runtime.lastRunning === true),
      counts: { deliveries: state.deliveries || 0, errors: state.errors || 0 },
    }
  }

  // ---- HTTP / SSE ----
  function sendJson(res, code, obj) {
    try {
      const body = JSON.stringify(obj)
      res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(body)
    } catch { try { res.end() } catch { /* ignore */ } }
  }
  function readBody(req) {
    return new Promise((resolve) => {
      let s = ''
      req.on('data', (c) => { s += String(c); if (s.length > 2e6) { s = s.slice(0, 2e6) } })
      req.on('end', () => resolve(s))
      req.on('error', () => resolve(s))
    })
  }
  function urlOf(req) { try { return new URL(req.url || '/', 'http://127.0.0.1') } catch { return new URL('http://127.0.0.1/') } }
  function methodIs(req, m) { return String(req.method || 'GET').toUpperCase() === m }

  function cardsView() {
    const cfg = effectiveConfig()
    const L = layoutOf(cfg)
    const dir = absIn(rootNow(), L.cardDir.join('/'))
    const current = cardFile(cfg)
    const items = []
    let names = []
    try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.md')) } catch { names = [] }
    for (const n of names) {
      const p = path.join(dir, n)
      items.push({ name: n.replace(/\.md$/, ''), path: posix(path.relative(rootNow(), p)), exists: true, current: samePath(p, current) })
    }
    const curName = slotName(cfg)
    if (!items.some((x) => x.name === curName)) {
      items.push({ name: curName, path: posix(path.relative(rootNow(), current)), exists: fs.existsSync(current), current: true })
    }
    return { ok: true, current: curName, items, cards: items }
  }
  function registerRoutes() {
    try {
      ctx.inject(['webServer'], (scoped) => {
        const reg = (route, handler) => {
          scoped.effect(() => scoped.webServer.register({ kind: 'exact', path: route, handler }))
        }
        const wrap = (fn) => async (req, res) => {
          try { await fn(req, res) } catch (e) { sendJson(res, 200, { ok: false, code: 'internal', message: String((e && e.message) || e) }) }
        }
        reg(ROUTES.status, wrap(async (_req, res) => { sendJson(res, 200, await snapshot()) }))
        reg(ROUTES.history, wrap((req, res) => {
          const u = urlOf(req)
          const limit = clamp(Number(u.searchParams.get('limit')) || 50, 1, 200)
          const before = Number(u.searchParams.get('before')) || 0
          sendJson(res, 200, Object.assign({ ok: true }, historyRead(before, limit)))
        }))
        reg(ROUTES.sessions, wrap((req, res) => {
          const u = urlOf(req)
          const cfg = effectiveConfig()
          const ws = u.searchParams.get('workspace') || cfg.workspace || rootNow()
          const probe = Object.assign({}, cfg, { workspace: ws })
          const items = sessionItems(probe)
          sendJson(res, 200, { ok: true, workspace: ws, items: items.items, choice: items.choice })
        }))
        reg(ROUTES.cards, wrap((_req, res) => { sendJson(res, 200, cardsView()) }))
        reg(ROUTES.config, wrap(async (req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          let body = {}
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 200, { ok: false, code: 'bad_request', message: 'JSON 解析失败' }) }
          sendJson(res, 200, await saveConfig(body))
        }))
        reg(ROUTES.enable, wrap(async (req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          let body = {}
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 200, { ok: false, code: 'bad_request' }) }
          const out = await setEnabled(body.enabled === true, 'enable-route')
          sendJson(res, 200, out)
          if (out.ok && out.state === 'on' && kickOnEnable) setTimeout(() => { void cycle() }, 50)
        }))
        reg(ROUTES.arm, wrap((req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          sendJson(res, 200, arm())
        }))
        reg(ROUTES.disarm, wrap((req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          sendJson(res, 200, disarm())
        }))
        reg(ROUTES.tick, wrap(async (req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          let body = {}
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { /* ignore */ }
          const out = await tickOnce({ force: body.force === true })
          sendJson(res, 200, out)
        }))
        reg(ROUTES.dryRun, wrap(async (req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          sendJson(res, 200, await dryRunOnce())
        }))
        reg(ROUTES.bootstrap, wrap((req, res) => {
          if (!methodIs(req, 'POST')) return sendJson(res, 405, { ok: false, code: 'method_not_allowed' })
          sendJson(res, 200, bootstrapScaffold())
        }))
      })
    } catch (e) { ctx.logger?.warn?.('[auto-tick] routes not registered: ' + String((e && e.message) || e)) }
  }

  // ---- 启动 ----
  const initial = effectiveConfig()
  stateDir = stateDirNow()
  stateFile = path.join(stateDir, 'trigger.json')
  historyFile = path.join(stateDir, 'history.jsonl')
  state = normalizeState(Object.assign({}, readJson(stateFile) || state))
  const initialTrig = initial.trigger || {}
  if (initialTrig.enabled === true) runtime.lastBusyAt = Date.now()
  historyAppend({ kind: 'plugin', ok: true, code: 'mount', message: 'preset=' + presetName + ' managedBy=' + (initial.managedBy || '') + ' workspace=' + (initial.workspace || '') })

  registerRoutes()

  timer = setInterval(() => { void cycle() }, 2000)
  if (timer.unref) timer.unref()
  ctx.effect(() => () => {
    if (timer) clearInterval(timer)
    if (pendingTimer) clearTimeout(pendingTimer)
    timer = null; pendingTimer = null; pendingUntil = 0
  }, 'auto-tick loop')

  return {
    snapshot,
    tick: () => tickOnce({ force: true }),
    dryRun: () => dryRunOnce(),
    triggerState: () => runtime,
    deliverTick: (opts) => tickOnce({ force: Boolean(opts && opts.force) }),
  }
}
