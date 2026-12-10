# 07: Design spec (design → code)

The source of truth is in `../design/`:
- `design-system/project/tokens.json`: every colour (light "Paper" and dark "Ink" themes), the type scale, spacing, radius, shadows, strokes and durations.
- `design-system/project/README.md`: the brand book (voice, colour rules, shape, the pixel motif, icons, logo).
- `design-system/project/components/bundle.css` plus `components/*/preview.html`: reference CSS for 10 components.
- `canvas/project/Main.dc.html` (landing) and `canvas/project/Dashboard.dc.html` (app): full, working HTML and CSS designs. Port their markup, inline styles and `@keyframes` directly. The `{{…}}` holes and `<sc-for>`/`<sc-if>` tags are the canvas's template syntax; in React they become `.map()` and conditionals.
- Live views: design system https://claude.ai/artifact/U7W5H1R85qvYLQV5W5VJy7 · canvas https://claude.ai/artifact/GEqS5Mq18SkCKH4bRjG1HF
- Assets: `design/assets/actionbox-mark.svg`, `actionbox-wordmark.svg`, `design/assets/app-logos/*.svg` (from the Composio logo API), and the pixel icons in `design-system/project/assets/Icons/`.

## 1. Tokens → Tailwind v4

```css
/* src/app/globals.css */
@import "tailwindcss";
@theme {
  --color-paper: #ebe9e9;  --color-surface: #ffffff;  --color-surface-sunk: #e0dede;
  --color-ink: #0a0a0a;    --color-ink-muted: #5e5b5e;
  --color-line: #0a0a0a;   --color-line-soft: #cfcccd;
  --color-violet: #a56cfe; --color-violet-ink: #6a2fe0; --color-violet-soft: #e3d3ff;
  --color-lime: #d0f500;   --color-urgent: #c8161d;     --color-urgent-soft: #f6d3d4;
  --font-display: "Inter Tight", "Helvetica Neue", Arial, sans-serif;
  --font-sans: "Inter", "Helvetica Neue", Arial, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 18px;
  --shadow-block: 4px 4px 0 var(--color-ink);
  --shadow-violet: 8px 8px 0 var(--color-violet);
  --shadow-pressed: 1px 1px 0 var(--color-ink);
}
[data-theme="dark"] {
  --color-paper: #0a0a0a; --color-surface: #161616; --color-surface-sunk: #1f1f1f;
  --color-ink: #ebe9e9;   --color-ink-muted: #9a979a; --color-line: #ebe9e9; --color-line-soft: #2e2e2e;
  --color-violet-ink: #b285ff; --color-violet-soft: #2a1b47; --color-urgent: #ff5a5f; --color-urgent-soft: #3a1213;
}
```
Load the fonts with `next/font/google` (Inter_Tight, Inter, JetBrains_Mono) and map them to the CSS variables.

**Colour rules:** violet is a **fill**, never text (use `violet-ink`). Lime appears **once per view** ("done" or "do this now"). Text on violet or lime is always ink. Red means urgent or destructive only.

## 2. Shape rules
- Every surface (card, button, input, tile) has a **2px `line` border**.
- Depth is a hard offset shadow only: `shadow-block` on controls, `shadow-violet` on the **one** hero element per view (the open card, the device). No blur, no gradients.
- Press: `translate(3px,3px)` plus `shadow-pressed`. Hover: `translate(-1px,-1px)`.
- Radii: 6 (controls), 10 (cards), 18 (device frame). Pixel blocks are always square.

## 3. Components to build (`src/components/ui/`)

| Component | Reference | Notes |
|---|---|---|
| `Button` | `.ab-btn` (+ primary / go / ghost / danger / sm) | Raised and pressable. `go` = lime, once per view. |
| `BracketLink` | `.ab-bracket` | Marketing only: `[ LABEL ]` in mono, red, fills on hover. |
| `NavBullet` | `.ab-nav` | `● Label` with a superscript count. |
| `SourceChip` | `.ab-chip` | **Real app logo** (Composio logo API) plus name and count. |
| `PriorityPill` | `.ab-pill-*` | Always carries the word. |
| `ActionCard` shell | `.ab-card` | Header / context well / interaction / action bar. The OpenUI components render inside it. |
| `FeedRow` | `.ab-feedrow` | 32px logo tile, title, sub, pill. Selected = violet-soft plus shadow-block. |
| `AskBar` | `.ab-ask` | Raised input, `/` hint, violet-soft focus wash. |
| `AppTile` | `.ab-tile` | Connection tile. Once connected it turns violet with a lime logo box. |
| `StatTile` | `.ab-stat` | Big mono number. Variants: white, violet, lime. |
| `PixelField` | `.ab-pixels` | Seeded skyline of 24px blocks. Builds in on the landing page and shrinks as items burn. |
| `AppLogo` | n/a | `<img src={`https://logos.composio.dev/api/${toolkit}`}>` in a white rounded tile with a 2px border. |

