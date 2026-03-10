# Image Optimization Playbook

This is the standard repeatable workflow for project thumbnails.

## Source of truth
- Input folder: `assets/src/thumbnails`
- Input filename pattern: `Thumbnail=NN.png` (preferred) or `NN.png` (exactly two digits, e.g. `01.png` to `08.png`)
- Script: `scripts/optimize-thumbnails.mjs`
- Output folder: `assets/optimized`

## What the optimizer does
1. Reads all `Thumbnail=NN.png` (or `NN.png`) files from `assets/src/thumbnails`.
2. Deletes prior generated image outputs in `assets/optimized` for these formats: `.avif`, `.webp`, `.jpg`, `.jpeg`.
3. For each input image, resizes to two widths: `760` and `1520`.
   - Uses `withoutEnlargement: true` to prevent upscaling if source images are undersized.
4. Writes three formats per width:
   - AVIF: `quality: 50`, `effort: 6`
   - WebP: `quality: 72`, `effort: 5`
   - JPEG: `quality: 72`, `mozjpeg: true`, `chromaSubsampling: 4:2:0`
5. Uses naming: `{base}-{width}.{ext}` (example: `01-760.avif`, `01-1520.jpg`).
6. Verifies expected output count per format (`input_count * 2 widths`) and fails fast if counts do not match.
7. Enforces total output byte budgets and fails fast on regressions:
   - AVIF total max: `0.78 MB` (`800 KiB`)
   - WebP total max: `1.07 MB` (`1100 KiB`)
   - JPEG total max: `1.46 MB` (`1500 KiB`)
8. Prints total source size, output totals by format, and savings percentages.

## Standard operating procedure (repeat this every export cycle)
1. Export new project thumbnails from Figma at 3x into `assets/src/thumbnails` as `Thumbnail=NN.png`.
2. Run:
   ```bash
   npm run optimize:images
   ```
3. If the script fails, fix source inputs or quality settings before shipping.
4. Ensure `index.html` references the expected files in each `<picture>` block.

## Baseline metrics (captured March 7, 2026)
- Source PNG total: `11.93 MB` (`8` files)
- AVIF total: `0.40 MB` (`16` files), savings: `96.7%`
- WebP total: `0.60 MB` (`16` files), savings: `94.9%`
- JPEG total: `0.82 MB` (`16` files), savings: `93.2%`

## Notes
- This process currently targets project thumbnails only (`assets/src/thumbnails/Thumbnail=NN.png`).
- If you add more cards later, keep the same two-digit naming convention (`09.png`, `10.png`, etc.).
