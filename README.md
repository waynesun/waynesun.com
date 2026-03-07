# Portfolio

Personal portfolio site featuring product design work, systems, and shipped projects.

## Local development

Open `index.html` in a browser, or use a local server:

```bash
npx serve .
```

## Build scripts

```bash
# Optimize project thumbnail images (requires Node.js)
node scripts/optimize-thumbnails.mjs

# Optimize source videos for mobile/desktop web delivery
npm run optimize:video

# Optimize source videos quickly (skip SSIM checks)
npm run optimize:video:fast

# Audit CSS/HTML for color literals
./scripts/check-color-literals.sh

# Check WCAG contrast ratios
node scripts/check-wcag-contrast.mjs
```

Optimization workflow references:
- `IMAGE_OPTIMIZATION_PLAYBOOK.md`
- `VIDEO_OPTIMIZATION_PLAYBOOK.md`

## Deployment

Deployed via [Vercel](https://vercel.com). Pushes to `main` trigger automatic deploys.
