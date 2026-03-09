# Portfolio

Personal portfolio site featuring product design work, systems, and shipped projects. As a part of this, I built a custom-build image and video optimizer that takes my asset exports and run them through different compression methods + refactors them in code whenever I push new assets. It also contains a checker to ensure the foreground and background elements are WCAG accessible. 

Much of this site was built englisting the expertise of agents. For example, the menu navigation was built through prompting, refined via existing best practices, self-scoring, identifying gaps, then prompts to the agent to rescore its own work and self-heal to get better to an ideal.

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