## 4. Pages

### Landing `/` (port `Main.dc.html`)
1. **Top bar:** a 3-column grid: logo left, bullet nav centred, theme toggle and red `OPEN THE APP ↗` right (the mono clock and counts were dropped, owner 2026-12-10). Below 860px the nav, toggle and link move into a hamburger menu panel.
2. **Hero (animated):** a "BUILT WITH OPENUI + COMPOSIO" pill, then the headline "Burn the **backlog**, not the ~~chat~~." "backlog" sits in a lime box with a block shadow and "chat" is struck through in red, with the words revealing in sequence. After it come the lead, a violet CTA plus `[ TRY THE DEMO ]`, and an app-logo stack. The **scene** on the right:
   - A pixel handheld **device** (white with a violet side) whose lime screen draws a stepped "BACKLOG 12 → 0" chart.
   - A **cable** with flowing lime dashes, and app-logo tiles **riding along it** (CSS `offset-path`) into the cube.
   - A **3D cube** of app tiles (CSS `preserve-3d`, isometric `rotateX(-30deg) rotateY(-45deg)`, gently swaying), with real logos and mono counters on its faces. A **lime check tile lifts out** of the top face on a loop.
   - Floating pixel smiley and arrow (violet with an offset ink copy).
   - Staggered entrance: device 0.3 s, cube 0.55 s, cable 0.8 s, icons 1.0 s / 1.15 s, words 1.1–1.9 s, copy 2.1–2.4 s.
   - A **pixel skyline** builds in from grey noise (`steps(3)`), with overlay copy on the solid ink area.
3. **Live ticker:** an ink marquee of burn events.
4. **Burn demo:** the toggle swaps a chat wall of text for actionable rows.
5. **How it works:** three illustrated cards. Connect: app tiles cabled into the mark. Extract: noisy inbox → clean action chips. Burn: a card dissolving into embers, with a lime check.
6. **Anatomy:** an annotated PR card with numbered lime markers 1–5 and a legend, then a **6-card catalogue** where each card has a mini-UI illustration and a real logo.
7. **Integrations:** a violet band, copy with LIVE / NEXT / "1,000+ via Composio" chips, and **4 columns of real app logos rising infinitely** at alternating speeds.
8. **Pricing:** Free $0, Pro $12 (violet shadow, the hero element), Team $20.
9. **Final CTA:** "All burned down." on the left. On the right, a **burn log** card (live list of resolved items with logos) and 3 stat tiles. Then a footer with 3 link columns and a bottom bar.

### App `/inbox` (port `Dashboard.dc.html`)
- **Sidebar (240px, sticky, full viewport height, never scrolls):** logo plus theme toggle, nav (Inbox / Snoozed / Burned / Activity / Connections) with counts, a connected-apps list with real logos, an "+ add Slack" link with dashed upcoming logos, and a mini backlog pixel field.
- **Main:** title plus synced time, Ask bar, Refresh. Stat row: Now, Open (violet), Minutes saved, Burned this week (lime).
- **Feed (≤460px):** filter chips with logos, then bucket groups (NOW · n / TODAY · n / THIS WEEK · n) of FeedRows.
- **Detail:** the open ActionCard with `shadow-violet`. Its body depends on the type (review / reply / calendar / issue). After the action bar comes a keyboard hint line. When everything is burned, show the empty state "All burned down." (lime shadow).
- **Mobile** (not yet designed): one column, the card opens in a 90% bottom sheet, swipe right = primary action and swipe left = snooze, Ask is a sticky top pill. Below 860px a sticky mobile header (hamburger, logo, theme toggle) opens the sidebar as a drawer.

### Other screens (build from the same components)
`/onboarding` (3 AppTiles plus sync progress), `/connections` (AppTile list with status and last sync), `/ask` (full-width OpenUI answer), `/activity` (52-week heatmap of the action log plus the chosen day's entries). `/connections` also lists "All apps" (the Composio catalogue: extra apps connect but get no inbox actions yet). There is no settings page: the light/dark toggle is the square icon button next to the sidebar logo.

## 5. Motion
| Name | Spec |
|---|---|
| Card stream-in | Each block fades in with a 4px rise, 120 ms |
| Pixel burn (resolve) | The card dissolves into blocks that drift up and right, 420 ms, then the list closes the gap (200 ms spring) |
| Skyline build | Grey → mid-grey → ink in `steps(3)`, staggered by column |
| Press | 3px translate, 120 ms |
| Sheet | `cubic-bezier(.32,.72,0,1)`, 300 ms |
Everything is disabled under `prefers-reduced-motion`.

## 6. PWA presentation
`display: standalone`. Theme and background colour #ebe9e9. Icons: 192, 512 and a 512 maskable, made from `actionbox-mark.svg`. iOS needs `apple-touch-icon` and safe-area padding. Show a custom install prompt after the first resolved action.
