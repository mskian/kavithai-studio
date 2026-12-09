# தமிழ் கவிதை — Tamil Kavithai

A browser-only Tamil kavithai image studio derived from MooSay's TypeScript edition. Includes a Cowsay-inspired speech box; no ASCII conversion or WebAssembly.

## Setup

Use Node.js 24 and pnpm 11, matching the inherited project configuration.

```sh
pnpm install
pnpm dev
pnpm check
pnpm build
pnpm preview
```

Deploy `dist/` to a static host or enable GitHub Pages with GitHub Actions in your new repository. The inherited workflow deploys main. Verify dependency and action availability before deployment.

## Usage

1. Enter 1–600 words of Tamil kavithai. Word counting uses Unicode word segmentation, not characters. Newlines and blank lines are retained. Input is additionally limited to 24,000 UTF-16 code units for safety.
2. Select one of 46 color schemes and five image formats.
3. Choose a Tamil font and weight. Font size is a maximum; the kavithai is automatically wrapped and reduced to fit. Enlarge the box if the text cannot fit at 8 px. Long poems are best suited to large boxes and portrait/story layouts.
4. Resize the kavithai box with width and height sliders. Choose border, theme-tinted soft fill, Cowsay or text only. Drag the box or illustration; Alt-drag selects an overlapping illustration. Arrow keys move the selected layer.
5. Optionally choose a built-in illustration or upload PNG, JPEG or WebP (5 MiB, 4096 px per side, 8 megapixels maximum). Images are validated and downscaled to 768 px; animated formats are rejected. Choose Original to retain colors. Custom images stay in the current tab.
6. Copy the kavithai or export a full-resolution PNG. Export requires a valid word count, a fitting layout and successful loading of the selected font.

## Fonts

Noto Sans Tamil and Noto Serif Tamil are bundled locally in regular, semibold and bold weights with their license notice. Catamaran, Anek Tamil, Hind Madurai, Mukta Malar, Baloo Thambi 2 and Meera Inimai load from Google Fonts. Meera Inimai has only a regular face; other weights may be synthesized by the browser. The site uses Catamaran with local Noto Sans Tamil fallback. Preview and export explicitly await font loading. If a remote font fails, the preview uses Catamaran or local Noto Sans Tamil, reports the substitution and disables export until the selected font loads or the user selects an available font. Retry selected font or choose a bundled font when offline. Remote fonts cannot be guaranteed to load without network access.

## Styling

Choose from 46 themes, including Paper, Notebook, Ivory, Kraft and Newsprint. Soft fill blends the foreground into the background. Cowsay draws a visible speech tail even without an illustration. Select a built-in cow or another illustration to use this style. Maximum font size is 12–160 px; padding is 0–120 px and constrained only to leave a minimum text area. Font loading requests include the actual kavithai characters; export requires the selected family to load. Remote fonts still require connectivity.

Font sizing: Auto fit reduces the selected size only when needed. Exact size uses the selected pixel size directly; overflow is previewed clipped and blocks PNG export. Increase box dimensions or reduce padding to fit.

## Privacy and license

No application backend or analytics. Text and settings are saved locally under a separate namespace and synchronized across tabs. Custom images are not persisted. Google Fonts receives ordinary font requests, not poem text. MIT applies to original code; bundled Noto fonts have their own license notice in `public/fonts`. Illustration from flaticon.com; verify individual asset attribution and redistribution rights. Software provided as is.

