# Releasing Auto Tick

Auto Tick ships as one package, `packages/dsh-auto-tick`, with one version, one changelog, and one GitHub Release tag. Both the host (`index.mjs`) and the web UI (`client.js`) ship in the same tarball.

## Conventions

- Tag: `dsh-auto-tick-vX.Y.Z` (for example `dsh-auto-tick-v0.6.1`).
- Release asset: `dsh-auto-tick-X.Y.Z.tgz`, built with `npm pack` from `packages/dsh-auto-tick`.
- The tarball is the installable artifact; the tag and asset are immutable once published. Bump the version for any change.
- Keep `engines.dsh` in sync with the compatibility range tested by the maintainer (`>0.2.0 <0.4.0-0` currently).
- `icon.png` (512 px) and `icon.svg` ship inside the package; `assets/icons/dsh-auto-tick-180.png` is the storefront tile.
- Old `dsh-auto-tick-ui` Release/tag entries and assets are obsolete; do not publish or link them again.

## Checklist

1. Update `version` and `CHANGELOG.md` in `packages/dsh-auto-tick`.
2. Verify the package:

   ```bash
   cd packages/dsh-auto-tick
   node --check index.mjs
   node --check client.js
   npm pack --dry-run
   test -f presets/generic.json && test -f locale/zh.json && test -f locale/en.json
   ```

3. Build the tarball and record its SHA-256:

   ```bash
   npm pack
   sha256sum dsh-auto-tick-X.Y.Z.tgz
   # -> dsh-auto-tick-X.Y.Z.tgz
   ```

4. Commit, tag, and publish the GitHub Release with the tarball attached:

   ```bash
   git tag dsh-auto-tick-vX.Y.Z
   git push origin main --tags
   gh release create dsh-auto-tick-vX.Y.Z dsh-auto-tick-X.Y.Z.tgz \
     --title "dsh-auto-tick vX.Y.Z" --notes-file <notes>
   ```

5. Verify the public asset URL and icon URL answer with HTTP 200:

   ```bash
   curl -I https://github.com/quwang2000/dsh-auto-tick-plugins/releases/download/dsh-auto-tick-vX.Y.Z/dsh-auto-tick-X.Y.Z.tgz
   curl -I https://raw.githubusercontent.com/quwang2000/dsh-auto-tick-plugins/main/assets/icons/dsh-auto-tick-180.png
   ```

6. If forwarding to the awesome-dsh-plugin catalog, update the entry's `tarball` URL to the new tag/asset and submit a pull request. The catalog requires the repository to be at least one day old; submit after that.
7. Optionally publish to npm when logged in to the public registry:

   ```bash
   cd packages/dsh-auto-tick
   npm publish --access public --registry https://registry.npmjs.org/
   ```

   The `publishConfig` field already requests public access on `registry.npmjs.org`; a new package name may take up to 24 hours before `dsh plugin add` can install it from npm.

## Updating from the development workspace

The development workspace generates this repository tree from the source package and templates with `node tools/build-plugin-market.mjs` (output: `.tmp/plugin-market/repo`), and writes `.tmp/plugin-market/release-manifest.json` with the tarball hash, tag, URLs, and file list. Copy the generated `packages/`, `assets/icons/`, and root files over this repository, then follow the checklist. When upgrading an existing profile from the split packages, remove `dsh-auto-tick-ui` first.
