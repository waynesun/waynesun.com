# My Pet Project Personal Portfolio

This is a personal portfolio site featuring product design work, systems, and shipped projects. I initially kickstarted this project to apply my learning to something predictable and low-stakes, and then it became way more fun than I had imagined. 

<img width="1436" height="1196" alt="image" src="https://github.com/user-attachments/assets/12619998-f7e4-410e-b674-7e55b74cacc4" />

---
**Speed and heavy media typically aren't a good mix, even moreso on mobile.** To fix this, I built image and video optimizer scripts that take exported assets, run them through multiple compression methods, and refactor code references automatically when prompted.

- For images, the pipeline currently targets project thumbnails and outputs AVIF/WebP/JPEG at responsive widths. 
- For video, it generates multiple progressive encodes and HLS renditions with bitrate/quality guardrails. 

Together, these scripts helped shrink this site’s payload from about 13MB to roughly 0.5MB–1.5MB, depending on format support and viewport.

---
**Much of the site was developed with agent support and iterative self-scoring.** For example, the menu navigation was generated through Figma MCP pulls and refinement prompting, evaluated against best practices, scored for quality gaps, then iteratively re-prompted to rescore and self-correct until it met the target outcome. I'm not an expert at a lot of things, but I can learn and apply myself with what I know. That helps!

I tested it on a few things I already understood like interaction behaviors, semantic colors, comfort around front-end, Figma depth, and media compression. When it seemed to be doing a good job, I scaled it out to other concepts like the dropdown menu / pager interactions and ultimately, the entire website. Honestly my process isn't perfect (you probably know better and i'd love to learn how to improve), but i've been having tons of fun learning. I've posting it all bare here in the spirit of transparency. I encourage you to poke around and snoop! 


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

# Run end-to-end carousel interaction tests
npm run test:e2e

# Run all checks
npm run check:all
```

Optimization workflow references:
- `IMAGE_OPTIMIZATION_PLAYBOOK.md`
- `VIDEO_OPTIMIZATION_PLAYBOOK.md`

## Deployment

Deployed via [Vercel](https://vercel.com). Pushes to `main` trigger automatic deploys.
