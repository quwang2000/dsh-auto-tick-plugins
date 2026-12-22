# dsh-auto-tick

DeepSeek Harness（DSH）的自动推进插件。宿主入口是 `index.mjs`，同一个包还内置界面 `client.js`，由它提供设置页和浮标。

## 它是干什么的

Auto Tick 是面向 DeepSeek Harness 的工程自动推进器：以自带错峰排期的工作区计划为路线图——重活留闲时、峰段只做轻量；以规则、铁律与守卫验收为闸门，驱动会话走完「制定计划 → 执行推进 → 守卫验收 → 收尾结转」全流程。它不代做任务，而由计划进度、守卫结论与会话忙闲决定此刻催生计划、推进执行、本槽续做、连续推进下一槽，还是停下：未收尾不跳槽，守卫异常即停推，投递失败冷却重试，上一轮结转自动带入下一轮。静默时段停推、连续推进限速，配置事务写入并支持计划快照联动与失败回滚；设置页、浮标、手动推进与推进历史让自动化随时接管、可追溯。需配合工作区计划、守卫与收槽工具，只在本机运行，不外发数据。

## 定位

- 插件只提供机制：触发、投递、闸门、回执、历史。
- 工作区自己的约定放在工作区里：`advanceLayout`、preset、卡片和纪律文件。
- `presets/generic.json` 是最小默认配置；所有状态落在 `<workspace>/.auto-tick/`。
- 要求 DSH `>0.2.0 <0.4.0`、Node.js `>=20`（见 `engines`）。

## 安装与开启

-- 一个包同时提供宿主和界面，安装一次即可：

  ```bash
  dsh plugin add dsh-auto-tick
  ```

  也可以从 DSH 插件管理器 / 插件市场安装。
  从旧的双包版本升级时，先移除旧界面包 `dsh-auto-tick-ui`，再更新 `dsh-auto-tick` 即可。
- `trigger.enabled` 是唯一开关；新安装不会自动启动。
- 在浮标或设置页开启（`POST /plugin-auto-tick/enable`）。倒数开启用 `armDelaySeconds`。
- 配置查找顺序：显式 `configFile` → `preset.configFile` → 已存在的 `configProbeRel` 文件 → `<workspace>/.auto-tick/config.json`；`preset` 指定的预设（默认 `generic`）提供默认值。

## 仓库与发布

- 源码与发布文件位于 <https://github.com/quwang2000/dsh-auto-tick-plugins> 的 `packages/dsh-auto-tick`。
- 发布 tarball 挂在 GitHub Release 的 `dsh-auto-tick-v<版本>` 标签下；npm 不可用时可用 `dsh plugin add <tarball-url>` 安装。

## 语言

- 界面文案通过 DSH locale 服务跟随 DSH 语言（内置 `zh` / `en`）；插件元数据同时提供中文和英文描述。
- 文档提供英文（`README.md`）和中文（`README_ZH.md`）两份。

## 配置键

- `managedBy`：`schedule` 运行内部循环，`manual` 只观察。
- `workspace`：目标工作区的绝对路径。
- `session.mode`：`new` 取最新根会话，`attach` 固定 `trigger.sessionId`。
- `trigger`：`enabled`、`mode`（`onIdle` 或 `interval`）、`card`、`sessionId`、`requireSession`、`idleDelaySeconds`、`armDelaySeconds`、`retryMinutes`、`continueNext`、`continueMaxPerHour`、`continueGapSeconds`。`deliver` 仅展示/兼容用，目前始终是 `session`。
- `peak`：`ranges`（`HH:MM-HH:MM`）、`workdays`（1=周一..7=周日，与界面和时钟一致）、`holidays`（`YYYY-MM-DD` 数组，按非工作日处理）。
- `quietHours`：可选 `[start, end]` 对（如 `["06:00","07:00"]`）或旧的单区间列表（如 `["00:00-24:00"]`）；两种写法都会归一化，界面显示为 `HH:MM-HH:MM`。静默时段内不投递普通推进，也不投递继续/恢复；force 可绕过静默。
- `trigger.mode` 为 `interval` 时使用 `intervalMinutes`；`retention.records` 限制 `history.jsonl` 条数。
- `timeoutMinutes` 持久化（`0..1440`，在设置页编辑）；它与 `retention.days`、`advanceLevel`、`askUserHours`、`lightHours`、`uiLocale` 只在状态里回显，不参与投递决策。
- `advanceLayout`：插件读取或调用的一切路径都来自这里的指针（见下）。

