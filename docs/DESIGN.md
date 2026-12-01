# Star Crossed — Design System

**World:** A warm, handcrafted keepsake game for couples and close friends, set inside a living painting. A swirling, painterly night sky over a dark village (`public/sky-bg.jpg`) breathes slowly behind everything, while real stars twinkle over it and the odd shooting star crosses the sky. Frosted midnight glass floats above it, with candlelight gold and parchment-cream ink. It must never feel like a developer dashboard.

**Mode:** Every screen is *Experience*. The sky and the questions lead; the interface recedes. No status chips, coordinate readouts or SaaS footers.

---

## 1. Absolute rules

| Rule | Detail |
| --- | --- |
| **Zero emoji** | Not in UI copy, placeholders, toasts, comments or code. Icons are Lucide (stroke `1.5`) or the authored four-point star mark. |
| **Zero UI libraries or templates** | No shadcn, MUI, Chakra, Radix themes. No premade dot layouts or question banks: every shape and question comes from the players. |
| **Three faces only** | `Instrument Serif` (headings, picture titles), `Geist` (body), `Geist Mono` (`tabular-nums` for room codes, scores, star numbers). |
| **No harsh black or pure white** | The darkest surface is `#0E1220`; the brightest ink is `#F3EDE2`. |
| **No dashboard clutter** | No "server online" badges, coordinate readouts, debug labels or boxy multi-column footers. |
| **Gradients only for light and atmosphere** | Allowed for the scrim over the painting, the title bloom, the shooting-star tails and the two-tone title. Never for buttons or for filling cards. |

---

## 2. Color: soft midnight twilight

Tokens live in `src/app/globals.css` under `@theme`.

| Token | Value | Use |
| --- | --- | --- |
| `--color-night` | `#0E1220` | Page background, sky canvases |
| `--color-card` | `#151A2C` | Card surfaces |
| `--color-well` | `#10142A` | Inputs and recessed fields |
| `--color-hair` | `rgba(243, 237, 226, 0.08)` | Card and field borders |
| `--color-hair-strong` | `rgba(243, 237, 226, 0.16)` | Quiet button borders, dividers that need presence |
| `--color-ink` | `#F3EDE2` | Primary text (warm parchment) |
| `--color-muted` | `#9AA1B8` | Secondary text (twilight lavender-grey), 6.7:1 on cards |
| `--color-gold` | `#E8BE6F` | Stars, connected lines, primary actions, success |
| `--color-peri` | `#8DA4F7` | The active prompt, focus rings, partner pings |
| `--color-coral` | `#E57373` | Wrong guesses, errors, disconnects |

Each accent has one meaning. Gold is "lit or earned", periwinkle is "now or your partner", coral is "not quite".

### Backdrop (`StarfieldBackdrop.tsx`)

Fixed, full-viewport, behind every screen. The layers, from back to front:

1. **Painting:** `public/sky-bg.jpg`, `object-cover`, slowly scaling `1.02 → 1.06 → 1.02` over 24s.
2. **Scrim:** `linear-gradient(180deg, rgba(6,13,26,.52) 0%, rgba(7,15,30,.42) 50%, rgba(5,11,22,.68) 100%)`, so the bright swirls never wash out text.
3. **Micro-stars:** 120 dots of 1-2px, cream `#F9F6EE` and pale gold `#F6DFA6`, placed from a fixed seed in the upper 72% of the sky, each with a slow, offset twinkle.
4. **Shooting stars:** one every 3.5-6s, streaking down-left across the upper sky, with a `#FFF9EB` glowing head and a fading tail.

### Glass

| Surface | Spec |
| --- | --- |
| Cards | `rgb(8 18 34 / .75)`, `backdrop-filter: blur(12px)`, `1px solid rgb(255 255 255 / .15)` |
| Fields | the same glass tint and border, with no blur of their own (they already sit on frosted cards) |
| Primary pill (`.btn-gold`) | `bg-white/10`, `border-white/25`, `#F9F6EE` text, blur. On hover: `#F4C96B/20` with a `#F4C96B/60` border |
| Generate Shape pill | translucent gold: `#F4C96B/12` with a `#F4C96B/45` border and `#F6DFA6` text |

