# dsh-auto-tick-ui

UI half of `dsh-auto-tick`: one settings page plus an overlay pill.

- Settings section (`settings.section`, id `auto-tick-ui`, order 60, label Auto Tick / 自动推进): live status, plan/guard/delivery/continue/window/counts lines, actions (toggle, run now, dry run, bootstrap, refresh), one form with one Save button, and recent history.
- Overlay pill (`shell.overlay`, id `auto-tick-ui.pill`, order 90): drag to reposition (position is clamped to the viewport on load and resize); click toggles off -> countdown -> cancel, or on -> off. The settings toggle uses the same arm/disarm countdown. Feedback appears as a short toast; it never posts into the session.
- Text uses the DSH locale service (`ctx.locale.register` with `zh` and `en` dictionaries, `ctx.locale.bind`). There is no separate language selector; `uiLocale` is only echoed by the host status.
- Styling uses DSH theme tokens (`--dsw-alias-*`), so light and dark themes follow the host. The pill uses `button-primary-fill` (off), `button-info-fill` (on/pending) or `state-error-primary` with `label-primary-foreground` text and `--dsw-elevation-panel`; toasts use `toast-bg`/`toast-label`. Text uses a fixed 12-14 px scale instead of inheriting the host's larger body size.
- No DOM is appended to `document.body`; the pill lives in the `shell.overlay` slot. Polling is local: settings reload status every 5 s; the pill polls every 3 s (0.9 s while a countdown is pending).

## Requirements

- DSH `>0.2.0 <0.4.0` and Node.js `>=20` (see `engines`).
- The host package `dsh-auto-tick` must be installed and enabled.

## Install

```bash
dsh plugin add dsh-auto-tick
dsh plugin add dsh-auto-tick-ui
```

Both can also be installed from the DSH Plugin Manager / plugin market. They talk over `/plugin-auto-tick/*` on the same DSH profile.

## Repository and releases

- Source and release files live at <https://github.com/quwang2000/dsh-auto-tick-plugins> under `packages/dsh-auto-tick-ui`.
- Release tarballs are attached to GitHub Releases under tags `dsh-auto-tick-ui-v<version>`; if npm installation is unavailable, install one with `dsh plugin add <tarball-url>`.

## Language

All visible UI text follows the DSH language through the DSH locale service; `zh` and `en` dictionaries are bundled. Metadata descriptions are localized in `locale/zh.json` and `locale/en.json`. Documentation is available in English (`README.md`) and Chinese (`README_ZH.md`).

## Form fields

- `trigger.mode` (`onIdle` / `interval`), `intervalMinutes`, `idleDelaySeconds`, `timeoutMinutes` (`0..1440`), `trigger.card`
- `advanceLevel`, `continueNext`, `continueMaxPerHour`, `continueGapSeconds`
- `askUserHours`, `lightHours`, `quietHours` (`HH:MM-HH:MM`; comma-separated ranges accepted), `peak.ranges`, `peak.workdays` (1-7, 1=Monday)
- `session.mode` (`attach` / `new`) and `trigger.sessionId` (live root sessions in this workspace)

Save sends `{ expected, patch }` where `expected` is the revision captured when the form was loaded (not a later poll result); the host does compare-and-swap and may return `conflict`, in which case the form reloads the latest status. The patch contains the form fields the UI edits (`trigger`, `peak`, `quietHours`, `askUserHours`, `lightHours`, `advanceLevel`, `intervalMinutes`, `timeoutMinutes`, and `session` when needed); enable state and runtime state are never submitted.

## Effective vs display fields

- Drive delivery: `trigger.*`, `intervalMinutes`, `peak.*`, `quietHours`, `session.mode`, `managedBy`, `workspace`, `advanceLayout`.
- Persisted/echoed but not used by the delivery decision: `timeoutMinutes`, `retention.days`, `advanceLevel`, `askUserHours`, `lightHours`, `trigger.deliver`, `uiLocale`.

## License

MIT (see `LICENSE`).
