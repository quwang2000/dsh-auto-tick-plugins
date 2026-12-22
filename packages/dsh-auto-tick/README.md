# dsh-auto-tick

The Auto Tick plugin for DeepSeek Harness (DSH). The host entry runs `index.mjs`; the same package also bundles the web client `client.js`, which provides the settings page and overlay pill.

## What it is

Auto Tick is a "keep going" reminder for a DSH session. At a scheduled time, or once the session is idle, it looks at the workspace plan: what is done, what is still open, and what was left over from the last round. If there is work, it sends a short reminder to the linked DSH session so the session continues. It stays quiet while the session is busy, when there is nothing new, or when the plan is finished. It avoids heavy work during peak hours and retries after a failed delivery. Switch it on or off, or trigger it manually, from the settings page or the overlay pill.

**How it differs from Windows Task Scheduler**: Task Scheduler starts a program or script at a set time but does not know whether a DSH session is busy, where the plan stands, or which items are finished. Auto Tick reads the workspace plan and close-out state, decides whether and what to remind, and carries unfinished items into the next round. It relies on the workspace plan/guard tools, runs locally, and sends no data out.

## Scope

- The plugin ships mechanism only: trigger, delivery, gates, receipts, history.
- Workspace specifics live in that workspace: `advanceLayout`, its preset, its card and discipline file.
- `presets/generic.json` is the minimal default; everything lands under `<workspace>/.auto-tick/`.
- Requires DSH `>0.2.0 <0.4.0` and Node.js `>=20` (see `engines`).

## Install and enable

-- One package provides both the host and the UI; install it once:

  ```bash
  dsh plugin add dsh-auto-tick
  ```

  It can also be installed from the DSH Plugin Manager / plugin market.
  Upgrading from the old two-package layout: remove the old UI package `dsh-auto-tick-ui` first, then update `dsh-auto-tick`.
- `trigger.enabled` in the config is the single switch; nothing starts automatically on a fresh install.
- Toggle from the pill or settings page (`POST /plugin-auto-tick/enable`). Arm/disarm is a short countdown (`armDelaySeconds`).
- Config lookup: explicit `configFile`, else `preset.configFile`, else the existing `configProbeRel` file, else `<workspace>/.auto-tick/config.json`; the preset named by `preset` (default `generic`) supplies defaults.

## Repository and releases

- Source and release files live at <https://github.com/quwang2000/dsh-auto-tick-plugins> under `packages/dsh-auto-tick`.
- Release tarballs are attached to GitHub Releases under tags `dsh-auto-tick-v<version>`; if npm installation is unavailable, install one with `dsh plugin add <tarball-url>`.

## Language

- UI text follows the DSH language through the DSH locale service (`zh` and `en` are bundled); plugin metadata ships descriptions in both Chinese and English.
- Documentation is available in English (`README.md`) and Chinese (`README_ZH.md`).

## Config keys

- `managedBy`: `schedule` runs the internal loop, `manual` only observes.
- `workspace`: absolute path of the target workspace.
- `session.mode`: `new` picks the newest root session, `attach` pins `trigger.sessionId`.
- `trigger`: `enabled`, `mode` (`onIdle` or `interval`), `card`, `sessionId`, `requireSession`, `idleDelaySeconds`, `armDelaySeconds`, `retryMinutes`, `continueNext`, `continueMaxPerHour`, `continueGapSeconds`. `deliver` is display/compat only and currently always means `session`.
- `peak`: `ranges` (`HH:MM-HH:MM`), `workdays` (1=Monday..7=Sunday, matching the UI and the workspace clock tool), `holidays` (array of `YYYY-MM-DD` dates treated as non-workdays).
- `quietHours`: optional `[start, end]` pair (for example `["06:00","07:00"]`) or a legacy single-range list such as `["00:00-24:00"]`; both forms are normalized for matching and shown as `HH:MM-HH:MM` in the UI. During quiet hours neither tick nor continue/resume is delivered (force bypasses quiet).
- `intervalMinutes` applies when `trigger.mode` is `interval`; `retention.records` caps `history.jsonl`.
- `timeoutMinutes` is persisted (`0..1440`, set in the settings page); together with `retention.days`, `advanceLevel`, `askUserHours`, `lightHours`, and `uiLocale` it is echoed by status and is not used by the delivery decision.
- `advanceLayout`: every path the plugin reads or invokes is a pointer in config (see below).

