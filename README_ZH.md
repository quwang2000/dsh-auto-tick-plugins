# Auto Tick 插件（DeepSeek Harness）

## 它是干什么的

自动推进插件，就是给 DSH 会话配一个“接着干”的提醒器。到点或会话空闲时，它先看一眼工作区的计划：哪些事做完了、哪些还没做、上一轮有没有漏下的尾巴；有活，就发一条简短提醒给绑定的 DSH 会话，让它接着做。会话正忙、没新活或计划全做完，就不打扰。任务高峰避开重活，失败会隔一会儿再试；设置页和浮标可随时开关、手动推一次。

它和 Windows 自带的“任务计划程序”不一样：任务计划程序只会按时间启动程序或脚本，不知道 DSH 会话在不在跑、计划做到哪；Auto Tick 会按计划和会话状态决定要不要提醒、提醒什么，并把没做完的带到下一轮。它需要工作区里的计划和收槽工具配合，只在本机运行，不往外发数据。

单包 `dsh-auto-tick` 同时包含宿主插件（`index.mjs`）和网页界面（`client.js`：设置页和可拖动浮标）。

<img src="assets/icons/dsh-auto-tick-512.png" width="96" alt="Auto Tick">

## 要求

- DSH `>0.2.0 <0.4.0-0`（已在 0.3.0-rc.4 实测）。
- Node.js `>=20`。
- 完整依赖工作区的计划/收槽工具及其指针（通过预设配置）。
- 新安装后默认关闭，需在浮标或设置页打开 `trigger.enabled`。

## 安装

npm 已发布后：

```bash
dsh plugin add dsh-auto-tick
```

直接从 GitHub Release tarball 安装（不依赖 npm）：

```bash
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.6.0/dsh-auto-tick-0.6.0.tgz
```

`dsh plugin add` 会转发给 profile 内的 pnpm，因此本地 `.tgz` 路径也可用。

从旧的双包结构升级：先移除旧界面包（`dsh plugin remove dsh-auto-tick-ui`），再安装或更新 `dsh-auto-tick`。

## 具体功能

- **宿主**：按会话空闲或定间隔检查计划并发送提醒；支持峰段、工作日、节假日和静默时段；通过 `advanceLayout` 指针调用工作区的计划与守卫工具；状态与历史只写本地。
- **设置页与浮标**：设置区包含状态、动作、表单和历史；另有可拖动浮标用于快速倒数开启/关闭/立即推一次。界面文案通过 DSH locale 服务跟随 DSH 语言（`zh`/`en`）。

## 数据与隐私

- 只读写本机文件：插件配置、`trigger.json`、`history.jsonl`，以及配置的工具指针所涉及的文件。
- 界面只调用同一 DSH 实例的本地 `/plugin-auto-tick/*` 接口。
- 不会向外发送数据。

## 关闭或移除

- 在设置页或浮标关闭插件；`trigger.enabled` 是唯一开关。已有状态与配置保留在工作区状态目录，直到手动删除。
- 移除：`dsh plugin remove dsh-auto-tick`。

## 仓库结构

```text
packages/dsh-auto-tick/      插件包（宿主 + 界面）
assets/icons/                市场卡片用位图图标
RELEASING.md                 发布与更新清单
```

## 发布与许可

单包、单版本、单个 GitHub Release 标签（`dsh-auto-tick-v<版本>`）。发布流程见 [RELEASING.md](RELEASING.md)。MIT 许可，见 [LICENSE](LICENSE)。
