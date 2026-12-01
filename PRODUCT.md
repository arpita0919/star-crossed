# Star Crossed — Product

**What it is:** A two-player, real-time connect-the-dots game where everything comes from the players. One player hides a picture made of stars; the other earns each line by answering questions written just for them.

**Who plays:** Friends, couples, classmates. Usually two people on two devices in the same call or room, sometimes one laptop passed back and forth (Same-Device Mode).

**Roles**
- **Star Keeper (Player 1):** picks a difficulty (Easy 5, Medium 8, Hard 12 stars), plots a hidden shape by clicking on a 400x400 starfield, names it, and writes one personal 4-option question per connection.
- **Stargazer (Player 2):** sees only the stars, answers the questions live, and watches each correct answer draw the next line until the shape and its title are revealed.

**Phases:** `lobby → setup → playing → reveal`

**Product truths**
- 100% player-authored. No built-in shapes, no question banks, no template files.
- Rooms are 4-letter codes, in memory, served by a custom Node + Socket.io server on port 3000.
- The feeling to land: intimate, precise, a little magical. Guessing feels like charting a sky someone made for you.

**Constraints:** Next.js App Router + TypeScript, Tailwind CSS, Framer Motion, Lucide React, Socket.io. No UI component libraries or prebuilt templates. Visual rules live in `docs/DESIGN.md`.
