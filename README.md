# Prelinify

A layer-based design editor for flyers and social graphics. It runs in the browser on phones and laptops, and installs to the home screen as an app.

## Features

- Layers: pixel, text and shape layers, 16 blend modes, opacity, masks that move with their layer, clipping masks, layer styles (shadow, stroke, glow)
- Tools: move/transform, marquee, lasso, magic wand, crop (photo or whole design), brush, eraser, clone stamp, dodge/burn/sponge, paint bucket, gradient, text, shapes, eyedropper
- Background removal: built-in engine with Smart keep/remove brushes and edge color cleanup, plus optional AI (IS-Net) and Photoroom engines
- Adjustments and filters: levels, curves, hue/saturation, color balance, gradient map, blur, sharpen, grain, glow and more
- 239 fonts with a searchable browser (26 bundled, the rest from Google Fonts)
- My projects (saved on the device), project files (.prelinify), PNG/JPG/WebP export
- Light and dark mode

## Use it

Open the GitHub Pages address in Chrome on your phone, then tap the menu and choose **Install app** or **Add to Home screen**.

## How updates work

Every push to `main` redeploys the site automatically. The installed app picks up the new version the next time it's opened with internet (the service worker cache name in `sw.js` is bumped on each release).

## Files

| File | What it does |
|---|---|
| `index.html` | Layout, styles, theme |
| `core.js` | Document model, layers, compositing, undo/redo, viewport, saving |
| `tools.js` | Pointer input and every canvas tool |
| `panels.js` | Menus, sheets, layers panel, text editor, color picker, adjustments, export, home screen |
| `cutout.js` | Background removal engines and the cutout panel |
| `fontlib.js` | Font library and font browser |
| `main.js` | Start-up |
| `sw.js`, `manifest.webmanifest` | Installable app and offline cache |

Bundled fonts are under the SIL Open Font License (see `fonts/*-OFL.txt`).