### Hero title

"Star" is `#F9F6EE` with a soft starlight text-shadow. "Crossed" is a mist-to-warm-cream gradient (`#B9CBE0 → #E9D7AE`) clipped to the text. Both sit on a soft radial starlight bloom.

---

## 3. Typography

| Role | Face | Size |
| --- | --- | --- |
| Front-page title | Instrument Serif | 64-80px, `-0.02em` |
| Screen headings | Instrument Serif | 34-40px |
| Reveal title | Instrument Serif, gold | 52-60px |
| Question prompt | Instrument Serif | 30px |
| Body and controls | Geist | 13-16px |
| Codes, scores, star numbers | Geist Mono, `tabular-nums` | 10-44px |

Headings use `text-wrap: balance`. No eyebrow labels above headings.

---

## 4. Surfaces and layout

- **Card:** frosted midnight glass (see §2), `24px` radius, `p-8`. No nested cards.
- **Sky canvas:** `400x400` viewBox, `#050E1C` at 75%, `20px` radius, `white/15` border. Scales down fluidly on phones.
- **Generate Shape:** curated silhouettes in `src/lib/shapes.ts`, six per difficulty, each with exactly 5, 8 or 12 stars in perimeter order. They're fitted into the sky with 45px padding, and each click cycles to the next one. Stars pop in 90ms apart with a rising pluck. The shape names the Secret Picture unless the player has typed their own.
- **Buttons:** pills. Gold (`.btn-gold`, 52px) for the one primary action per screen; hairline (`.btn-quiet`, 44px) for the rest.
- **Fields:** `.field`, 48px, `14px` radius, recessed `#10142A`, periwinkle border on focus.
- Component classes sit in `@layer components` so Tailwind utilities can override them.
- Layout is centered and calm: `min-h-screen`, one focal card, or sky plus card side by side from `lg`.

---

## 5. Motion

| Moment | Spec |
| --- | --- |
| Backdrop | Painting breathes 1.02-1.06 over 24s, stars twinkle, a shooting star every 3.5-6s (about 1-1.5s each) |
| Intro (once per session) | Star arcs from the upper right (1.5s ease-out), lands with a ripple ring, then zooms in (`scale` + `opacity`, `0.85s`, `cubic-bezier(0.22, 1, 0.36, 1)`) to reveal the front page. Click anywhere skips it. |
| Earned line | Framer Motion `pathLength` 0 to 1, `0.65s`, expo-out |
| Next star | Soft gold halo, 2.4s breathing scale and opacity |
| Wrong guess | Horizontal shake, 0.42s, on the question content only |
| Score | `+points` floats up beside the score and fades, 1.4s |
| Reveal | Shape fill fades in after the last line, title and stats rise in a 150ms stagger |
| Buttons | `150ms` transitions, `active:scale(0.98)` |
| Screen changes | 0.45s fade and 10px rise in, 0.18s fade out |

`prefers-reduced-motion`: the intro is skipped, the painting holds still, there are no shooting stars, lines appear already drawn, and there's no shake, twinkle or translate. Opacity fades remain.

---

## 6. Sound (`src/lib/sound.ts`)

Synthesized live with the Web Audio API, no audio files. Nothing plays until the first click or key press.

- **Night ambience** (toggle): quiet low-passed brown noise plus sparse, panned cricket trills.
- **Bell pluck**: placing a star in the studio and each earned line, walking up a D-major pentatonic scale.
- **Ping**: a soft high bell when your partner taps a star.
- **Thud**: a muted low sine drop on a wrong guess.
- **Fanfare**: a rising six-note arpeggio into a held four-note chord when the picture is won.

The corner toggle has two buttons, sound effects and night ambience. Both are remembered in `localStorage`.

---

## 7. Copy voice

Warm, plain and personal. Talk to the two players, never about "users" or "sessions". Name people instead of roles where possible ("Grace is guessing", "Pass it to Grace"). Errors say what happened and what to do ("There's no room called KQZT. Check the code with your partner."). Wrong answers are gentle: "Not quite. Try another."
