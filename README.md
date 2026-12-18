# PAINT BY LAYER

A browser-only spot-color separation and vector-layer studio.

## Two workflows

### 1. Automatic spot-color separation
- Import one JPG, JPEG, or PNG artwork.
- Choose 2–8 spot colors.
- Run browser-side K-means color clustering.
- Optionally include the brightest color as an ink instead of treating it as paper.
- Adjust ink colors, hide/show inks, and remove small isolated speckles.
- Preview the reconstructed artwork or the black separation preview.
- Export one SVG film-positive per ink, or a combined colored SVG.

### 2. Import transparent PNG layers
- Import multiple transparent PNGs.
- Each PNG becomes one layer and one paint-guide number.
- All layers must share identical pixel dimensions and alignment.
- Optionally add a JPG/JPEG reference image for preview only.
- Export the numbered PNG, color PNG, color guide, and one SVG film-positive per imported layer.

## SVG output
SVGs contain vector path geometry traced from the binary pixel masks, not embedded PNG images. Each file uses the original canvas dimensions and a matching viewBox so layers retain registration when stacked. Film-positive SVG paths are black on a transparent background.

The tracing follows the source pixel boundaries. It can scale without pixelation, but it cannot invent detail missing from the source image. Very large or highly detailed masks can produce large SVG files.

## Run locally
Open `index.html` in a modern browser, or use VS Code Live Server.

## Publish on GitHub Pages
1. Keep `index.html`, `style.css`, and `script.js` in the repository root.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select `main` and `/ (root)`, then Save.

## Privacy and storage
All image processing runs locally in the browser. The project does not use Supabase, a database, or image storage. Images are not uploaded to a processing server.

## Current limitations
- Automatic separation is spot-color posterization, not CMYK halftone process separation.
- Automatic mode uses K-means clustering; photographic images may need experimentation with ink count.
- The current version exports individual SVG files and a combined color SVG. ZIP packaging and advanced print registration controls are future enhancements.
