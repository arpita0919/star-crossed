# Star Crossed — Custom Full-Stack Connect the Dots Game

## Strict Rules
- NO pre-built website templates, NO UI component libraries (no shadcn, MUI, Chakra), and NO premade dot or question template files.
- Build every UI component, SVG animation, and game mechanic from scratch using Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Lucide React, and a custom Node.js + Socket.io server on port 3000.
- Follow `docs/DESIGN.md` for the obsidian dark bento aesthetic (`#05070D` canvas, `24px` dot grid, `#0B0F1A` glass cards, hairline borders, glowing SVG beams).

## How the Game Works (100% Player-Created)
1. **Lobby:** Create Room (generates 4-letter code) or Join Room, plus a **Same-Device Mode** button for easy single-laptop testing.
2. **Player 1 (Star Keeper):** Chooses difficulty (**Easy = 5 dots**, **Medium = 8 dots**, **Hard = 12 dots**), clicks directly on an interactive `400x400` starfield canvas to plot their own custom hidden shape, names the hidden picture, and writes their own personal questions (4 options each).
3. **Player 2 (Stargazer):** Sees only the unnumbered/numbered stars, answers Player 1's questions in real time, and watches glowing SVG lines connect dot-to-dot on every correct guess until the hidden shape and title reveal.