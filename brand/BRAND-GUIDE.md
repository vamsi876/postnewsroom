# PostNewsroom Brand Guide v1.0

*Design system built on Material Design 3.* The logo, palette, wordmark and mascots are original to PostNewsroom.
Visual version: `brand-guide/brand-guide.pdf` (10 pages) and `brand-guide/brand-sheet.png`.

## 1. Brand in one line
**Your AI newsroom for social media.** Short: **You edit. Agents file.**
Open-source, AI-agent-first alternative to Metricool. You are the editor-in-chief; the agents file the stories. See `docs/BRAND-STRATEGY.md`.

## 2. Logo
A **speech bubble (the post) with a dog-eared corner (the front page)**. The indigo fold is the "live" signal: the story is out and verified. Three white bars are the story; the dot is the live indicator. Flat, rounded, two colours, readable at 16 px.

| Asset | Path |
| --- | --- |
| Icon (colour, mono black, mono white) | `logo/icon/` |
| Wordmark (Outfit 700 "Post" + 500 "Newsroom", outlined) | `logo/wordmark/` |
| Horizontal and stacked lockups, light, dark and mono | `logo/lockup-horizontal/`, `logo/lockup-stacked/` |
| App icons (512, maskable, dark, surface, apple-touch 180) | `logo/app-icons/` |
| Favicons (32, 16 px simplified glyph, SVG) | `logo/favicons/` |

**Clear space:** x = height of the indigo fold (1/5 of icon height) on every side. **Minimum size:** icon 16 px (use the favicon glyph below 24 px), horizontal lockup 96 px wide, print icon 6 mm.
**Never:** recolour, rotate, outline, add shadows or gradients, stretch, or place on busy images. Use mono versions on one-colour backgrounds. Always keep fold, bars and dot together.

## 3. Colour
Four friendly hues, each owning a newsroom department, plus clean neutrals. They are **not** Google's colours and never appear in a Google-like sequence; the logo itself uses only Signal + Indigo.

| Name | Hex | Role | Department / mascot |
| --- | --- | --- | --- |
| **Signal** | `#FF5A28` | Primary; actions, logo bubble | Editorial: Scoop, Echo (tonal) |
| **Indigo** | `#5A5CF2` | Secondary; planning, links, fold | Planning & discovery: Slate, Scout (tonal) |
| **Teal** | `#12B3A0` | Tertiary; verified, data, health | Data & health: Ledger, Beacon (tonal) |
| **Sun** | `#FFBA35` | Highlight; writing, warnings, delight | Writing: Quill |
| Ink | `#1B1B1F` | Text | |
| Surface | `#FBF8FD` | Background | |
| Surface variant / outline | `#F0EDF1` / `#C7C5D0` | Cards, dividers | |

Tonal palettes (tones 0–100) for primary, secondary, tertiary and sun are generated with Material's HCT method; light and dark role maps are in `tokens/`.
**Accessible text colours (WCAG 2.2 AA, checked in `tokens/contrast-report.json`, 0 pairs below 4.5:1):** primary text on surface `#D23B04` (4.6:1), on-primary on `#B02E00`-range containers, ink on surface 16.3:1. Do not set text in the bright Signal / Teal / Sun swatches on white; use the `on-*` roles.
**Use:** 80–90 % neutral and white space, one filled primary action per screen, hue accents for agents and status.

## 4. Typography
| Role | Font | Licence |
| --- | --- | --- |
| Brand / display (`md.ref.typeface.brand`) | **Outfit** 500–700 | SIL OFL 1.1 |
| Plain / UI / body (`md.ref.typeface.plain`) | **Roboto** 400/500/700 | SIL OFL 1.1 |
| Code, IDs, timestamps | **Roboto Mono** | SIL OFL 1.1 |

Type scale follows Material 3 roles (display, headline, title, body, label), e.g. Display M 45/52, Headline M 28/36, Title L 22/28, Body L 16/24, Label L 14/20. Sentence case everywhere; no all-caps except tiny mono eyebrows. Google Sans and other proprietary fonts are **never** used.

