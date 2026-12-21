# dsh-auto-tick-ui

`dsh-auto-tick` 的界面半体：一个设置页加一个浮标。

- 设置区（`settings.section`，id `auto-tick-ui`，order 60，标签 自动推进 / Auto Tick）：实时状态、计划/守卫/投递/继续/时段/计数摘要、动作按钮（开关、立即推一次、试运行、建骨架、刷新）、一张带单个保存按钮的表单、最近历史。
- 浮标（`shell.overlay`，id `auto-tick-ui.pill`，order 90）：可拖动（加载和窗口变化时位置夹紧在视口内）；点击按 关→倒数→撤销 或 开→关 切换。设置页开关走同一套倒数逻辑。反馈只用短 toast，不往会话里投消息。
- 文案通过 DSH locale 服务（`ctx.locale.register` 注册 `zh`/`en` 字典，`ctx.locale.bind` 绑定）。没有单独语言选项，`uiLocale` 只在宿主状态里回显。
- 样式全部走 DSH 主题 token（`--dsw-alias-*`），浅色/深色跟随宿主。浮标按状态用 `button-primary-fill`、`button-info-fill` 或 `state-error-primary`，文字用 `label-primary-foreground`，阴影用 `--dsw-elevation-panel`；toast 用 `toast-bg`/`toast-label`。文字使用固定的 12–14 px 字号，不随宿主大字号放大。
- 不向 `document.body` 追加 DOM；浮标挂在 `shell.overlay` 槽位里。轮询都在本机：设置页每 5 秒刷新状态；浮标每 3 秒轮询（倒数中每 0.9 秒）。

## 要求

- DSH `>0.2.0 <0.4.0`、Node.js `>=20`（见 `engines`）。
- 宿主包 `dsh-auto-tick` 已安装并启用。

## 安装

```bash
dsh plugin add dsh-auto-tick
dsh plugin add dsh-auto-tick-ui
```

也可以从 DSH 插件管理器 / 插件市场安装；两个包通过同一 profile 下的 `/plugin-auto-tick/*` 通信。

## 仓库与发布

- 源码与发布文件位于 <https://github.com/quwang2000/dsh-auto-tick-plugins> 的 `packages/dsh-auto-tick-ui`。
- 发布 tarball 挂在 GitHub Release 的 `dsh-auto-tick-ui-v<版本>` 标签下；npm 不可用时可用 `dsh plugin add <tarball-url>` 安装。

## 语言

所有可见文案经 DSH locale 服务跟随 DSH 语言；内置 `zh`、`en` 字典。元数据描述在 `locale/zh.json`、`locale/en.json` 中本地化。文档提供英文（`README.md`）和中文（`README_ZH.md`）。

## 表单字段

- `trigger.mode`（`onIdle` / `interval`）、`intervalMinutes`、`idleDelaySeconds`、`timeoutMinutes`（`0..1440`）、`trigger.card`
- `advanceLevel`、`continueNext`、`continueMaxPerHour`、`continueGapSeconds`
- `askUserHours`、`lightHours`、`quietHours`（`HH:MM-HH:MM`，接受逗号分隔多段）、`peak.ranges`、`peak.workdays`（1–7，1=周一）
- `session.mode`（`attach` / `new`）与 `trigger.sessionId`（当前工作区的活跃根会话）

保存提交 `{ expected, patch }`，`expected` 是表单加载时捕获的 revision（不是后来轮询的结果）；宿主做 compare-and-swap，冲突时返回 `conflict`，界面随后重新加载最新状态。patch 只含界面编辑的字段（`trigger`、`peak`、`quietHours`、`askUserHours`、`lightHours`、`advanceLevel`、`intervalMinutes`、`timeoutMinutes`，必要时 `session`）；开关状态和运行态不会提交。

## 生效字段与仅展示字段

- 影响投递：`trigger.*`、`intervalMinutes`、`peak.*`、`quietHours`、`session.mode`、`managedBy`、`workspace`、`advanceLayout`。
- 持久化/回显但不参与投递决策：`timeoutMinutes`、`retention.days`、`advanceLevel`、`askUserHours`、`lightHours`、`trigger.deliver`、`uiLocale`。

## 许可证

MIT（见 `LICENSE`）。
