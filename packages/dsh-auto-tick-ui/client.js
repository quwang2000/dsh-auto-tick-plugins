// dsh-auto-tick-ui —— 客户端半体（精简版；无 JSX / import / export）
// settings.section / auto-tick-ui（order 60）：状态卡 + 动作 + 一次保存设置 + 历史；文案经 Client locale service（zh/en）
// shell.overlay / auto-tick-ui.pill（order 90）：右下浮标 + toast；轮询 GET /plugin-auto-tick/status（on 每 3s / pending 每 0.9s）
// 左键 on→关闭、pending→撤销、off→倒数开启；回执只走气泡 toast（不投会话）；样式全部走 theme tokens
window.__ModuleLoader__.load({
  id: "dsh-auto-tick-ui",
  factory(require) {
    const React = require("react")
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef } = React
    const API = "/plugin-auto-tick"
    const NS = "autoTickUi"
    const BORDER = "var(--dsw-alias-border-l2)"
    const ACCENT = "var(--dsw-alias-brand-primary)"
    const ERROR = "var(--dsw-alias-state-error-primary)"
    const PILL_BG = "var(--dsw-alias-button-primary-fill)"
    const PILL_FG = "var(--dsw-alias-label-primary-foreground)"
    const PILL_ON_BG = "var(--dsw-alias-button-info-fill)"
    const TOAST_BG = "var(--dsw-alias-toast-bg)"
    const TOAST_FG = "var(--dsw-alias-toast-label)"
    const ZH = {
      title: "自动推进",
      pillLabel: "自动推进浮标",
      refresh: "刷新",
      refreshing: "刷新中…",
      loading: "正在读取 /plugin-auto-tick/status …",
      readStatusFail: "读取状态失败：{msg}",
      unknownError: "未知错误",
      noFetch: "当前环境没有 fetch",
      unauthorized: "接口未授权（401）",
      timeout: "请求超时（12s）",
      networkError: "网络错误：{msg}",
      badJson: "响应不是有效 JSON",
      yes: "是",
      no: "否",
      plan: "计划",
      planUnfinished: " · 未完成 {open}/{total}",
      guard: "守卫",
      deliver: "上次投递",
      deliveryFailed: "失败",
      deliveryOk: "成功",
      deliveryError: " · 错误：{msg}",
      continueNext: "持续下一槽",
      continueOn: "开",
      continueOff: "关",
      continueHour: "本小时 {used}/{max}",
      continueGap: " · 间隔 {gap}s",
      window: "时段/等级",
      quietOn: "静默={v}",
      peakOn: "峰段={v}",
      loadLabel: "负载={v}",
      levelLabel: "等级={v}",
      runningLabel: "运行={v}",
      heavyLabel: "重活={v}",
      counts: "计数",
      deliveries: "投递 {n}",
      errors: "错误 {n}",
      statePending: "倒数 {n} 秒",
      stateOn: "已开启",
      stateOff: "已关闭",
      toggleOn: "开启自动推进",
      toggleOff: "关闭自动推进",
      undoCountdown: "撤销倒数（{n}s）",
      toggleFailed: "开关失败：{msg}",
      disarmFailed: "撤销失败：{msg}",
      enabledNotice: "自动推进已开启",
      disabledNotice: "自动推进已关闭",
      tickNow: "立即推一次",
      tickBusy: "投递中…",
      tickFailed: "立即推进失败：{msg}{code}",
      tickResult: "立即推一次：{parts}",
      tickDelivered: "已投递",
      tickSkipped: "未投递",
      slotLabel: "槽 {slot}",
      dryRun: "试运行",
      dryBusy: "试运行中…",
      dryFailed: "试运行失败：{msg}",
      dryResult: "试运行：{parts}",
      wouldDeliver: "会投递",
      wouldNotDeliver: "不会投递",
      drySession: "会话 {id}",
      dryPlan: "计划 {action}{rel}",
      bootstrap: "建骨架",
      bootstrapBusy: "处理中…",
      bootFailed: "建骨架失败：{msg}",
      bootResult: "建骨架：新建 {created} 项 · 保留 {kept} 项{list}",
      saveAll: "保存全部设置",
      saving: "保存中…",
      saveConflict: "保存冲突：配置已被别人改过，已重新载入最新状态，请核对后再保存。",
      saveFailed: "保存失败：{msg}{code}",
      saved: "已保存：{keys}",
      savedNoChange: "已保存（无改动）",
      planSnapshotFailed: "；计划快照失败：{reason}",
      planSnapshotSynced: "；计划快照已同步",
      settings: "设置",
      settingsHint: "一次保存全部改动；数字/时段先本地校验，保存带 expected=revision",
      revision: "revision {rev}",
      updatedAt: "更新于 {at}",
      history: "最近历史",
      historyCount: "共 {total} 条 · 显示最近 {shown} 条",
      noHistory: "暂无历史记录",
      historyOk: "成功",
      historyFail: "失败",
      detailsShow: "展开状态详情",
      detailsHide: "收起状态详情",
      historyShow: "展开历史",
      historyHide: "收起历史",
      refreshed: "已刷新",
      fieldTriggerMode: "触发方式 trigger.mode",
      optOnIdle: "会话空闲触发（onIdle）",
      optInterval: "固定间隔（interval）",
      fieldInterval: "间隔分钟 intervalMinutes",
      fieldIdle: "空闲延迟秒 idleDelaySeconds",
      fieldTimeout: "超时分钟 timeoutMinutes",
      fieldCard: "推进卡 trigger.card",
      fieldLevel: "推进等级 advanceLevel",
      optAggressive: "激进 aggressive（不问，按默认）",
      optStandard: "标准 standard（工作日问时段内才问）",
      optCautious: "谨慎 cautious（任何时段可问）",
      fieldMaxPerHour: "持续下一槽上限 continueMaxPerHour",
      fieldGap: "持续下一槽间隔秒 continueGapSeconds",
      fieldAsk: "可询问时段 askUserHours",
      hintTime: "HH:MM-HH:MM，例 06:00-19:00",
      fieldLight: "轻量时段 lightHours",
      hintTimeShort: "HH:MM-HH:MM",
      fieldQuiet: "静默时段 quietHours",
      hintQuiet: "HH:MM-HH:MM；多段逗号分隔；空=不设",
      fieldPeakRanges: "峰段区间 peak.ranges",
      hintPeakRanges: "逗号分隔，例 09:00-12:00,14:00-18:00",
      fieldWorkdays: "峰段周几 peak.workdays",
      hintWorkdays: "1–7（1=周一，7=周日）；空=不设峰段",
      fieldSessionMode: "关联会话方式 session.mode",
      optAttach: "指定/沿用关联会话（attach）",
      optNew: "跟随新建会话（new）",
      fieldSessionId: "关联会话 trigger.sessionId",
      hintSessionNew: "跟随新建会话（new）时不需要指定",
      hintSessionAttach: "仅列出本工作区在线根会话；留空=不固定",
      optNoSession: "不指定（不固定关联会话）",
      offlineSuffix: "（离线）",
      currentOfflineSuffix: "（当前关联，不在线）",
      sessionFollowing: "会话：跟随新建会话",
      sessionLinked: "会话：关联 {id}",
      sessionUnpinned: "会话：不固定",
      fieldContinueNext: "持续下一槽 continueNext",
      hintContinueNext: "本槽做完自动接下一槽",
      errInterval: "间隔分钟数须为 ≥ 1 的数字",
      errTimeout: "超时分钟数须为 0–1440 的数字",
      errIdle: "空闲延迟秒数须为 ≥ 0 的数字",
      errMaxPer: "持续下一槽每小时上限须在 1–60",
      errGap: "持续下一槽间隔秒数须为 ≥ 0 的数字",
      errAsk: "可询问时段须为 HH:MM-HH:MM（例 06:00-19:00）",
      errLight: "轻量时段须为 HH:MM-HH:MM（例 06:00-19:00）",
      errQuiet: "静默时段须为 HH:MM-HH:MM；留空表示不设静默",
      errPeak: "峰段区间格式不对：{bad}（应为 HH:MM-HH:MM）",
      errWorkdays: "峰段周几须为 1–7 的数字或区间（例 1-5）：{bad}",
      pillTitle: "自动推进：off 点我进入倒数开启 · pending 点我撤销 · on 点我关闭（可拖动）",
      toastWorking: "处理中…",
      pillErrorRetry: "自动推进：{err}（点我重试）",
      pillPending: "自动推进 {n}s · 点我撤销",
      pillOn: "自动推进中 · 点我关闭",
      pillOff: "自动推进 · 点我开启",
      connTimeout: "连接超时",
      connError: "连不上",
      serverRejected: "服务端没接受（点我重试）",
      disabledToast: "已关闭自动推进；再点一下进入倒数开启",
      cancelledToast: "已撤销：不会自动开启",
      countdownToast: "已进入 {n} 秒倒数；再点一下撤销",
      auxCardsFail: "卡片列表读取失败：{msg}",
      auxSessionsFail: "会话列表读取失败：{msg}",
      codeBadRequest: "请求格式不合法",
      codeMethodNotAllowed: "请求方法不被允许",
      codeInternal: "服务内部错误：{detail}",
      codeInvalidConfig: "配置字段不合法：{detail}",
      codeInvalidWorkspace: "工作区目录不可用：{detail}",
      codeInvalidNoSession: "未选中关联会话",
      codeInvalidSessionWorkspace: "关联会话不在当前工作区",
      codeInvalidSessionSubagent: "关联会话是子代理会话，不能作为推进目标",
      codeInvalidSessionLive: "关联会话不在线",
      codePlanSnapshotFailed: "计划快照写入失败，配置未保存",
      codeWriteFailed: "配置写入失败：{detail}",
      codeGuardFailed: "守卫不可用：{detail}",
      codeNoController: "会话控制器不可用，无法投递",
      codePromptFailed: "投递失败：{detail}",
    }
    const EN = {
      title: "Auto Tick",
      pillLabel: "Auto Tick pill",
      refresh: "Refresh",
      refreshing: "Refreshing…",
      loading: "Loading /plugin-auto-tick/status …",
      readStatusFail: "Failed to read status: {msg}",
      unknownError: "Unknown error",
      noFetch: "fetch is unavailable in this environment",
      unauthorized: "Unauthorized (401)",
      timeout: "Request timed out (12s)",
      networkError: "Network error: {msg}",
      badJson: "Response is not valid JSON",
      yes: "Yes",
      no: "No",
      plan: "Plan",
      planUnfinished: " · open {open}/{total}",
      guard: "Guard",
      deliver: "Last delivery",
      deliveryFailed: "Failed",
      deliveryOk: "OK",
      deliveryError: " · error: {msg}",
      continueNext: "Continue next slot",
      continueOn: "On",
      continueOff: "Off",
      continueHour: "This hour {used}/{max}",
      continueGap: " · gap {gap}s",
      window: "Window / level",
      quietOn: "Quiet={v}",
      peakOn: "Peak={v}",
      loadLabel: "load={v}",
      levelLabel: "level={v}",
      runningLabel: "running={v}",
      heavyLabel: "heavy={v}",
      counts: "Counts",
      deliveries: "Deliveries {n}",
      errors: "Errors {n}",
      statePending: "Starting in {n}s",
      stateOn: "On",
      stateOff: "Off",
      toggleOn: "Enable auto tick",
      toggleOff: "Disable auto tick",
      undoCountdown: "Cancel countdown ({n}s)",
      toggleFailed: "Toggle failed: {msg}",
      disarmFailed: "Cancel failed: {msg}",
      enabledNotice: "Auto tick enabled",
      disabledNotice: "Auto tick disabled",
      tickNow: "Run now",
      tickBusy: "Delivering…",
      tickFailed: "Run failed: {msg}{code}",
      tickResult: "Run now: {parts}",
      tickDelivered: "delivered",
      tickSkipped: "not delivered",
      slotLabel: "slot {slot}",
      dryRun: "Dry run",
      dryBusy: "Running dry run…",
      dryFailed: "Dry run failed: {msg}",
      dryResult: "Dry run: {parts}",
      wouldDeliver: "would deliver",
      wouldNotDeliver: "would not deliver",
      drySession: "session {id}",
      dryPlan: "plan {action}{rel}",
      bootstrap: "Bootstrap",
      bootstrapBusy: "Working…",
      bootFailed: "Bootstrap failed: {msg}",
      bootResult: "Bootstrap: created {created} · kept {kept}{list}",
      saveAll: "Save all settings",
      saving: "Saving…",
      saveConflict: "Save conflict: the configuration changed elsewhere; latest status reloaded. Review and save again.",
      saveFailed: "Save failed: {msg}{code}",
      saved: "Saved: {keys}",
      savedNoChange: "Saved (no changes)",
      planSnapshotFailed: "; plan snapshot failed: {reason}",
      planSnapshotSynced: "; plan snapshot synced",
      settings: "Settings",
      settingsHint: "Save all changes at once; numbers/windows are validated locally; the save sends expected=revision",
      revision: "revision {rev}",
      updatedAt: "Updated {at}",
      history: "Recent history",
      historyCount: "{total} total · latest {shown} shown",
      noHistory: "No history yet",
      historyOk: "OK",
      historyFail: "Failed",
      detailsShow: "Show status details",
      detailsHide: "Hide status details",
      historyShow: "Show history",
      historyHide: "Hide history",
      refreshed: "Refreshed",
      fieldTriggerMode: "Trigger mode (trigger.mode)",
      optOnIdle: "On idle (onIdle)",
      optInterval: "Fixed interval (interval)",
      fieldInterval: "Interval minutes (intervalMinutes)",
      fieldIdle: "Idle delay seconds (idleDelaySeconds)",
      fieldTimeout: "Timeout minutes (timeoutMinutes)",
      fieldCard: "Tick card (trigger.card)",
      fieldLevel: "Advance level (advanceLevel)",
      optAggressive: "Aggressive (act on defaults, never ask)",
      optStandard: "Standard (ask on workdays inside the ask window only)",
      optCautious: "Cautious (may ask at any time)",
      fieldMaxPerHour: "Continue max per hour (continueMaxPerHour)",
      fieldGap: "Continue gap seconds (continueGapSeconds)",
      fieldAsk: "Ask window (askUserHours)",
      hintTime: "HH:MM-HH:MM, e.g. 06:00-19:00",
      fieldLight: "Light window (lightHours)",
      hintTimeShort: "HH:MM-HH:MM",
      fieldQuiet: "Quiet window (quietHours)",
      hintQuiet: "HH:MM-HH:MM; comma-separated for multiple ranges; empty = none",
      fieldPeakRanges: "Peak ranges (peak.ranges)",
      hintPeakRanges: "Comma-separated, e.g. 09:00-12:00, 14:00-18:00",
      fieldWorkdays: "Peak weekdays (peak.workdays)",
      hintWorkdays: "1–7 (1=Monday, 7=Sunday); ranges like 1-5; empty = no peak",
      fieldSessionMode: "Session mode (session.mode)",
      optAttach: "Attach to a chosen session (attach)",
      optNew: "Follow new sessions (new)",
      fieldSessionId: "Session (trigger.sessionId)",
      hintSessionNew: "Not needed when following new sessions (new)",
      hintSessionAttach: "Lists live root sessions in this workspace; empty = unpinned",
      optNoSession: "Unpinned (no fixed session)",
      offlineSuffix: " (offline)",
      currentOfflineSuffix: " (currently linked, offline) ",
      sessionFollowing: "Session: following new sessions",
      sessionLinked: "Session: linked {id}",
      sessionUnpinned: "Session: unpinned",
      fieldContinueNext: "Continue next slot (continueNext)",
      hintContinueNext: "Start the next slot after this one closes",
      errInterval: "Interval must be a number >= 1",
      errTimeout: "Timeout must be a number from 0 to 1440",
      errIdle: "Idle delay must be a number >= 0",
      errMaxPer: "Continue max per hour must be between 1 and 60",
      errGap: "Continue gap must be a number >= 0",
      errAsk: "Ask window must be HH:MM-HH:MM (e.g. 06:00-19:00)",
      errLight: "Light window must be HH:MM-HH:MM (e.g. 06:00-19:00)",
      errQuiet: "Quiet window must be HH:MM-HH:MM; empty = none",
      errPeak: "Invalid peak range: {bad} (expected HH:MM-HH:MM)",
      errWorkdays: "Peak weekdays must be 1–7 numbers or ranges (e.g. 1-5): {bad}",
      pillTitle: "Auto tick: off click to start countdown · pending click to cancel · on click to disable (draggable)",
      toastWorking: "Working…",
      pillErrorRetry: "Auto tick: {err} (click to retry)",
      pillPending: "Auto tick {n}s · click to cancel",
      pillOn: "Auto tick on · click to disable",
      pillOff: "Auto tick · click to enable",
      connTimeout: "connection timed out",
      connError: "cannot reach server",
      serverRejected: "server rejected request (click to retry)",
      disabledToast: "Auto tick disabled; click again to start the countdown",
      cancelledToast: "Cancelled: it will not auto-start",
      countdownToast: "Countdown started: {n}s; click again to cancel",
      auxCardsFail: "Failed to read cards: {msg}",
      auxSessionsFail: "Failed to read sessions: {msg}",
      codeBadRequest: "Malformed request",
      codeMethodNotAllowed: "Request method not allowed",
      codeInternal: "Server error: {detail}",
      codeInvalidConfig: "Invalid configuration field: {detail}",
      codeInvalidWorkspace: "Workspace directory unavailable: {detail}",
      codeInvalidNoSession: "No linked session is selected",
      codeInvalidSessionWorkspace: "Linked session is not in the current workspace",
      codeInvalidSessionSubagent: "Linked session is a subagent session and cannot be a tick target",
      codeInvalidSessionLive: "Linked session is offline",
      codePlanSnapshotFailed: "Plan snapshot write failed; configuration was not saved",
      codeWriteFailed: "Failed to write configuration: {detail}",
      codeGuardFailed: "Guard unavailable: {detail}",
      codeNoController: "Session controller is unavailable; cannot deliver",
      codePromptFailed: "Delivery failed: {detail}",
    }
    function makeT(dict) {
      return function (key, params) {
        let s = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key
        if (params && typeof params === "object") {
          for (const k of Object.keys(params)) s = s.split("{" + k + "}").join(String(params[k]))
        }
        return s
      }
    }
    const fallbackT = makeT(ZH)
    const tOf = (props) => (props && typeof props.t === "function" ? props.t : fallbackT)
    const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
    const obj = (v) => (isObj(v) ? v : {})
    const arr = (v) => (Array.isArray(v) ? v : [])
    const txt = (v) => (v === null || v === undefined ? "" : String(v))
    const show = (v, fb) => (v === null || v === undefined || v === "" ? (fb === undefined ? "—" : fb) : String(v))
    const pad2 = (n) => String(n).padStart(2, "0")
    const fmtAt = (v) => {
      if (!v) return "—"
      const d = new Date(v)
      if (Number.isNaN(d.getTime())) return String(v)
      return (d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds())
    }
    /** fetch 包装：永不抛错；超时/网络/非 JSON 都回 { ok:false, code, message }。 */
    async function api(path, body) {
      if (typeof fetch !== "function") return { ok: false, code: "no-fetch" }
      const ctl = typeof AbortController === "function" ? new AbortController() : null
      const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : null
      try {
        const init = { method: body === undefined ? "GET" : "POST", credentials: "same-origin", headers: { Accept: "application/json" } }
        if (body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body) }
        if (ctl) init.signal = ctl.signal
        const res = await fetch(API + path, init)
        if (res.status === 401) return { ok: false, code: "unauthorized" }
        const text = await res.text()
        try { const d = JSON.parse(text); return isObj(d) ? d : { ok: false, code: "bad-json", message: text.slice(0, 160) } } catch (e) { return { ok: false, code: "bad-json", message: text.slice(0, 160) } }
      } catch (e) {
        return { ok: false, code: e && e.name === "AbortError" ? "timeout" : "network", message: txt(e && e.message) }
      } finally { if (timer) clearTimeout(timer) }
    }
    const errDetail = (msg) => {
      const s = txt(msg)
      const i = s.search(/[：:]/)
      return i >= 0 ? s.slice(i + 1).trim() : s
    }
    const errText = (d, T) => {
      const o = obj(d); const code = txt(o.code)
      if (code === "no-fetch") return T("noFetch")
      if (code === "unauthorized") return T("unauthorized")
      if (code === "timeout") return T("timeout")
      if (code === "network") return T("networkError", { msg: txt(o.message) })
      if (code === "bad-json") return txt(o.message) || T("badJson")
      if (code === "conflict") return T("saveConflict")
      if (code === "bad_request") return T("codeBadRequest")
      if (code === "method_not_allowed") return T("codeMethodNotAllowed")
      if (code === "internal") return T("codeInternal", { detail: errDetail(o.message) })
      if (code === "invalid-config") return T("codeInvalidConfig", { detail: errDetail(o.message) })
      if (code === "invalid-workspace") return T("codeInvalidWorkspace", { detail: errDetail(o.message) })
      if (code === "invalid-no-session") return T("codeInvalidNoSession")
      if (code === "invalid-session-not-in-workspace") return T("codeInvalidSessionWorkspace")
      if (code === "invalid-session-is-subagent") return T("codeInvalidSessionSubagent")
      if (code === "invalid-session-not-live") return T("codeInvalidSessionLive")
      if (code === "plan-snapshot-failed") return T("codePlanSnapshotFailed")
      if (code === "write-failed") return T("codeWriteFailed", { detail: txt(o.message) || code })
      if (code === "guard-failed") return T("codeGuardFailed", { detail: errDetail(o.message) || code })
      if (code === "no-controller") return T("codeNoController")
      if (code === "prompt-failed") return T("codePromptFailed", { detail: txt(o.message) || code })
      return txt(o.message) || code || T("unknownError")
    }
    // ── 解析/归一（与服务端 index.mjs 的 windowState 同形：HH:MM-HH:MM；峰段是字符串数组；周几 1-7）
    const normClock = (s) => {
      const m = /^([0-9]{1,2}):([0-9]{2})$/.exec(String(s || "").trim())
      if (!m) return null
      const hh = Number(m[1]); const mm = Number(m[2])
      return hh > 24 || mm > 59 || (hh === 24 && mm !== 0) ? null : pad2(hh) + ":" + pad2(mm)
    }
    const splitRange = (s) => {
      const m = /^[ ]*([0-9]{1,2}:[0-9]{2})[ ]*[-~—–][ ]*([0-9]{1,2}:[0-9]{2})[ ]*$/.exec(String(s || ""))
      const a = m && normClock(m[1]); const b = m && normClock(m[2])
      return a && b ? a + "-" + b : null
    }
    /** 表单文本 → quietHours：空 → null；单段 → [a,b]；多段 → [a-b, …]；非法 → undefined。 */
    const parseQuiet = (text) => {
      const s = txt(text).trim()
      if (!s) return null
      const parts = s.split(/[,，;；]+/).map((x) => x.trim()).filter(Boolean)
      if (!parts.length) return null
      const ranges = []
      for (const p of parts) { const r = splitRange(p); if (!r) return undefined; if (!ranges.includes(r)) ranges.push(r) }
      return ranges.length === 1 ? ranges[0].split("-") : ranges
    }
    const quietToText = (q) => {
      if (typeof q === "string") return q
      const a = arr(q)
      if (!a.length) return ""
      const first = txt(a[0]).trim(); const second = txt(a[1]).trim()
      if (a.length >= 2 && /^[0-9]{1,2}:[0-9]{2}$/.test(first) && /^[0-9]{1,2}:[0-9]{2}$/.test(second)) return first + "-" + second
      return a.map((x) => txt(x).trim()).filter(Boolean).join(", ")
    }
    const parseRanges = (text) => {
      const out = []; const bad = []
      for (const raw of txt(text).split(/[,，;；]+/)) {
        const t = raw.trim(); if (!t) continue
        const r = splitRange(t)
        if (r) { if (!out.includes(r)) out.push(r) } else bad.push(t)
      }
      return { ranges: out, bad }
    }
    const parseDays = (text) => {
      const out = []; const bad = []
      const push = (n) => { const v = Math.trunc(n); if (v >= 1 && v <= 7) { if (!out.includes(v)) out.push(v) } else bad.push(String(n)) }
      for (const raw of txt(text).split(/[,，;； ]+/)) {
        const t = raw.trim(); if (!t) continue
        const m = /^([0-9]+)[ ]*[-~][ ]*([0-9]+)$/.exec(t)
        if (m) { let a = Number(m[1]); let b = Number(m[2]); if (a > b) { const x = a; a = b; b = x } for (let i = a; i <= b; i++) push(i) }
        else if (/^[0-9]+$/.test(t)) push(Number(t))
        else bad.push(t)
      }
      return { days: out.sort((a, b) => a - b), bad }
    }
    const daysToText = (days) => {
      const s = Array.from(new Set(arr(days).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7))).sort((a, b) => a - b)
      const out = []
      for (let i = 0; i < s.length; i++) { const a = s[i]; let b = a; while (i + 1 < s.length && s[i + 1] === b + 1) b = s[++i]; out.push(a === b ? String(a) : a + "-" + b) }
      return out.join(",")
    }
    /** 状态只取 /status；pending 优先于 advancing；兼容旧 arm 形状与旧秒数字段。 */
    const pillStateOf = (d) => {
      const ts = obj(obj(d && d.trigger).state); const arm = obj(obj(d && d.advance).arm)
      const pending = ts.pending === true || (ts.pending === undefined && arm.pending === true)
      if (pending) { const raw = ts.secondsLeft != null ? ts.secondsLeft : arm.secondsLeft; return { state: "pending", secondsLeft: Math.max(0, Math.round(Number(raw) || 0)) } }
      return { state: ts.advancing === true ? "on" : "off", secondsLeft: 0 }
    }
    const stateText = (d, T) => { const s = pillStateOf(d); return s.state === "pending" ? T("statePending", { n: s.secondsLeft }) : s.state === "on" ? T("stateOn") : T("stateOff") }
    const yn = (v, T) => (v === true ? T("yes") : v === false ? T("no") : "—")
    const planLine = (d, T) => {
      const p = obj(d && d.plan); if (!Object.keys(p).length) return "—"
      const act = txt(p.action) || (p.required === true ? "required" : p.exists === true ? "exists" : p.exists === false ? "missing" : "—")
      const items = (p.openItems != null || p.totalItems != null || p.bytes != null) ? T("planUnfinished", { open: show(p.openItems, "0"), total: show(p.totalItems, "0") }) + (p.bytes != null ? " · " + p.bytes + "B" : "") : ""
      return act + " · " + show(txt(p.rel) || txt(p.file)) + items + (p.reason ? " · " + p.reason : "")
    }
    const guardLine = (d, T) => {
      const raw = Object.keys(obj(d && d.guard)).length ? obj(d.guard) : obj(obj(d && d.bootstrap).guard)
      if (!Object.keys(raw).length) return "—"
      return "done=" + yn(raw.done, T) + " · slotDone=" + yn(raw.slotDone, T) + (raw.rc != null ? " · rc=" + raw.rc : "") + (raw.why ? " · " + raw.why : "") + (raw.code ? " · " + raw.code : "")
    }
    const deliverLine = (d, T) => {
      const ts = obj(obj(d && d.trigger).state); const ld = obj(ts.lastDeliver); const err = txt(ts.lastError) || txt(obj(d).lastError)
      const head = ld.at ? fmtAt(ld.at) + " · " + (ld.ok === false ? T("deliveryFailed") : T("deliveryOk")) + (ld.code ? " · " + ld.code : "") + (ld.kind ? " · " + ld.kind : "") + (ld.slot ? " · " + ld.slot : "") : "—"
      return head + (err ? T("deliveryError", { msg: err }) : "")
    }
    const continueLine = (d, T) => {
      const c = obj(d && d.continue); if (!Object.keys(c).length) return "—"
      return (c.on === true ? T("continueOn") : T("continueOff")) + " · " + T("continueHour", { used: show(c.used != null ? c.used : c.usedLastHour, "0"), max: show(c.maxPerHour) }) + (c.gapSeconds != null ? T("continueGap", { gap: c.gapSeconds }) : "")
    }
    const windowLine = (d, T) => {
      const w = obj(d && d.window); const c = obj(d && d.config); const adv = obj(d && d.advance); const out = []
      if (Object.keys(w).length) out.push(T("quietOn", { v: yn(w.inQuiet, T) }) + " · " + T("peakOn", { v: yn(w.inPeak, T) }) + (w.mode ? " · " + w.mode : "") + (w.load ? " · " + T("loadLabel", { v: w.load }) : ""))
      out.push(T("levelLabel", { v: show(txt(adv.level) || txt(c.advanceLevel)) }) + (adv.running !== undefined ? " · " + T("runningLabel", { v: yn(adv.running, T) }) : "") + (adv.heavyAllowed !== undefined ? " · " + T("heavyLabel", { v: yn(adv.heavyAllowed, T) }) : ""))
      return out.join(" · ")
    }
    const countsLine = (d, T) => {
      const c = obj(d && d.counts); if (!Object.keys(c).length) return "—"
      return T("deliveries", { n: show(c.deliveries, "0") }) + " · " + T("errors", { n: show(c.errors, "0") })
    }
    /** session.mode 在配置文件里；/status 若没暴露就返回空串（未知）。 */
    const baseSessionMode = (d) => {
      const raw = txt(obj(obj(d && d.config).session).mode) || txt(obj(obj(d && d.trigger).session).mode) || txt(obj(d && d.trigger).sessionMode) || txt(obj(d && d.session).mode) || txt(obj(obj(d && d.config).trigger).mode)
      return raw === "new" ? "new" : raw === "attach" ? "attach" : ""
    }
    const formFromStatus = (d) => {
      const c = obj(d && d.config); const trg = obj(c.trigger); const peak = obj(c.peak); const mode = baseSessionMode(d)
      return {
        triggerMode: trg.mode === "interval" ? "interval" : "onIdle",
        intervalMinutes: String(c.intervalMinutes == null ? 60 : c.intervalMinutes), idleDelaySeconds: String(trg.idleDelaySeconds == null ? 30 : trg.idleDelaySeconds),
        timeoutMinutes: String(c.timeoutMinutes == null ? 0 : c.timeoutMinutes), card: txt(trg.card) || "tick-1h",
        advanceLevel: ["aggressive", "standard", "cautious"].includes(c.advanceLevel) ? c.advanceLevel : "standard",
        continueNext: trg.continueNext === true, continueMaxPerHour: String(trg.continueMaxPerHour == null ? 4 : trg.continueMaxPerHour),
        continueGapSeconds: String(trg.continueGapSeconds == null ? 60 : trg.continueGapSeconds),
        askUserHours: txt(c.askUserHours) || "06:00-19:00", lightHours: txt(c.lightHours) || "06:00-19:00",
        quietHours: quietToText(c.quietHours), peakRanges: arr(peak.ranges).join(", "), workdays: daysToText(peak.workdays),
        sessionMode: mode === "new" ? "new" : "attach", sessionId: txt(trg.sessionId) || txt(obj(d && d.trigger).linked) || txt(obj(c.session).sessionId),
      }
    }
    /** 表单 → patch（一次保存全部字段；peak 只交 {ranges, workdays}，服务端一层合并保留其余键）。返回 { error } 或 { patch }。 */
    const buildPatch = (f, cur, liveIds, T) => {
      const interval = Number(f.intervalMinutes); const timeout = Number(f.timeoutMinutes); const idle = Number(f.idleDelaySeconds)
      if (!Number.isFinite(interval) || interval < 1) return { error: T("errInterval") }
      if (!Number.isFinite(timeout) || timeout < 0 || timeout > 1440) return { error: T("errTimeout") }
      if (!Number.isFinite(idle) || idle < 0) return { error: T("errIdle") }
      const maxPer = Number(f.continueMaxPerHour); const gap = Number(f.continueGapSeconds)
      if (!Number.isFinite(maxPer) || maxPer < 1 || maxPer > 60) return { error: T("errMaxPer") }
      if (!Number.isFinite(gap) || gap < 0) return { error: T("errGap") }
      const ask = splitRange(f.askUserHours); const light = splitRange(f.lightHours)
      if (!ask) return { error: T("errAsk") }
      if (!light) return { error: T("errLight") }
      const quiet = parseQuiet(f.quietHours); if (quiet === undefined) return { error: T("errQuiet") }
      const pr = parseRanges(f.peakRanges); const pd = parseDays(f.workdays)
      if (pr.bad.length) return { error: T("errPeak", { bad: pr.bad.join(", ") }) }
      if (pd.bad.length) return { error: T("errWorkdays", { bad: pd.bad.join(", ") }) }
      const baseSid = txt(obj(obj(cur && cur.config).trigger).sessionId).trim(); const sid = txt(f.sessionId).trim()
      const trigger = {
        mode: f.triggerMode === "onIdle" ? "onIdle" : "interval", idleDelaySeconds: Math.round(idle), card: txt(f.card).trim() || "tick-1h",
        continueNext: Boolean(f.continueNext), continueMaxPerHour: Math.round(maxPer), continueGapSeconds: Math.round(gap), deliver: "session",
      }
      if (f.sessionMode === "new") { if (baseSid) trigger.sessionId = "" }
      else if (sid !== baseSid) trigger.sessionId = sid
      else if (sid && arr(liveIds).includes(sid)) trigger.sessionId = sid
      const patch = {
        timeoutMinutes: Math.round(timeout),
        advanceLevel: ["aggressive", "standard", "cautious"].includes(f.advanceLevel) ? f.advanceLevel : "standard",
        askUserHours: ask, lightHours: light, quietHours: quiet, peak: { ranges: pr.ranges, workdays: pd.days }, trigger,
      }
      // session.mode 宿主不一定在 /status 暴露：只在能确定有变化时才写，避免把隐藏的 new 覆成 attach。
      if (f.sessionMode === "new") patch.session = { mode: "new" }
      else if (baseSessionMode(cur) !== "attach") patch.session = { mode: "attach" }
      return { patch }
    }
    const S = {
      root: { display: "flex", flexDirection: "column", gap: 12, color: "var(--dsw-alias-label-primary)", fontFamily: "inherit", fontSize: 14, lineHeight: 1.5, minWidth: 0 },
      card: { border: "1px solid " + BORDER, borderRadius: 10, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8, minWidth: 0, boxSizing: "border-box" },
      row: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 },
      title: { fontSize: 14, fontWeight: 600 },
      muted: { opacity: 0.65, fontSize: 12, fontWeight: 400 },
      accent: { color: ACCENT, fontWeight: 600 },
      btn: { fontSize: 13, padding: "4px 10px", borderRadius: 6, border: "1px solid " + BORDER, background: "transparent", color: "inherit", cursor: "pointer", fontFamily: "inherit", fontWeight: 500, lineHeight: 1.4 },
      btnPrimary: { fontSize: 13, padding: "4px 12px", borderRadius: 6, border: "1px solid " + ACCENT, background: "transparent", color: ACCENT, cursor: "pointer", fontFamily: "inherit", fontWeight: 600, lineHeight: 1.4 },
      input: { fontSize: 13, height: 28, padding: "0 8px", borderRadius: 6, border: "1px solid " + BORDER, background: "transparent", color: "inherit", width: "100%", minWidth: 0, boxSizing: "border-box", fontFamily: "inherit", lineHeight: 1.4 },
      grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "6px 10px", alignItems: "start" },
      kvGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "3px 14px" },
      mono: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontVariantNumeric: "tabular-nums" },
      msg: { fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.5, padding: "6px 8px", borderRadius: 6, border: "1px solid " + BORDER },
      msgErr: { borderColor: ERROR, color: ERROR },
    }
    function Field({ label, hint, children }) {
      return h("label", { style: { display: "flex", flexDirection: "column", gap: 2, fontSize: 13, minWidth: 0 } },
        h("span", { title: label, style: Object.assign({}, S.muted, { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }, label),
        children,
        hint ? h("span", { style: { opacity: 0.5, fontSize: 12, lineHeight: 1.4 } }, hint) : null)
    }
    const kv = (key, label, value) => h("div", { key, style: { display: "flex", gap: 6, minWidth: 0, alignItems: "baseline" } },
      h("span", { style: { opacity: 0.55, flex: "0 0 auto" } }, label),
      h("span", { style: { minWidth: 0, overflowWrap: "anywhere" } }, value))
    function AutoTickSection(props) {
      const T = tOf(props)
      const [status, setStatus] = useState(null)
      const [hist, setHist] = useState({ items: [], total: 0 })
      const [aux, setAux] = useState({ cards: [], sessions: [] })
      const [auxErr, setAuxErr] = useState("")
      const [showDetails, setShowDetails] = useState(false)
      const [showHistory, setShowHistory] = useState(false)
      const [form, setForm] = useState(null)
      const [busy, setBusy] = useState("")
      const [msg, setMsg] = useState(null)
      const alive = useRef(true)
      const initForm = useRef(false)
      const baseRevisionRef = useRef(null)
      const dirtyRef = useRef(false)
      const tRef = useRef(T); tRef.current = T
      // 首次挂载/显式刷新才重置表单；5s 轮询只刷新 status，不覆盖用户正在改的表单。
      const reloadStatus = useCallback(async (resetForm) => {
        const d = await api("/status")
        if (!alive.current) return d
        if (d.ok === false) { setMsg({ kind: "err", text: tRef.current("readStatusFail", { msg: errText(d, tRef.current) }) }); return d }
        setStatus(d)
        if (resetForm === true || !initForm.current) { initForm.current = true; setForm(formFromStatus(d)); baseRevisionRef.current = d.revision == null ? null : d.revision; dirtyRef.current = false }
        else if (d.revision != null && d.revision !== baseRevisionRef.current && !dirtyRef.current) { setForm(formFromStatus(d)); baseRevisionRef.current = d.revision }
        return d
      }, [])
      const reloadHistory = useCallback(async () => {
        const d = await api("/history?limit=10")
        if (!alive.current || d.ok === false) return
        const items = arr(d.items).length ? arr(d.items) : arr(d.records)
        setHist({ items: items.slice(0, 10), total: Number(d.total) || items.length })
      }, [])
      const reloadAux = useCallback(async (ws) => {
        const [c, s] = await Promise.all([api("/cards"), api("/sessions" + (ws ? "?workspace=" + encodeURIComponent(ws) : ""))])
        if (!alive.current) return
        const TT = tRef.current
        const fails = []
        if (c.ok === false) fails.push(TT("auxCardsFail", { msg: errText(c, TT) }))
        if (s.ok === false) fails.push(TT("auxSessionsFail", { msg: errText(s, TT) }))
        setAuxErr(fails.join("  "))
        setAux((prev) => {
          const pc = arr(prev.cards); const ps = arr(prev.sessions)
          if (c.ok === false && s.ok === false) return prev
          const cards = c.ok === false ? pc : (arr(c.items).length ? arr(c.items) : arr(c.cards).map((n) => ({ name: String(n) })))
          return { cards, sessions: s.ok === false ? ps : arr(s.items) }
        })
      }, [])
      const reloadAll = useCallback(async (resetForm) => {
        const d = await reloadStatus(resetForm)
        if (d && d.ok !== false) await Promise.all([reloadHistory(), reloadAux(txt(d.workspace) || txt(obj(d.config).workspace))])
      }, [reloadStatus, reloadHistory, reloadAux])
      useEffect(() => {
        alive.current = true; initForm.current = false
        void reloadAll(true)
        const timer = setInterval(() => { void reloadStatus(false) }, 5000)
        return () => { alive.current = false; clearInterval(timer) }
      }, [reloadAll, reloadStatus])
      const run = useCallback(async (key, fn) => {
        if (busy) return
        setBusy(key); setMsg(null)
        try { await fn() } finally { if (alive.current) setBusy("") }
      }, [busy])
      const doRefresh = () => void run("refresh", async () => {
        initForm.current = false
        await reloadAll(true)
        setMsg({ kind: "ok", text: T("refreshed") })
      })
      const doToggle = () => void run("toggle", async () => {
        const st = pillStateOf(status); const pending = st.state === "pending"; const on = st.state === "on"
        const d = pending ? await api("/disarm", {}) : on ? await api("/enable", { enabled: false }) : await api("/arm", {})
        if (d.ok === false) { setMsg({ kind: "err", text: (pending ? T("disarmFailed", { msg: errText(d, T) }) : T("toggleFailed", { msg: errText(d, T) })) }); return }
        const becomingPending = d.state === "pending"
        const nextOn = d.state === "on" || (d.state === undefined && d.enabled === true)
        setMsg({ kind: "ok", text: becomingPending ? T("countdownToast", { n: Math.round(Number(d.delaySeconds) || 30) }) : nextOn ? T("enabledNotice") : T("disabledNotice") })
        const fresh = await reloadStatus(false); await reloadHistory()
        if (fresh && fresh.ok !== false && fresh.revision != null) baseRevisionRef.current = fresh.revision
      })
      const doTick = () => void run("tick", async () => {
        const d = await api("/tick", { force: true })
        if (d.ok === false) setMsg({ kind: "err", text: T("tickFailed", { msg: errText(d, T), code: d.code ? " (" + d.code + ")" : "" }) })
        else {
          const parts = [d.delivered === true ? T("tickDelivered") : T("tickSkipped"), txt(d.code), txt(d.slot) ? T("slotLabel", { slot: txt(d.slot) }) : ""].filter(Boolean)
          setMsg({ kind: d.delivered === true ? "ok" : "info", text: T("tickResult", { parts: Array.from(new Set(parts)).join(" · ") }) })
        }
        await reloadStatus(false); await reloadHistory()
      })
      const doDryRun = () => void run("dry", async () => {
        const d = await api("/dry-run", {})
        if (d.ok === false) { setMsg({ kind: "err", text: T("dryFailed", { msg: errText(d, T) }) }); return }
        const plan = obj(d.plan)
        const parts = [d.wouldDeliver === true ? T("wouldDeliver") : T("wouldNotDeliver"), txt(d.code) ? "code=" + txt(d.code) : "", txt(d.session) ? T("drySession", { id: txt(d.session) }) : "", plan.action ? T("dryPlan", { action: txt(plan.action), rel: plan.rel ? " (" + txt(plan.rel) + ")" : "" }) : ""].filter(Boolean)
        setMsg({ kind: d.wouldDeliver === true ? "ok" : "info", text: T("dryResult", { parts: parts.join(" · ") }) })
        await reloadStatus(false); await reloadHistory()
      })
      const doBootstrap = () => void run("boot", async () => {
        const d = await api("/bootstrap", {})
        if (d.ok === false) { setMsg({ kind: "err", text: T("bootFailed", { msg: errText(d, T) }) }); return }
        const created = arr(d.created); const kept = arr(d.kept)
        setMsg({ kind: "ok", text: T("bootResult", { created: created.length, kept: kept.length, list: created.length ? " (" + created.join(", ") + ")" : "" }) })
        await reloadStatus(false); await reloadHistory()
      })
      const doSave = () => void run("save", async () => {
        if (!form) return
        const liveIds = aux.sessions.filter((s) => s && s.live !== false && s.id).map((s) => String(s.id))
        const built = buildPatch(form, status, liveIds, T)
        if (built.error) { setMsg({ kind: "err", text: built.error }); return }
        const expected = baseRevisionRef.current != null ? baseRevisionRef.current : (status && status.revision)
        const d = await api("/config", { expected, patch: built.patch })
        if (d.ok === false) {
          const conflict = d.code === "conflict"
          setMsg({ kind: "err", text: conflict ? T("saveConflict") : T("saveFailed", { msg: errText(d, T), code: d.code ? " (" + d.code + ")" : "" }) })
          if (conflict) await reloadStatus(true)
          return
        }
        const changed = arr(d.changed); const snap = obj(d.planSnapshot)
        const snapText = snap.attempted === true ? (snap.ok === false ? T("planSnapshotFailed", { reason: show(snap.reason) }) : T("planSnapshotSynced")) : ""
        setMsg({ kind: snap.ok === false ? "err" : "ok", text: (changed.length ? T("saved", { keys: changed.join(", ") }) : T("savedNoChange")) + snapText })
        await reloadStatus(true); await reloadHistory(); await reloadAux(txt(status && status.workspace))
      })
      const setField = (key) => (e) => {
        const tgt = e && e.target ? e.target : null
        const value = tgt ? (tgt.type === "checkbox" ? tgt.checked : tgt.value) : e
        dirtyRef.current = true
        setForm((f) => (f ? Object.assign({}, f, { [key]: value }) : f))
      }
      const f = form || formFromStatus(status || {})
      if (!status) {
        return h("div", { style: S.root },
          h("div", { style: S.card },
            h("div", { style: S.row }, h("span", { style: S.title }, T("title")), h("span", { style: S.muted }, T("loading")), h("button", { type: "button", style: S.btn, disabled: Boolean(busy), "aria-busy": busy === "refresh", onClick: doRefresh }, busy === "refresh" ? T("refreshing") : T("refresh"))),
            msg ? h("div", { style: Object.assign({}, S.msg, msg.kind === "err" ? S.msgErr : null) }, msg.text) : null))
      }
      const st = pillStateOf(status); const on = st.state === "on"
      const toggleLabel = st.state === "pending" ? T("undoCountdown", { n: st.secondsLeft }) : on ? T("toggleOff") : T("toggleOn")
      const cardNames = []
      for (const it of arr(aux.cards)) { const n = txt(it && it.name); if (n && !cardNames.includes(n)) cardNames.push(n) }
      if (f.card && !cardNames.includes(f.card)) cardNames.push(f.card)
      const opt = (value, label, key) => h("option", { key: key === undefined ? value : key, value }, label)
      const sessItems = arr(aux.sessions).filter((s) => s && s.id)
      const selOpts = sessItems.map((s) => ({ id: String(s.id), label: (s.live === false ? T("offlineSuffix") : "") + (txt(s.title) || String(s.id)) }))
      if (f.sessionId && !selOpts.some((s) => s.id === f.sessionId)) selOpts.unshift({ id: f.sessionId, label: T("currentOfflineSuffix") + f.sessionId })
      const input = (key, value, type, extra) => h("input", Object.assign({ key, id: "auto-tick-ui-" + key, type: type || "text", value: show(value, ""), onChange: setField(key), spellCheck: false, style: S.input }, extra || {}))
      const select = (key, value, options, extra) => h("select", Object.assign({ key, id: "auto-tick-ui-" + key, value, onChange: setField(key), style: S.input }, extra || {}), options.map((o) => opt(o[0], o[1])))
      const leftFields = [
        h(Field, { key: "triggerMode", label: T("fieldTriggerMode") }, select("triggerMode", f.triggerMode, [["onIdle", T("optOnIdle")], ["interval", T("optInterval")]])),
        h(Field, { key: "intervalMinutes", label: T("fieldInterval") }, input("intervalMinutes", f.intervalMinutes, "number", { min: 1, step: 1 })),
        h(Field, { key: "idleDelaySeconds", label: T("fieldIdle") }, input("idleDelaySeconds", f.idleDelaySeconds, "number", { min: 0, step: 1 })),
        h(Field, { key: "timeoutMinutes", label: T("fieldTimeout") }, input("timeoutMinutes", f.timeoutMinutes, "number", { min: 0, step: 1 })),
        h(Field, { key: "card", label: T("fieldCard") }, select("card", f.card, cardNames.map((n) => [n, n]))),
        h(Field, { key: "advanceLevel", label: T("fieldLevel") }, select("advanceLevel", f.advanceLevel, [["aggressive", T("optAggressive")], ["standard", T("optStandard")], ["cautious", T("optCautious")]])),
        h(Field, { key: "continueMaxPerHour", label: T("fieldMaxPerHour") }, input("continueMaxPerHour", f.continueMaxPerHour, "number", { min: 1, max: 60, step: 1 })),
        h(Field, { key: "continueGapSeconds", label: T("fieldGap") }, input("continueGapSeconds", f.continueGapSeconds, "number", { min: 0, step: 1 })),
        h(Field, { key: "askUserHours", label: T("fieldAsk"), hint: T("hintTime") }, input("askUserHours", f.askUserHours, "text")),
        h(Field, { key: "lightHours", label: T("fieldLight"), hint: T("hintTimeShort") }, input("lightHours", f.lightHours, "text")),
        h(Field, { key: "quietHours", label: T("fieldQuiet"), hint: T("hintQuiet") }, input("quietHours", f.quietHours, "text")),
        h(Field, { key: "peakRanges", label: T("fieldPeakRanges"), hint: T("hintPeakRanges") }, input("peakRanges", f.peakRanges, "text")),
        h(Field, { key: "workdays", label: T("fieldWorkdays"), hint: T("hintWorkdays") }, input("workdays", f.workdays, "text")),
        h(Field, { key: "sessionMode", label: T("fieldSessionMode") }, select("sessionMode", f.sessionMode, [["attach", T("optAttach")], ["new", T("optNew")]])),
        h(Field, { key: "sessionId", label: T("fieldSessionId"), hint: f.sessionMode === "new" ? T("hintSessionNew") : T("hintSessionAttach") },
          h("select", { id: "auto-tick-ui-sessionId", value: f.sessionId, onChange: setField("sessionId"), style: S.input, disabled: f.sessionMode === "new" },
            [opt("", T("optNoSession"))].concat(selOpts.map((s) => opt(s.id, s.label, s.id))))),
      ]
      const contBox = h("div", { key: "continueNext", style: { display: "flex", flexDirection: "column", gap: 2, fontSize: 13, minWidth: 0 } },
        h("div", { style: { display: "flex", alignItems: "baseline", gap: 6, minWidth: 0 } },
          h("span", { title: T("fieldContinueNext"), style: Object.assign({}, S.muted, { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }, T("fieldContinueNext")),
          h("span", { title: T("hintContinueNext"), style: { opacity: 0.5, fontSize: 12, lineHeight: 1.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 } }, T("hintContinueNext"))),
        h("div", { style: { display: "flex", alignItems: "center", gap: 6, minHeight: 28, fontSize: 13 } },
          h("input", { id: "auto-tick-ui-continueNext", type: "checkbox", checked: Boolean(f.continueNext), onChange: setField("continueNext"), style: { cursor: "pointer", margin: 0 } }),
          h("span", null, f.continueNext ? T("stateOn") : T("stateOff"))))
      const statusCard = h("div", { style: S.card },
        h("div", { style: S.row },
          h("span", { style: S.title }, T("title")),
          h("span", { style: S.accent }, stateText(status, T)),
          h("span", { style: Object.assign({}, S.muted, S.mono) }, T("revision", { rev: show(status.revision) })),
          h("span", { style: S.muted }, T("updatedAt", { at: fmtAt(status.at) })),
          h("button", { type: "button", style: S.btn, disabled: Boolean(busy), "aria-busy": busy === "refresh", onClick: doRefresh }, busy === "refresh" ? T("refreshing") : T("refresh")),
          h("button", { type: "button", style: S.btn, "aria-expanded": showDetails, "aria-controls": "auto-tick-ui-status-details", onClick: () => setShowDetails((v) => !v) }, showDetails ? T("detailsHide") : T("detailsShow"))),
        showDetails ? h("div", { id: "auto-tick-ui-status-details", style: { maxHeight: 168, overflowY: "auto", paddingRight: 4 } },
          h("div", { style: S.kvGrid },
            kv("plan", T("plan"), planLine(status, T)),
            kv("guard", T("guard"), guardLine(status, T)),
            kv("deliver", T("deliver"), deliverLine(status, T)),
            kv("continue", T("continueNext"), continueLine(status, T)),
            kv("window", T("window"), windowLine(status, T)),
            kv("counts", T("counts"), countsLine(status, T)))) : null,
        h("div", { style: S.row },
          h("button", { type: "button", style: on || st.state === "pending" ? S.btn : S.btnPrimary, disabled: Boolean(busy), "aria-pressed": on || st.state === "pending", "aria-busy": busy === "toggle", onClick: doToggle }, busy === "toggle" ? T("toastWorking") : toggleLabel),
          h("button", { type: "button", style: S.btnPrimary, disabled: Boolean(busy), "aria-busy": busy === "tick", onClick: doTick }, busy === "tick" ? T("tickBusy") : T("tickNow")),
          h("button", { type: "button", style: S.btn, disabled: Boolean(busy), "aria-busy": busy === "dry", onClick: doDryRun }, busy === "dry" ? T("dryBusy") : T("dryRun")),
          h("button", { type: "button", style: S.btn, disabled: Boolean(busy), "aria-busy": busy === "boot", onClick: doBootstrap }, busy === "boot" ? T("bootstrapBusy") : T("bootstrap"))),
        msg ? h("div", { style: Object.assign({}, S.msg, msg.kind === "err" ? S.msgErr : null) }, (msg.kind === "err" ? "! " : "") + msg.text) : null)
      const formCard = h("div", { style: S.card },
        h("div", { style: S.row },
          h("span", { style: S.title }, T("settings")),
          h("span", { style: S.muted }, T("settingsHint"))),
        auxErr ? h("div", { role: "alert", style: Object.assign({}, S.msg, S.msgErr) }, auxErr) : null,
        h("div", { style: S.grid }, [contBox].concat(leftFields)),
        h("div", { style: S.row },
          h("button", { type: "button", style: Object.assign({}, S.btnPrimary, busy ? { opacity: 0.5 } : null), disabled: Boolean(busy), "aria-busy": busy === "save", onClick: doSave }, busy === "save" ? T("saving") : T("saveAll")),
          h("span", { style: S.muted }, f.sessionMode === "new" ? T("sessionFollowing") : f.sessionId ? T("sessionLinked", { id: f.sessionId }) : T("sessionUnpinned")),
          h("span", { style: S.muted }, T("revision", { rev: show(status.revision) }))))
      const histRows = hist.items.map((it, i) => {
        const r = obj(it)
        const at = fmtAt(r.at || r.ts)
        const head = [at, txt(r.kind) || "—", r.ok === true ? T("historyOk") : r.ok === false ? T("historyFail") : "—", txt(r.code), txt(r.slot), txt(r.plan)].filter((x) => x && x !== "—").join(" · ") || at
        const body = txt(r.message).split("**").join("")
        return h("div", { key: "h" + i, style: { display: "flex", gap: 8, alignItems: "baseline", fontSize: 12.5, minWidth: 0 } },
          h("span", { style: Object.assign({}, S.mono, { opacity: 0.65, flex: "0 0 auto", maxWidth: "46%", overflowWrap: "anywhere" }) }, head),
          body ? h("span", { style: { minWidth: 0, overflowWrap: "anywhere", opacity: 0.85 } }, body) : null)
      })
      const historyCard = h("div", { style: S.card },
        h("div", { style: S.row },
          h("span", { style: S.title }, T("history")),
          h("span", { style: S.muted }, T("historyCount", { total: show(hist.total, "0"), shown: hist.items.length })),
          h("button", { type: "button", style: S.btn, disabled: Boolean(busy), "aria-busy": busy === "refresh", onClick: doRefresh }, T("refresh")),
          h("button", { type: "button", style: S.btn, "aria-expanded": showHistory, "aria-controls": "auto-tick-ui-history-list", onClick: () => setShowHistory((v) => !v) }, showHistory ? T("historyHide") : T("historyShow"))),
        showHistory ? (histRows.length ? h("div", { id: "auto-tick-ui-history-list", style: { display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto", paddingRight: 4 } }, histRows) : h("span", { style: S.muted }, T("noHistory"))) : null)
      return h("div", { style: S.root }, statusCard, formCard, historyCard)
    }
    const clampPos = (p) => {
      if (!p) return p
      const vw = typeof window !== "undefined" ? Number(window.innerWidth) || 1024 : 1024
      const vh = typeof window !== "undefined" ? Number(window.innerHeight) || 768 : 768
      return { left: Math.round(Math.min(Math.max(4, p.left), Math.max(4, vw - 144))), top: Math.round(Math.min(Math.max(4, p.top), Math.max(4, vh - 40))) }
    }
    const readPos = () => {
      try {
        if (typeof localStorage === "undefined") return null
        const saved = JSON.parse(localStorage.getItem("dsh-auto-tick-pill-pos") || "null")
        if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) return clampPos({ left: saved.left, top: saved.top })
      } catch (e) { /* 无 localStorage 就停在默认角 */ }
      return null
    }
    // ── 右下浮标（React 组件，挂 shell.overlay；仅 /status 轮询 + 左键三态；回执只出气泡 toast，不投会话）
    function AdvancePill(props) {
      const T = tOf(props)
      const [st, setSt] = useState({ state: "off", secondsLeft: 0, error: "" })
      const [notice, setNotice] = useState("")
      const [busy, setBusy] = useState(false)
      const [pos, setPos] = useState(readPos)
      const [dragging, setDragging] = useState(false)
      useEffect(() => {
        if (typeof window === "undefined") return undefined
        const onResize = () => setPos((p) => (p ? clampPos(p) : p))
        window.addEventListener("resize", onResize)
        return () => window.removeEventListener("resize", onResize)
      }, [])
      const btnRef = useRef(null)
      const dragRef = useRef(null)
      const movedRef = useRef(0)
      const aliveRef = useRef(true)
      const busyRef = useRef(false)
      const stRef = useRef(st); stRef.current = st
      const pollRef = useRef(null)
      const noticeTimerRef = useRef(null)
      const toast = (text) => {
        const s = txt(text).split("**").join("")
        if (!s) return
        setNotice(s)
        clearTimeout(noticeTimerRef.current)
        noticeTimerRef.current = setTimeout(() => { if (aliveRef.current) setNotice("") }, 5000)
      }
      const refresh = useCallback(async () => {
        const d = await api("/status")
        if (!aliveRef.current) return
        const prev = stRef.current
        let next
        if (d.ok === false) next = { state: prev.state, secondsLeft: 0, error: d.code === "timeout" ? "timeout" : "conn" }
        else { next = pillStateOf(d); next.error = "" }
        setSt(next)
        clearTimeout(pollRef.current)
        pollRef.current = setTimeout(() => { void refresh() }, next.state === "pending" ? 900 : 3000)
      }, [])
      useEffect(() => {
        aliveRef.current = true
        void refresh()
        return () => { aliveRef.current = false; clearTimeout(pollRef.current); clearTimeout(noticeTimerRef.current) }
      }, [refresh])
      const onPointerDown = (e) => {
        if (e.button !== 0) return
        const el = btnRef.current; if (!el) return
        const r = el.getBoundingClientRect()
        dragRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, baseLeft: r.left, baseTop: r.top }
        movedRef.current = 0
        try { el.setPointerCapture(e.pointerId) } catch (err) { /* 非指针设备 */ }
        setDragging(true)
      }
      const onPointerMove = (e) => {
        const d = dragRef.current; if (!d) return
        const dx = e.clientX - d.startX; const dy = e.clientY - d.startY
        movedRef.current = Math.max(movedRef.current, Math.abs(dx) + Math.abs(dy))
        if (movedRef.current <= 4) return
        const el = btnRef.current; const rect = el ? el.getBoundingClientRect() : { width: 140, height: 36 }
        const vw = typeof window !== "undefined" ? window.innerWidth : 1024
        const vh = typeof window !== "undefined" ? window.innerHeight : 768
        const left = Math.min(Math.max(4, d.baseLeft + dx), Math.max(4, vw - (rect.width || 140) - 4))
        const top = Math.min(Math.max(4, d.baseTop + dy), Math.max(4, vh - (rect.height || 36) - 4))
        d.left = Math.round(left); d.top = Math.round(top)
        setPos({ left: d.left, top: d.top })
      }
      const endDrag = () => {
        const d = dragRef.current; if (!d) return
        dragRef.current = null
        setDragging(false)
        if (movedRef.current > 4 && Number.isFinite(d.left) && Number.isFinite(d.top)) {
          try { if (typeof localStorage !== "undefined") localStorage.setItem("dsh-auto-tick-pill-pos", JSON.stringify({ left: d.left, top: d.top })) } catch (err) { /* 忽略存储失败 */ }
        }
      }
      const onClick = async () => {
        if (movedRef.current > 4) { movedRef.current = 0; return }
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true)
        const prev = stRef.current.state
        const path = prev === "on" ? "/enable" : prev === "pending" ? "/disarm" : "/arm"
        toast(T("toastWorking"))
        try {
          const d = await api(path, prev === "on" ? { enabled: false } : {})
          if (!aliveRef.current) return
          if (d.ok === false) {
            const err = d.code === "timeout" ? "timeout" : (d.code === "network" || d.code === "bad-json" || d.code === "no-fetch" || d.code === "unauthorized") ? "conn" : "rejected"
            setSt({ state: prev, secondsLeft: stRef.current.secondsLeft || 0, error: err })
            toast(errText(d, T))
            return
          }
          let next
          if (d.state === "pending") next = { state: "pending", secondsLeft: Math.max(0, Math.round(Number(d.delaySeconds != null ? d.delaySeconds : d.secondsLeft) || 30)), error: "" }
          else if (d.state === "on" || (d.state === undefined && d.enabled === true)) next = { state: "on", secondsLeft: 0, error: "" }
          else next = { state: "off", secondsLeft: 0, error: "" }
          setSt(next)
          const delay = Math.round(Number(d.delaySeconds) || 30)
          const note = prev === "on" ? T("disabledToast") : prev === "pending" ? T("cancelledToast") : T("countdownToast", { n: delay })
          toast(note)
        } finally {
          busyRef.current = false
          if (aliveRef.current) setBusy(false)
          if (aliveRef.current) { clearTimeout(pollRef.current); pollRef.current = setTimeout(() => { void refresh() }, 300) }
        }
      }
      const errLabel = st.error === "timeout" ? T("connTimeout") : st.error === "rejected" ? T("serverRejected") : st.error === "conn" ? T("connError") : ""
      const label = st.error ? T("pillErrorRetry", { err: errLabel }) : st.state === "pending" ? T("pillPending", { n: st.secondsLeft }) : st.state === "on" ? T("pillOn") : T("pillOff")
      const pillBg = st.error ? "var(--dsw-alias-state-error-primary)" : st.state !== "off" ? PILL_ON_BG : PILL_BG
      const btnStyle = Object.assign({
        position: "fixed", display: "inline-flex", alignItems: "center", gap: 8,
        padding: "8px 14px", borderRadius: 999, border: "1px solid " + pillBg, background: pillBg, color: PILL_FG,
        boxShadow: "var(--dsw-elevation-panel)", cursor: dragging ? "grabbing" : "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 14, lineHeight: 1.2,
        letterSpacing: ".2px", userSelect: "none", touchAction: "none", pointerEvents: "auto", opacity: 1,
      }, pos ? { left: pos.left + "px", top: pos.top + "px" } : { right: "16px", bottom: "16px" })
      const vw = typeof window !== "undefined" ? Number(window.innerWidth) || 1024 : 1024
      const vh = typeof window !== "undefined" ? Number(window.innerHeight) || 768 : 768
      const toastPos = pos
        ? { left: Math.round(Math.min(Math.max(4, pos.left), Math.max(4, vw - 334))) + "px", top: Math.round(Math.max(4, pos.top > 68 ? pos.top - 48 : Math.min(pos.top + 46, vh - 78))) + "px" }
        : { right: "16px", bottom: "64px" }
      return h(React.Fragment, null,
        h("button", { ref: btnRef, id: "auto-tick-advance-pill", type: "button", title: notice || T("pillTitle"), "aria-label": label, "aria-pressed": st.state === "on", "aria-busy": busy, "aria-disabled": busy, onClick, onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag, style: btnStyle },
          h("span", { style: { width: 9, height: 9, borderRadius: "50%", background: PILL_FG, flex: "0 0 auto" } }),
          h("span", null, label)),
        notice ? h("div", { id: "auto-tick-toast", role: "status", "aria-live": "polite", style: Object.assign({ position: "fixed", maxWidth: 320, padding: "10px 12px", borderRadius: 10, border: "1px solid " + TOAST_BG, background: TOAST_BG, color: TOAST_FG, boxShadow: "var(--dsw-elevation-panel)", pointerEvents: "none", fontFamily: "inherit", fontWeight: 500, fontSize: 13.5, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere", opacity: 1 }, toastPos) }, notice) : null)
    }
    return {
      inject: ["slots", "locale"],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }))
        const t = ctx.locale.bind(NS)
        ctx.slots.inject("settings.section", () => ctx.slots.register({ name: "settings.section", id: "auto-tick-ui", order: 60, label: () => t("title"), locale: NS, inject: () => ({ t }) }, AutoTickSection))
        ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "auto-tick-ui.pill", order: 90, label: () => t("pillLabel"), locale: NS, inject: () => ({ t }) }, AdvancePill))
      },
    }
  },
})
