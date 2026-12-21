# Auto Tick plugins for DeepSeek Harness

Auto Tick adds an on-idle or interval advance loop to a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) session. The host plugin reads plan and slot state from workspace tools and delivers a compact advance card to a linked session; the UI plugin adds a settings section and a draggable overlay pill.

| Package | Version | Role |
| --- | --- | --- |
| [`dsh-auto-tick`](packages/dsh-auto-tick) | 0.5.0 | Host plugin: trigger, gates, plan/guard adapters, delivery, local history |
| [`dsh-auto-tick-ui`](packages/dsh-auto-tick-ui) | 0.4.0 | UI plugin: settings section and `shell.overlay` pill |

<img src="assets/icons/dsh-auto-tick-512.png" width="96" alt="Auto Tick"> <img src="assets/icons/dsh-auto-tick-ui-512.png" width="96" alt="Auto Tick UI">

## Requirements

- DSH `>0.2.0 <0.4.0-0` (tested on 0.3.0-rc.4).
- Node.js `>=20`.
- Install the host and UI in the same DSH profile; the UI calls the host's `/plugin-auto-tick/*` routes.
- The host is off after a fresh install until `trigger.enabled` is switched on from the pill or settings page.

## Install

From npm (once published to the registry):

```bash
dsh plugin add dsh-auto-tick
dsh plugin add dsh-auto-tick-ui
```

From GitHub Release tarballs (works without npm):

```bash
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.5.0/dsh-auto-tick-0.5.0.tgz
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-ui-v0.4.0/dsh-auto-tick-ui-0.4.0.tgz
```

`dsh plugin add` forwards to pnpm inside the profile, so a local `.tgz` path also works.

## What it does

- **Host (`dsh-auto-tick`)** — trigger on session idle (`onIdle`) or on an interval; honour peak ranges, workdays, holidays, and quiet hours; call the workspace's plan and guard tools through `advanceLayout` pointers; deliver the configured advance card to the linked session; keep local state and history under the state directory.
- **UI (`dsh-auto-tick-ui`)** — a settings section with status, actions, form, and history, plus a draggable overlay pill for a quick arm/disarm/run action. Visible text follows the DSH language (`zh`/`en`) through the DSH locale service.

## Data and privacy

- The host reads/writes only local files: plugin config, `trigger.json`, `history.jsonl`, and the files its configured tool pointers touch.
- The UI calls only local `/plugin-auto-tick/*` endpoints on the same DSH instance.
- Neither package sends data off the machine.

## Disable or remove

- Switch the host off in the settings page or pill; `trigger.enabled` is the single switch. Existing state and config stay in the workspace's state directory until removed manually.
- Remove with `dsh plugin remove dsh-auto-tick-ui` and `dsh plugin remove dsh-auto-tick`.

## Repository layout

```text
packages/dsh-auto-tick/      host package (published as dsh-auto-tick)
packages/dsh-auto-tick-ui/   UI package (published as dsh-auto-tick-ui)
assets/icons/                raster icons for storefront entries
RELEASING.md                 release and update checklist
```

## Releases and license

Each package has its own version, changelog, and GitHub Release tag (`<package>-v<version>`). See [RELEASING.md](RELEASING.md) for the release process. MIT licensed; see [LICENSE](LICENSE).