## 决策流程（每个循环）

1. 解析目标会话（`mode` + `trigger.sessionId`）。
2. 非 force 的早退发生在启动任何 plan/guard 工具之前：`trigger.enabled` 为否、`managedBy` 不是 `schedule`、处于重试冷却、或当前命中 `quietHours`（`quiet`）。
3. 解析不到会话即 `no-session`；向宿主查询会话是否在跑；非 force 且忙时在启动 plan/guard 之前就停（`session-busy`）。
4. 计划状态（配置了 `nextToolRel` 则调工具，否则走内置）：`plan`、`exec`、`done`、`wait`、`out-of-window`。
5. 守卫状态（配置了 `guardRel` 则调工具，否则走内置）。配置了守卫文件但缺失或失败即 fail-closed（`guard-failed`）。`force` 跳过启用/观察/冷却、静默、会话忙/计划/空闲等待，但仍会被 `guard-failed` 或 `no-session` 拦住。
6. 守卫说已完成（`rc=3`）且 `plan.action !== 'plan'`：走继续/恢复分支（缺计划时回普通投递分支，以便先把计划建出来）。
   - 关闭持续下一槽：`continue-off`
   - 没有实质进展且本槽未收尾：`no-progress`
   - 超出每小时上限、间隔不够、回合未结束：跳过
   - 否则投递 `resume`（本槽未收尾）或 `continue`（本槽已收尾）。
7. 否则普通推进：计划完成、计划等待、不在时段、本小时已投、空闲延迟未到或间隔未到都会跳过。
8. 通过会话控制器投递提示词；失败则按 `retryMinutes` 进入重试。

## 路由

全部在 `/plugin-auto-tick/` 下：

- `GET status`、`GET history?limit=&before=`、`GET sessions?workspace=`、`GET cards`
- `POST config`（body `{ expected, patch }`）、`POST enable`（body `{ enabled }`）
- `POST arm`、`POST disarm`
- `POST tick`（body `{ force }`）、`POST dry-run`、`POST bootstrap`

## advanceLayout 指针

每个键为空时走内置回退，否则写相对工作区的路径：

- `planDir`、`planNameTemplate`、`planSegments`
- `runsDir`、`disciplineRel`
- `guardRel`、`closeRel`、`cardDir`
- `configProbeRel`、`snapshotToolRel`、`clockToolRel`、`nextToolRel`

`nextToolRel` 的调用方式是 `--json --dir <planDir>`，期望返回 `action`、`planRel` 等字段。`clockToolRel` 的调用方式是 `--json`，期望返回 `date`、`planDate`、`inWindow`、`segment`。`nextToolRel` 为空时，内置计划回退会扫描计划文件里所有 `- [ ]` / `- [x]` 行（外部 `plan-next` 工具只统计 `### .*动态增补` 段内的条目）；`guardRel` 为空时，内置守卫只看最新 `*-<slot>-slot.done.json` 的 `remaining` 数组，不校验计划指纹。生产工作区应把两者都配置上。

## 说明

- 配置写入（设置页保存和开关切换）是事务式的：先写临时文件、同步计划快照、再改名；快照失败会回滚计划并保持配置不变。
- 已知配置字段有服务端校验（`invalid-config`）；非法数字范围、触发模式、星期、时间段或会话模式会被拒绝。
- 计划快照同步复用执行时相同的 `planState` 路径（含工具），并在内存里评估待写入配置，所以改 `advanceLayout` 或 `workspace` 时仍能找对计划。
- `advance.running` 反映最近一次宿主运行态查询（`runtime.lastRunning === true`）。
- 卡片文件缺失时会给出简短兜底提示，而不是指向不存在的卡。
- `counts` 只暴露 `deliveries` 和 `errors`；跳过循环只更新 `lastSkip`，且跳过码/原因变化时才写盘。
- 运行状态位于 `<stateDir>/trigger.json` 和 `history.jsonl`。
- 数据访问：只读取工作区配置、计划文件、运行记录和 DSH 会话列表；写入本机状态、历史和配置；不向外部发送数据。关闭后停止自动投递，正在运行的会话不受影响。
