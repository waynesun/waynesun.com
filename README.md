# Portfolio

Personal portfolio site featuring product design work, systems, and shipped projects.

## Local development

Open `index.html` in a browser, or use a local server:

```bash
npx serve .
```

## Build scripts

```bash
# Install dependencies
npm install

# Optimize project thumbnail images
npm run optimize:images

# Optimize source videos for mobile/desktop web delivery (requires ffmpeg)
npm run optimize:video

# Optimize source videos quickly (skip SSIM checks)
npm run optimize:video:fast

# Audit CSS/HTML for color literals
npm run check:color-literals

# Check WCAG contrast ratios
npm run check:wcag

# Run all checks
npm run check:all
```

Optimization workflow references:
- `IMAGE_OPTIMIZATION_PLAYBOOK.md`
- `VIDEO_OPTIMIZATION_PLAYBOOK.md`

## Deployment

Deployed via [Vercel](https://vercel.com). Pushes to `main` trigger automatic deploys.
