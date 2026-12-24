# Changelog

All notable changes to the Auto Tick host plugin are listed here. Versions follow semantic versioning; the package version is also checked against the DSH engine range on install.

## 0.6.2

- Fixed status-polling timeouts and DSH input lag when auto-advance is enabled: replaced synchronous `spawnSync` child-process calls with asynchronous `execFile`, made status/config/enable/snapshot paths async, ran plan and guard queries concurrently in status/cycle decisions, and added a 2-second single-flight cache for plan/guard results.
- Compatibility: existing configuration, plans, and slot markers are unchanged.

## 0.6.1

- Rewrote the plugin description around the engineering auto-advance engine, making the plan's built-in peak-aware scheduling (heavy work off-peak, light work in peak windows) a headline capability.
- Clarified the four-stage loop (create plan → advance execution → guard verification → close out and carry over), guard gates, continue/stop rules, transactional config with plan-snapshot rollback, and local-only operation.
- Metadata and documentation update only; runtime behavior is unchanged.

## 0.6.0

- Merged the settings page and overlay pill into this package as `client.js`; install and update one package instead of separate host and UI packages.
- Kept one icon (the host icon) for the package, repository assets, and listing metadata.
- Rewrote the plugin description in plain language (what it does, how it differs from Windows Task Scheduler, and its local-only data behavior).
- Upgrading from the split packages requires removing the old UI package first.

## 0.5.0

- First public-release package: complete npm metadata, engine range `>0.2.0 <0.4.0-0`, publish configuration, and bilingual documentation.
- Added a 512 px PNG icon alongside the SVG icon and pointed package metadata at the public release repository.
- Trigger delivery for linked sessions on idle or interval, with lead-time countdown, retry cooldown, quiet hours, retry caps, and continue-next-slot support.
- Plan state and slot-guard adapters driven by `advanceLayout` pointers, with builtin fallbacks when pointers are empty.
- Carryover items from the previous slot are surfaced in prompts; a plan is not treated as done while carryover remains.
- Slot completion markers bind to the current plan fingerprint, so a completed slot stays completed across hour boundaries and becomes stale when the plan changes.
- Transactional config writes: failed plan snapshots leave config and plan untouched; server-side validation rejects invalid values.
- Early exits for disabled/quiet/running sessions happen before spawning plan or guard tools.
- Local-only state, history, and config; no outbound data transfer.

## 0.4.0

- Simplified single-file host runtime; removed legacy multi-target, ticket, external-task, and cron layers.
- Added configurable plan and guard tool adapters and start-up scaffolding.

## 0.3.0

- Added auto-advance card delivery and status/history HTTP endpoints.

## 0.2.0

- Initial session-idle delivery prototype.