## 5. Design tokens (Material 3 mapping)
| M3 concept | Where |
| --- | --- |
| Reference tokens `md.ref.palette.*`, `md.ref.typeface.*` | `tokens/design-tokens.json` → `md.ref`, CSS `--md-ref-*` |
| System colour roles `md.sys.color.*` (light and dark, plus custom `sun` role) | `--md-sys-color-*`, auto dark via `prefers-color-scheme`, force with `data-theme="dark"` |
| Type scale `md.sys.typescale.*` | `--md-sys-typescale-<role>-<size>-{font,size,line-height,weight,tracking}` |
| Shape scale: none 0, XS 4, S 8, M 12, L 16, XL 28, full | `--md-sys-shape-corner-*` |
| Elevation levels 0–5 (1/3/6/8/12 dp shadows) | `--md-sys-elevation-level*` |
| Motion: emphasized-decelerate (0.05,0.7,0.1,1), emphasized-accelerate (0.3,0,0.8,0.15), standard (0.2,0,0,1); durations short1–extra-long4 (50–1000 ms) | `--md-sys-motion-*` |
| State layers: hover 8 %, focus 10 %, pressed 10 %, dragged 16 % | `--md-sys-state-*` |
| Window classes: compact 0, medium 600, expanded 840, large 1200, extra-large 1600; 4 dp unit, 48 dp targets | `tokens/` + Tailwind screens |
| Brand extras (agent colours, space scale) | `pn.*` in JSON |

Files: `tokens/design-tokens.json` (DTCG-style, single source of truth), `tokens/tokens.css` (variables), `tokens/postnewsroom-theme.css` (Tailwind v4 `@theme`), `tokens/tailwind-preset.cjs` (Tailwind v3 preset; `presets: [require('./tokens/tailwind-preset.cjs')]`), `tokens/contrast-report.json`. Material Web components pick up the theme by importing `tokens.css`.
Regenerate with `tools/build_tokens.py` (Python venv with `materialyoucolor`).

## 6. Shape, elevation, motion, grid
- **Shape:** rounded and friendly; cards 16–28 px, buttons full, inputs 12 px. Mark corners match the shape scale.
- **Elevation:** prefer tonal surfaces and 1 px outlines; use levels 1–3 only (cards, menus, dialogs).
- **Motion:** subtle. Enter with emphasized-decelerate 300–500 ms, exit with emphasized-accelerate 150–250 ms, state changes 100–200 ms. The live dot pulses 1.8 s. Respect `prefers-reduced-motion` (replace movement with a 100 ms fade). Mascots may blink or bob, never loop distractingly.
- **Grid:** 4 dp base; spacing 4/8/12/16/24/32/48/64; ≥24 between groups, ≥16 inside cards; 4/8/12 columns by window class; max content width 1280.

## 7. Mascots: the newsroom crew
Flat shapes with one tonal shade, no outlines, big dark eyes with one glint, small smile, soft ground shadow. Each hue maps to a department. A 3D "toy" rendition set is in `mascots/illustrated/` for hero and launch art.

| Name | Role | Colour | Personality |
| --- | --- | --- | --- |
| **Scoop** (hero) | Editor · coordinator | Signal | Calm, quick, a little proud; briefs the team, chases approvals, never files a rumour |
| **Slate** | Content planner | Indigo | Tidy, time-obsessed; fills the calendar, protects your best slots |
| **Quill** | Writer in your voice | Sun | Wordsmith with a good ear |
| **Echo** | Inbox & community | Signal (tonal) | Warm, patient, remembers names; flags what needs a human |
| **Ledger** | Insights analyst | Teal | Nerdy and honest; one clear sentence and a next step |
| **Scout** | Trend scout | Indigo (tonal) | Curious, first to a story |
| **Beacon** | Connection health | Teal (tonal) | Steady lighthouse; warns you before a token dies |

**Use sparingly:** empty states, onboarding, success and error moments, launch art, stickers. **Never:** in dense tables, as a substitute for the logo, to sell or interrupt a user flow, or more than one or two per screen.

## 8. Voice
Plain · Honest · Friendly · Calm. Short sentences, one idea per line, say what will happen.