## Decision flow (one cycle)

1. Resolve target session (`mode` + `trigger.sessionId`).
2. Non-force early exits before spawning any plan/guard tool: `trigger.enabled` false, `managedBy` not `schedule`, retry cooldown, or `quietHours` matches now (`quiet`).
3. No resolved session means `no-session`; ask the host whether the session is running; non-force busy stops as `session-busy` before plan/guard tools are spawned.
4. Plan state (`nextToolRel` tool if configured, else builtin): `plan`, `exec`, `done`, `wait`, `out-of-window`.
5. Guard state (`guardRel` tool if configured, else builtin). Missing configured guard = fail-closed (`guard-failed`). `force` bypasses enable/observe/cooldown, quiet, session-busy/plan/idle waits, but still stops on `guard-failed` or `no-session`.
6. Guard says done (`rc=3`) and `plan.action !== 'plan'`: continue / resume branch (a missing plan routes to the normal tick branch so it can be generated).
   - continue off: `continue-off`
   - no substantive progress and slot not closed: `no-progress`
   - hourly cap hit, gap too short, or turn not finished: skip
   - else deliver `resume` (slot not closed) or `continue` (slot closed).
7. Otherwise normal tick: skip if plan done, plan waiting, out of window, already delivered this hour, idle delay not reached, or interval not due.
8. Deliver the prompt through the session controller; failure schedules a retry (`retryMinutes`).

## Routes

All under `/plugin-auto-tick/`:

- `GET status`, `GET history?limit=&before=`, `GET sessions?workspace=`, `GET cards`
- `POST config` (body `{ expected, patch }`), `POST enable` (body `{ enabled }`)
- `POST arm`, `POST disarm`
- `POST tick` (body `{ force }`), `POST dry-run`, `POST bootstrap`

## advanceLayout pointers

Each key is empty (builtin fallback) or a path relative to the workspace:

- `planDir`, `planNameTemplate`, `planSegments`
- `runsDir`, `disciplineRel`
- `guardRel`, `closeRel`, `cardDir`
- `configProbeRel`, `snapshotToolRel`, `clockToolRel`, `nextToolRel`

`nextToolRel` is called as `--json --dir <planDir>`; expected fields `action`, `planRel`. `clockToolRel` is called as `--json`; expected `date`, `planDate`, `inWindow`, `segment`. When `nextToolRel` is empty the builtin plan fallback scans every `- [ ]` / `- [x]` line in the plan file (the external `plan-next` tool only counts items under `### .*动态增补` sections); when `guardRel` is empty the builtin guard only checks the latest `*-<slot>-slot.done.json` `remaining` array and has no plan fingerprint check. Configure both tools for production workspaces.

## Notes

- Config writes (settings save and enable/disable switch) are atomic: pending file, plan snapshot sync, rename; a failed snapshot rolls back the plan and leaves the config unchanged.
- Known config fields are validated server-side (`invalid-config`); invalid numeric ranges, trigger modes, weekdays, time ranges, or session modes are rejected.
- Plan snapshot sync resolves the target plan with the same `planState` path used for execution (tools included) and evaluates pending config in memory, so changing `advanceLayout` or `workspace` still snapshots the right plan.
- `advance.running` mirrors the last host running check (`runtime.lastRunning === true`).
- A missing card file produces a short fallback instruction instead of pointing at the missing card.
- `counts` exposes `deliveries` and `errors` only; skipped cycles update `lastSkip` and only rewrite state when the skip code/reason changes.
- Runtime state lives in `<stateDir>/trigger.json` and `history.jsonl`.
- Data access: reads the workspace config, plan files, run records, and DSH session list; writes local state, history, and config. It sends nothing off-machine. Disabling stops automatic delivery; running sessions are unaffected.
