# Actionbox

Actionbox turns every action item hiding in your apps (Gmail, GitHub, Calendar, Slack) into a live interface you can finish in one tap. The brand looks like a **box of action tiles**: grey paper, white tiles with bold black outlines, violet sides, and one lime signal for "do this now". The other motif is the **pixel field**, a grid of black blocks that build up as work arrives and burn away as you clear it.

Built from two references: the purple, lime and black cube-and-device illustration (palette, outlines, hard 3D sides, pixel icons), and a Swiss pixel-grid landing page (grotesk display type, bullet nav, bracket CTA, the animated pixel skyline).

---

## 1. Voice and content

Actionbox talks like a sharp colleague who has already done the sorting.

- **Short and verb-first.** Buttons say exactly what happens: "Send reply", "Approve", "Move to 4:00". No "Submit", no "OK".
- **Lowercase product name** in running text and the wordmark: *actionbox*. Capitalised only at the start of a sentence or in a title: "Actionbox found 12 items".
- **Numbers over adjectives.** "3 PRs are waiting on you", not "You have several pending reviews".
- **The burn metaphor, lightly.** Use it for clearing work ("All burned down", "Burn the backlog"), never for errors or loss.
- **No exclamation marks, no emoji in the UI.** Pixel icons do that job.
- **Labels in brackets** for the landing page's primary text CTA: `[ CONNECT YOUR APPS ]`. Inside the app, use real buttons.

| Do | Don't |
|---|---|
| "Maya is waiting on your review. It blocks 1.4." | "Heads up! You've got a new review request 🎉" |
| "Snoozed until tomorrow 9:00" | "Successfully snoozed!" |
| "Couldn't send. Gmail refused the reply. Retry." | "Oops, something went wrong." |

---

## 2. Visual foundations

### Colour

Paper (`paper`) is the ground, never pure white. Cards and tiles are white (`surface`) and **always** carry the bold outline (`line`, `stroke-bold`). Violet (`violet`) is the brand fill: primary buttons, the cube "side" shadow (`shadow-violet`), selected states. Violet is a **fill, not text**. When violet must be text or an icon, use `violet-ink`. Lime (`lime`) is the signal: "done", "live", or the one thing to press now. Use it **once per view** as a fill. Red (`urgent`) means urgent priority and destructive actions, plus the landing page's bracket CTA (from the Swiss reference).

