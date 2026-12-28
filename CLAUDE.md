# Notes for working on Prelinify

Prelinify is a plain HTML/JS app with no build step. Keep it that way: plain scripts loaded in order from `index.html` (core, fontlib, tools, panels, cutout, main), no bundler, no framework.

## Owner

The owner is a graphic designer in Nigeria who mostly uses a phone (Android, Chrome) and sometimes a laptop. Design every change phone-first, then check the laptop layout (min-width 900px puts tools on the left and sheets on the right).

## Conventions

- Tool names and shortcuts follow Photoshop, because the owner is learning Photoshop with this app.
- UI style: warm, rounded, orange accent (`--acc`, `--accG`), Outfit font, light and dark themes via `data-ui` on `<html>`. It must not look generic or "AI-made": no sparkles, no neon, no purple gradients.
- Every edit that changes the document goes through `pushHistory()` first. Raster edits use copy-on-write (`editRaster`, `editMaskCanvas`).
- Layer masks live in the layer's own space (`maskMatrix`, `docToMask`) so they move with the layer.
- Groups are layers that share a `group` id and sit next to each other in the stack. `selLayers()` returns the current selection (multi-select, a group, or one layer); actions in `layerAction()` work on that whole set.
- Transient layer fields start with `_` (for example `_matte`, `_origCanvas`); delete new ones in `serializeDoc` so they are not saved.
- Saved data must keep loading: keep IndexedDB keys (`lumen-studio` database, `autosave`, `projIndex`, `proj:<id>`) and the project format (`app: 'prelinify'`, version 2) compatible.

## Releasing

1. Bump `CACHE` in `sw.js` and `APP_VERSION` in `panels.js` together (for example v16). App files are served network-first by the service worker, so installed apps pick up a release on their next online launch.
2. Test in headless Chrome at 390x844 (phone) and 1366x800 (laptop); check for page errors.
3. Commit and push to `main`. GitHub Pages redeploys automatically.

## Known limits

- Inside the Claude artifact viewer, pages cannot contact other websites, so only the built-in (Quick) cutout runs there. The AI (IS-Net via `@imgly/background-removal` from jsDelivr) and Photoroom engines run on the GitHub Pages site.
- The Photoroom API key is stored only in the browser's localStorage and sent only to `sdk.photoroom.com`.
