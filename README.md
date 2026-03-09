# Portfolio

Personal portfolio site featuring product design work, systems, and shipped projects. As a part of this, I built a custom-build image and video optimizer that takes my asset exports and run them through different compression methods + refactors them in code whenever I push new assets. It also contains a checker to ensure the foreground and background elements are WCAG accessible. 

Much of the site was developed with agent support and iterative self-scoring. For example, the menu navigation was generated through prompting, evaluated against best practices, scored for quality gaps, then iteratively re-prompted to rescore and self-correct until it met the target outcome. I tested it on a few things I already understood like design systems, semantic colors, and media compression. When it seemed to be doing a good job, I scaled it out to other concepts like the dropdown menu / pager interactions and ultimately, the entire website. 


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