- Text on violet fills is `on-violet`. Text on lime fills is `on-lime`. Both are near-black in both themes.
- Source colours (`src-gmail`, `src-github`, `src-calendar`, `src-slack`) appear only as 8px dots beside a source label, never as fills.
- Dark theme ("Ink") inverts paper and ink. The outlines turn light (`line` = #ebe9e9). Violet and lime keep their values.

### Type

Three families, all from Google Fonts:
- **Inter Tight** (`--font-display`): display and headings. Tight tracking (−0.03 to −0.045em) and 0.92–1.05 leading, Swiss-poster style.
- **Inter** (`--font-sans`): UI and body text.
- **JetBrains Mono** (`--font-mono`): uppercase labels, bracket CTAs, bucket headings ("NOW · 3"), numbers, diff stats and times.

Scale: `display-xl` 112 → `display-l` 64 → `heading` 32 → `title` 20 → `body-l` 18 → `body` 15 → `body-s` 13, plus mono `label` 12 and `data` 13, and `pixel-num` 40 for big counts.

### Shape and depth

- **Outlines, not blur.** Every raised element has a 2px `line` edge. Depth is a **hard offset shadow**: `shadow-block` (4px ink) on buttons and tiles, and `shadow-violet` (6px violet, the cube side) on the one hero element per view, such as the open action card or the device frame. No blurred shadows, no gradients.
- **Pressed state** moves the element 3px down and right and swaps to `shadow-pressed`, like pressing a physical key.
- Corners: `radius-sm` (6px) for buttons, chips and inputs. `radius-md` (10px) for cards and tiles. `radius-lg` (18px) for the device frame. Pixel blocks are always square.
- Spacing is a 4px grid (`space-1` … `space-24`). The **pixel unit** is `space-6` (24px): pixel-field blocks, the landing grid and icon cells snap to it.

### The pixel field (signature motif)

A field of square ink blocks on paper, rising from the bottom edge like a skyline, with loose blocks scattered above it. It comes from the Swiss reference and stands for your backlog.
- **On the landing page** it builds in: grey noise blocks flicker, then resolve to ink, then the headline types in word by word.
- **In the app** it appears small: the empty inbox shows a low, calm field, and resolving an item plays a **pixel-burn**. The card dissolves into blocks that fall away (`dur-burn`, 420ms). It's off under `prefers-reduced-motion`.
- Blocks are always `ink` on `paper`, with at most a few `violet` blocks and one `lime` block as accents.

### Layout

- Landing: a 12-column grid, 96px section padding (`space-24`), and a top bar with a mono clock and bullet nav (`• Inbox  • How it works  • Pricing`), as in the reference.
- App (desktop): a sidebar (240px), the feed (420px) and the detail pane (fluid). Cards are spaced `space-8` apart.
- App (mobile): one column, bottom sheet for the open card, swipe right = done, swipe left = snooze.

### Motion

`dur-fast` (120ms) for hover and press, and for each streamed card block fading in (4px rise). `dur-burn` (420ms) for the resolve dissolve. Sheets use `cubic-bezier(.32,.72,0,1)` over 300ms. Everything is disabled under `prefers-reduced-motion`.

### Accessibility

- Text pairs meet 4.5:1 in both themes (each colour token's note says where it is legible). Violet is never body text.
- Focus: a 2px `paper` gap, then a 2px `focus` ring (violet-ink on light, lime on dark).
- Status is never colour alone. Priority pills carry a word ("Urgent"), and source dots carry a label.

---

## 3. Iconography

Pixel icons on a **10×10 grid**, drawn as square cells only (no curves, no anti-aliasing: `shape-rendering: crispEdges`). Shown at 20px or 24px (2px or 2.4px cells). One ink, which is `ink`, or `on-violet` / `on-lime` on fills. The set (`assets/Icons`): arrow-up, check, flame, bolt, inbox, snooze, spark. For app logos (Gmail, GitHub…), use the official marks small and monochrome, never redrawn in pixels.

## 4. Logo

`assets/Logos/actionbox-mark.svg` is a 3×3 box of action tiles. Violet and white tiles have bold outlines, and the top-right tile is **lifted out**: lime, with a check and a violet side. That's an action being completed. `actionbox-wordmark.svg` pairs the mark with lowercase "actionbox" in Inter Tight 600 (−1.8 tracking).
- Clear space: a quarter of the mark's width on every side. Minimum size: 20px for the mark, 96px wide for the wordmark.
- On dark grounds, keep the mark's white box. Never recolour the tiles.

---

## 5. Components

| Component | Use |
|---|---|
| **Button** | `ab-btn` + `primary` (violet), `go` (lime, once per view), `ghost`, `danger`. Raised with `shadow-block`. |
| **BracketLink** | Landing-page text CTA: `[ CONNECT YOUR APPS ]` in mono, `urgent` or `ink`. |
| **NavBullet** | The Swiss bullet nav: `• Inbox`, with a superscript count. |
| **SourceChip** | Source dot plus app name, for filters and card headers. |
| **PriorityPill** | Urgent / High / Normal / Low, always with the word. |
| **ActionCard** | The core unit: header, context well, interaction, action bar. The open card wears `shadow-violet`. |
| **AskBar** | The "Ask actionbox" input. Answers render as UI, never prose. |
| **AppTile** | Connection tile, styled as a cube face: logo, name, status, connect button. |
| **StatTile** | A big mono count with a label, for the dashboard header. |
| **PixelField** | The pixel-skyline motif (static preview; animated on the landing page). |

Class names are prefixed `ab-`. Styles live in `components/bundle.css` and read only from tokens, so a theme switch (`data-theme="dark"`) restyles everything.
