# Video Optimization Playbook (v2)

Repeatable workflow for web video delivery with codec fallback, ABR streaming artifacts, and quality guardrails.

## Source of truth
- Input folder: `assets/video-src`
- Script: `scripts/optimize-video.mjs`
- Output folder: `assets/video-optimized`
- Run command: `npm run optimize:video`

## What v2 generates
For each source video, the script produces:
1. Poster image:
   - `{base}-poster.jpg`
2. Progressive mobile and desktop files:
   - H.265 MP4: `{base}-{mobile|desktop}-h265.mp4`
   - H.264 MP4: `{base}-{mobile|desktop}-h264.mp4`
   - VP9 WebM: `{base}-{mobile|desktop}-vp9.webm`
3. ABR HLS package:
   - `{base}-hls/master.m3u8`
   - Renditions: `240p`, `480p`, `720p` (fMP4 segments)

## Delivery best practices implemented
- `+faststart` on progressive MP4.
- `yuv420p` browser-compatible pixel format.
- FPS normalization to `30`.
- No upscaling (width caps only).
- Metadata/chapter stripping.
- Explicit bitrate budgets per output profile.
- SSIM quality checks per progressive rendition (default on).

## Default bitrate/quality strategy
- Mobile H.265: lower bitrate/high savings.
- Mobile H.264: compatibility fallback.
- Mobile VP9: efficient fallback for modern browsers.
- Desktop H.265/H.264/VP9 similarly tuned for larger displays.
- HLS ABR ladder:
  - `240p` ~ `400k`
  - `480p` ~ `900k`
  - `720p` ~ `1800k`

## CLI flags
- `--no-audio`: force silent output files.
- `--keep-existing`: do not clean `assets/video-optimized` before generation.
- `--skip-ssim`: skip SSIM checks (faster run).

## Standard operating procedure
1. Export raw masters from Keynote/editor into `assets/video-src`.
2. Run:
   ```bash
   npm run optimize:video
   ```
3. If quality/budget checks fail, tune CRF/rates in `scripts/optimize-video.mjs`.
4. Use progressive sources in `<video>` with codec/media fallbacks.
5. Use HLS artifact where native HLS or player support is available.

## Notes
- HLS is produced for scale readiness; non-Safari browsers usually require a JS HLS player for `.m3u8` playback.
- For hero background loops, no-audio exports are typically preferred.
