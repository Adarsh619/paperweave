# Design

The look and feel of the PaperWeave site (`frontend/`).

## Direction: "paper & ink"

A research journal, not a dashboard. Warm paper neutrals, dark ink text, one accent (vermilion), serif headings. Calm, readable, and quietly animated.

## Tokens (`frontend/app/globals.css`)

Never hard-code colors; use the tokens (Tailwind: `bg-accent text-on-accent`, `text-muted`, `border-border`...). Light and dark themes follow the OS setting.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--background` | `#f5f1e8` | `#0e1522` | page |
| `--surface` | `#fbf9f3` | `#152033` | cards, inputs |
| `--foreground` | `#1d1b18` | `#ece6da` | text |
| `--muted` | `#625c53` | `#a3abb9` | secondary text |
| `--border` | `#e0d9cb` | `#25324a` | lines |
| `--accent` | `#b4432c` | `#f0876a` | the one accent: links, buttons, focus |
| `--accent-soft` | `#f3e2db` | `#2a2230` | citation chips, table headers |
| `--paper`, `--method`, `--dataset`, `--task` | blue, vermilion, amber, green | lighter versions | graph node types |
| `--rise`, `--fall` | blue, vermilion | lighter versions | trends (validated diverging pair) |

## Typography

- Headings: **Fraunces** serif (`font-serif`).
- Body: **Geist Sans**; code and IDs: **Geist Mono**.

## Layout

- Content width `max-w-6xl` (pages) or `max-w-3xl`/`4xl` (reading pages).
- Sticky header with the woven-strands logo; footer with credits and the AI notice.
- Side columns (`components/Sidebars.tsx`: recent questions, page outline, library and trends panels) appear at `xl` widths only; smaller screens are unchanged.
- Must work at phone width (checked at 375 px).

## Pages

| Page | Content |
|---|---|
| `/` | hero, ask box (types example questions), "See it in action" saved example, what it is, coverage, questions to try, how it works |
| `/ask` | agent steps timeline, streamed answer, sources, graph; follow-ups |
| `/paper/[id]` | paper card + neighborhood graph |
| `/trends` | growth bars, rising methods, breakout papers |
| `/how-it-works`, `/about`, `/privacy` | explainer, limits and credits, privacy & terms |

## Motion

- Content must never wait for JavaScript to appear: entrances use the `pw-*` CSS classes (`pw-word`, `pw-rise`, `pw-shimmer`, `pw-grow-x`, `pw-travel`, `pw-breathe`).
- Everything switches off under the OS "reduce motion" setting (CSS media query, `matchMedia` checks and Motion's `reducedMotion="user"`).
- Vendored React Bits components live in `components/reactbits/`, kept as published.
- Don't use React `<ViewTransition>` page crossfades: browsers refuse them in hidden tabs ("Transition was aborted ... Document hidden").

## Interaction rules

- Answer, Sources and the graph share one highlighted paper: hovering a citation rings its node and dims the rest; hovering a node lights its citations (no dimming).
- The mouse wheel scrolls the page; graph zoom needs Ctrl/Cmd + wheel or pinch, plus + / − / Fit buttons and zoom limits.
- Streamed answers are revealed at a steady pace (`lib/useSmoothText.ts`).
- Keyboard focus is always visible (accent outline).
- Every answer, the ask box and the footer say answers are AI-generated (see [SECURITY.md](SECURITY.md)).

## Accessibility

Visible focus, labelled inputs, reduced-motion support, colour pairs checked for contrast in both themes, text alternatives for the graph (sources list).
