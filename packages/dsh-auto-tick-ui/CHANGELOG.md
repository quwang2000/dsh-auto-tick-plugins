# Changelog

All notable changes to the Auto Tick UI package are listed here. Versions follow semantic versioning.

## 0.4.0

- First public-release package: complete npm metadata, engine range `>0.2.0 <0.4.0-0`, publish configuration, and bilingual documentation.
- Added a 512 px PNG icon alongside the SVG icon and pointed package metadata at the public release repository.
- Settings page in `settings.section` and overlay pill in `shell.overlay` (no direct DOM injection into the page body).
- All visible text and metadata descriptions follow the DSH language through the DSH locale service (`zh`/`en`).
- Localized server error codes, load-failure messages for cards and sessions, and ARIA state for refresh, toggle, run, save, and pill controls.
- Compare-and-swap config saves based on the form's loaded revision; polling updates do not overwrite edits.
- Theme-token styling with high-contrast pill states and a fixed 12-14 px type scale.

## 0.3.0

- Added settings form, history list, and status card.

## 0.2.0

- Initial toggle and status panel.
