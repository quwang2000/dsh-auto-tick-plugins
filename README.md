# Auto Tick plugin for DeepSeek Harness

## What it is

Auto Tick is an engineering auto-advance engine for DeepSeek Harness. It uses the workspace plan—with peak-aware scheduling built in—as its roadmap (heavy work in off-peak hours, only light work in peak windows) and workspace rules, hard constraints, and guard checks as gates to drive the session through the full loop: create plan → advance execution → guard verification → close out and carry over. It does not do the work itself; plan progress, guard verdicts, and session busy/idle state decide whether to generate a plan, push execution, resume the current slot, continue to the next slot, or stop: never skip before close-out, stop on a guard error, retry delivery after cooldown, and carry leftovers into the next round. It pauses in quiet hours, rate-limits continuous advance, writes config transactionally with plan-snapshot linkage and rollback on failure; a settings page, overlay pill, manual advance, and advance history keep automation ready to take over and traceable. It needs workspace plan, guard, and slot-closing tools; runs locally only and sends no data off-machine.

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
dsh plugin add https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-v0.6.1/dsh-auto-tick-0.6.1.tgz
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
