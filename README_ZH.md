# Auto Tick 插件（DeepSeek Harness）

Auto Tick 为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）会话提供空闲或定间隔的自动推进。宿主插件从工作区工具读取计划与收槽状态，向绑定的会话投递精简推进卡；界面插件提供设置页和可拖动的浮标。

| 包 | 版本 | 作用 |
| --- | --- | --- |
| [`dsh-auto-tick`](packages/dsh-auto-tick) | 0.5.0 | 宿主：触发、闸门、计划/守卫适配、投递、本地历史 |
| [`dsh-auto-tick-ui`](packages/dsh-auto-tick-ui) | 0.4.0 | 界面：设置区与 `shell.overlay` 浮标 |

<img src="assets/icons/dsh-auto-tick-512.png" width="96" alt="Auto Tick"> <img src="assets/icons/dsh-auto-tick-ui-512.png" width="96" alt="Auto Tick UI">

## 要求

- DSH `>0.2.0 <0.4.0-0`（已在 0.3.0-rc.4 实测）。
- Node.js `>=20`。
- 宿主与界面安装在同一 DSH profile；界面只调用宿主的 `/plugin-auto-tick/*` 路由。
- 新安装后宿主默认关闭，需在浮标或设置页打开 `trigger.enabled`。

## 安装

npm 已发布后：

```bash
dsh plugin add dsh-auto-tick
dsh plugin add dsh-auto-tick-ui
```

直接从 GitHub Release tarball 安装（不依赖 npm）：

```bash
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.5.0/dsh-auto-tick-0.5.0.tgz
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-ui-v0.4.0/dsh-auto-tick-ui-0.4.0.tgz
```

`dsh plugin add` 会转发给 profile 内的 pnpm，因此本地 `.tgz` 路径也可用。

## 功能

- **宿主（`dsh-auto-tick`）**：按会话空闲（`onIdle`）或定间隔触发；支持峰段、工作日、节假日和静默时段；通过 `advanceLayout` 指针调用工作区的计划与守卫工具；向绑定会话投递配置的推进卡；状态与历史只写本地。
- **界面（`dsh-auto-tick-ui`）**：设置区包含状态、动作、表单和历史；另有可拖动浮标用于快速倒数开启/关闭/立即推一次。界面文案通过 DSH locale 服务跟随 DSH 语言（`zh`/`en`）。

## 数据与隐私

- 宿主只读写本机文件：插件配置、`trigger.json`、`history.jsonl`，以及配置的工具指针所涉及的文件。
- 界面只调用同一 DSH 实例的本地 `/plugin-auto-tick/*` 接口。
- 两个包都不会向外发送数据。

## 关闭或移除

- 在设置页或浮标关闭宿主；`trigger.enabled` 是唯一开关。已有状态与配置保留在工作区状态目录，直到手动删除。
- 移除：`dsh plugin remove dsh-auto-tick-ui` 与 `dsh plugin remove dsh-auto-tick`。

## 仓库结构

```text
packages/dsh-auto-tick/      宿主包（发布名 dsh-auto-tick）
packages/dsh-auto-tick-ui/   界面包（发布名 dsh-auto-tick-ui）
assets/icons/                市场卡片用位图图标
RELEASING.md                 发布与更新清单
```

## 发布与许可

每个包有独立版本、变更日志和 GitHub Release 标签（`<包名>-v<版本>`）。发布流程见 [RELEASING.md](RELEASING.md)。MIT 许可，见 [LICENSE](LICENSE)。
