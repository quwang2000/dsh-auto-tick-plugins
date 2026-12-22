# Auto Tick plugin for DeepSeek Harness

## What it is

Auto Tick is a reminder that keeps a DSH session going. On a schedule or when the session is idle, it checks the workspace plan: what is done, what remains, and any leftover items from the previous round. If there is work, it sends a short reminder to the linked DSH session; if the session is busy, nothing is new, or the plan is done, it stays quiet. It avoids heavy work at peak times and retries after a failure. You can toggle it or trigger it manually from the settings page or the floating pill.

It works differently from Windows Task Scheduler: Task Scheduler only starts a program or script on a schedule and does not know whether the DSH session is running or how far the plan has got. Auto Tick reads the workspace plan and slot state, decides whether and what to remind, and carries unfinished work into the next round. It relies on the workspace's plan and slot-closing tools, runs only on this machine, and sends no data off-machine.

The single package `dsh-auto-tick` includes both the host plugin (`index.mjs`) and its web UI (`client.js`: settings page and draggable overlay pill).

<img src="assets/icons/dsh-auto-tick-512.png" width="96" alt="Auto Tick">

## Requirements

- DSH `>0.2.0 <0.4.0-0` (tested on 0.3.0-rc.4).
- Node.js `>=20`.
- A workspace preset and the plan/slot-closing tools it points to for full plan-aware behavior.
- The plugin is off after a fresh install until `trigger.enabled` is switched on from the pill or settings page.

## Install

From npm (once published to the registry):

```bash
dsh plugin add dsh-auto-tick
```

From the GitHub Release tarball (works without npm):

```bash
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.6.0/dsh-auto-tick-0.6.0.tgz
```

`dsh plugin add` forwards to pnpm inside the profile, so a local `.tgz` path also works.

Upgrading from the old split packages: remove the old UI package first (`dsh plugin remove dsh-auto-tick-ui`), then install or update `dsh-auto-tick`.

## What it does

- **Host** — triggers on session idle (`onIdle`) or on an interval; honors peak ranges, workdays, holidays, and quiet hours; calls the workspace's plan and guard tools through `advanceLayout` pointers; delivers the configured advance card to the linked session; keeps local state and history under the state directory.
- **Settings page and overlay pill** — status, actions, form, and history in the settings section, plus a draggable pill for a quick arm/disarm/run action. Visible text follows the DSH language (`zh`/`en`) through the DSH locale service.

## Data and privacy

- Reads/writes only local files: plugin config, `trigger.json`, `history.jsonl`, and the files its configured tool pointers touch.
- The UI calls only local `/plugin-auto-tick/*` endpoints on the same DSH instance.
- Nothing is sent off the machine.

## Disable or remove

- Switch the plugin off in the settings page or pill; `trigger.enabled` is the single switch. Existing state and config stay in the workspace's state directory until removed manually.
- Remove with `dsh plugin remove dsh-auto-tick`.

## Repository layout

```text
packages/dsh-auto-tick/      plugin package (host + UI)
assets/icons/                raster icons for storefront entries
RELEASING.md                 release and update checklist
```

## Releases and license

One package, one version, and one GitHub Release tag (`dsh-auto-tick-v<version>`). See [RELEASING.md](RELEASING.md) for the release process. MIT licensed; see [LICENSE](LICENSE).
