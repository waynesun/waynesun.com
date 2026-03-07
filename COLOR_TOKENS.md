# Color Token Contract

This project uses a layered token model to keep color usage scalable and predictable without visual drift.

## Layers

1. `--lum-*` / raw primitives:
- Direct color values (hex/rgba) only.
- No component usage.

2. `--color-*` / semantic system tokens:
- Role-based tokens for text, border, surfaces, and effects.
- Components should reference this layer (or section-scoped semantic tokens).

3. Legacy aliases (`--text-*`, `--border-*`, `--brand-*`):
- Compatibility bridge for existing selectors.
- Prefer semantic tokens for new work.

4. Section scope (`--etc-*`):
- Local semantic overrides for `etc-bio` area.
- Keep section intent in this layer; avoid hardcoded values in selectors.

## Rules

- Do not introduce raw color literals in component style rules.
- Add new values in primitives/effects first, then map to semantic tokens.
- Reuse existing semantic/effect tokens before adding new ones.
- Maintain WCAG minimums:
  - Text: `4.5:1` for normal-size content.
  - Non-text boundaries: `3:1`.

## Checks

- `npm run check:color-literals` enforces no raw color literals in key color properties.
- `node scripts/check-wcag-contrast.mjs` reports token-level WCAG checks.