| Do | Don't |
| --- | --- |
| "Schedule post" | "Slot content" |
| "Posted to X and Bluesky. Verified live: both links work." | "Success! Your post has been published." (when it isn't) |
| "LinkedIn disconnects in 3 days. Reconnect" | "Error 0x4F: OAuth token invalid" |
| "Quill drafted 3 posts in your voice. [Review]" | "Supercharge socials with next-gen AI synergy!!!" |

## 9. Zero-guide UX principles
The product must be understood **without a manual**. The app restyle follows these eight rules. The newsroom metaphor belongs to branding; UI labels name the outcome.

1. **One clear primary action per screen.** Exactly one filled (primary) button. Everything else is tonal, outlined or text. If a screen has two equal goals, it is two screens.
2. **Plain-word labels, no jargon.** Labels say exactly what happens: "Schedule post", "Approve and publish", "Reconnect LinkedIn", "Write with my voice". Not "Slot", "Queue entry", "Dispatch", "Token". Metaphor names (Scoop, Slate…) appear as agent names, not as menu or button text.
3. **Smart defaults.** Pre-select the best posting time, the connected networks and the brand voice; remember the last choice. Users change things only if they want to; settings are never required to finish a first task.
4. **First-run empty states that show the next step with one button.** Mascot + one sentence + one primary button, e.g. Scoop: "No posts yet. Write your first post and I'll find the best time." → **[Create post]**. Never a blank table; never more than one button.
5. **Inline previews.** Show exactly how the post will look on each network while editing (character counts, link cards, media crop), not on a separate screen.
6. **Undo instead of confirm dialogs.** Act immediately, then show a snackbar "Post scheduled for Fri 9:00 AM · **Undo**" for 8 seconds. Confirm dialogs only for irreversible, external actions (e.g. deleting an account), and then say exactly what will be lost.
7. **Keyboard command palette.** `Cmd/Ctrl+K` opens search and actions ("schedule post", "connect account", "switch brand"). Every screen shows its shortcut hints; every action is reachable here.
8. **One-sentence errors with a fix button, and a friendly mascot.** "LinkedIn got disconnected." + **[Reconnect LinkedIn]**. No codes, no blame, no stack traces (details behind "Show details"). Empty and error states use the relevant agent mascot (Beacon for connections, Scoop for first run, Ledger for no data).

**Checks before shipping any screen:** Can a new user name the main action in 5 seconds? Is there exactly one filled button? Does every label describe the result in plain words? Is every destructive action undoable? Does an empty or failed state tell the user what to do next, with one button?

Component notes: use Material 3 button hierarchy (filled → filled tonal → outlined → text), snackbar for undo, search dialog for the palette, and 48 dp touch targets. Reference mocks: page 7 of the PDF.

## 10. Launch kit
`social/`: GitHub social preview 1280×640, X header 1500×500, X avatar 400×400, Open Graph 1200×630, README hero light and dark (SVG + PNG). Regenerate with `tools/build_social.py`.

## 11. Licences and credit
**Credit line:** "Design system built on Material Design 3."

| Part | Licence | Source |
| --- | --- | --- |
| Material Web (components, token names) | Apache-2.0 | github.com/material-components/material-web |
| Material Symbols / Design Icons (icons, Rounded, weight 400) | Apache-2.0 | github.com/google/material-design-icons |
| Material Color Utilities (build-time palette maths) | Apache-2.0 | github.com/material-foundation/material-color-utilities |
| Outfit | SIL OFL 1.1 | github.com/Outfitio/Outfit-Fonts |
| Roboto (v3) | SIL OFL 1.1 | github.com/googlefonts/roboto-3-classic |
| Roboto Mono | SIL OFL 1.1 | github.com/googlefonts/RobotoMono |

Licences verified by opening each upstream licence file in December 2026. Logo/wordmark text is converted to outlines, so SVGs have no font dependency. Ship the OFL / Apache licence texts with any distributed font or component.

**Never used:** Google's logo, its four-colour sequence or arrangement, "G" shapes, Google Sans or any proprietary font, or anything implying Google endorsement. Material is an open design system; PostNewsroom is not affiliated with or endorsed by Google.
**Trademark note:** run a full trademark search before registering the name or mark.

## 12. Rebuild
`tools/` (Python 3 with cairosvg, fontTools, Pillow, pypdf, materialyoucolor): `build_logo.py`, `build_mascots.py`, `build_social.py`, `build_tokens.py`, `build_guide.py`. The 3D mascot PNGs are AI-generated images and are not rebuilt by the scripts.
