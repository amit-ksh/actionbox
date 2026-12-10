# Actionbox: design

| What | Where |
|---|---|
| Design system (tokens, brand book, components, logo, pixel icons) | https://claude.ai/artifact/U7W5H1R85qvYLQV5W5VJy7 · source: `design-system/project/` |
| Landing page and dashboard (interactive canvas, v2) | https://claude.ai/artifact/GEqS5Mq18SkCKH4bRjG1HF · source: `canvas/project/` |
| Brand SVGs (mark, wordmark) | `assets/` |
| App logos (24, from the Composio logo API `https://logos.composio.dev/api/{toolkit}`) | `assets/app-logos/` |

The design → code spec (tokens for Tailwind, components, page breakdown, motion) is in `../docs/07-design-spec.md`.

## Inspirations
- **Brand assets:** the Dribbble cube-and-device illustration. It gives the palette (paper #ebe9e9, violet #a56cfe, lime #d0f500, ink #0a0a0a), the bold black outlines, the hard 3D "cube side" shadows, and the pixel-art icons.
- **Layout and motion:** the Swiss pixel-grid landing video ("Grow Beyond the Algorithm"). It gives the grotesk display type, the bullet nav, the `[ BRACKET ]` CTA in red, and the pixel skyline that builds in from grey noise before the headline types in.

## Key rules (full detail in the design system README)
- Paper ground. White surfaces always carry a 2px ink outline. Depth comes from hard offset shadows only (`4px 4px 0 ink`, or `8px 8px 0 violet` for the one hero element).
- Violet is a fill, never text (`violet-ink` #6a2fe0 is the text version). Lime appears once per view, for "done" or "do this now".
- Type: Inter Tight (display, tight tracking), Inter (UI), JetBrains Mono (labels, numbers).
- The pixel field means the backlog: it builds in on the landing page, and it burns away as items are resolved in the app.

## Implementation notes (Next.js + Tailwind v4)
- Port `design-system/project/tokens.json` into a Tailwind `@theme` block (`--color-paper`, `--color-violet`, `--shadow-block`…).
- `components/bundle.css` maps 1:1 to React components (`ab-btn` → `<Button>`, `ab-card` → `<ActionCard>`). The ActionCard pieces become OpenUI `defineComponent`s.
- Pixel field: render the cells with CSS grid and animate them with CSS keyframes (`steps(3)`), honouring `prefers-reduced-motion`.
