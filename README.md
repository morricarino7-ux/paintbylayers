# PAINT BY LAYER

A browser-only tool for turning your own transparent PNG layers into a numbered paint guide.

## Files
- `index.html` — interface
- `style.css` — styling
- `script.js` — PNG loading, optional JPG/JPEG reference background, layer preview, numbering, and exports

## Run locally
Open `index.html` in a modern browser, or use VS Code Live Server.

## Publish on GitHub Pages
1. Upload all three files to the root of `morricarino7-ux/paintbylayers`.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select `main` and `/ (root)`, then Save.

## Important layer requirements
- Upload transparent PNGs as the numbered paint layers.
- Optionally add one JPG/JPEG reference image. It appears behind the layers in Color and Layers previews and is never numbered.
- Every PNG must have the same pixel dimensions.
- Every PNG must use the same canvas alignment/position.
- One uploaded PNG becomes one number, even if it contains disconnected visible islands.

All image processing happens in the browser. No Supabase, database, or image storage is used.

## Current MVP notes
The optional JPG/JPEG reference is scaled to the PNG canvas dimensions for preview. The numbered template remains a clean white page and does not include the reference image.
The numbered template outlines each layer's alpha silhouette and places one number in the largest connected visible region of each layer. If the artwork has overlapping PNG layers, the outlines can overlap. This first version is intended as a working base to test with your actual layer files.
