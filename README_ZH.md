# Auto Tick 插件（DeepSeek Harness）

## 它是干什么的

Auto Tick 是面向 DeepSeek Harness 的工程自动推进器：以自带错峰排期的工作区计划为路线图——重活留闲时、峰段只做轻量；以规则、铁律与守卫验收为闸门，驱动会话走完「制定计划 → 执行推进 → 守卫验收 → 收尾结转」全流程。它不代做任务，而由计划进度、守卫结论与会话忙闲决定此刻催生计划、推进执行、本槽续做、连续推进下一槽，还是停下：未收尾不跳槽，守卫异常即停推，投递失败冷却重试，上一轮结转自动带入下一轮。静默时段停推、连续推进限速，配置事务写入并支持计划快照联动与失败回滚；设置页、浮标、手动推进与推进历史让自动化随时接管、可追溯。需配合工作区计划、守卫与收槽工具，只在本机运行，不外发数据。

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
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.6.1/dsh-auto-tick-0.6.1.tgz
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
