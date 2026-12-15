# Star Crossed

A two-player, real-time connect-the-dots game where everything comes from the players. One player hides a picture made of stars; the other earns each line by answering questions written just for them.

**Live:** [starcrossssed.vercel.app](https://starcrossssed.vercel.app)

## How it plays

1. **Star Keeper** creates a room (a 4-letter code), picks a difficulty (Easy 5, Medium 8 or Hard 12 stars), plots a hidden shape on the starfield, names it, and writes one 4-option question per connection.
2. **Stargazer** joins with the code, sees only the stars, and answers live. Each correct answer draws the next line.
3. When the last line is drawn, the shape and its title are revealed, and you can download the constellation as a PNG keepsake.

Two devices on the same call work best; Same-Device Mode lets you pass one laptop back and forth.

## Run it

```bash
npm install
npm run dev      # Next.js + Socket.io on http://localhost:3000
npm run build
npm start        # production server
```

`server.mjs` runs Next.js and Socket.io on one port and keeps rooms in memory. Where that server isn't running (for example on Vercel), the browser falls back to `src/lib/local-transport.ts`: the same game rules against rooms in `localStorage`, synced between tabs, so two tabs in one browser can play each other.

## Layout

| Path | What |
| --- | --- |
| `src/lib/engine.mjs` | game rules, shared by the server and the browser fallback |
| `server.mjs` | Next.js + Socket.io server, in-memory rooms, seat tokens, empty-room cleanup |
| `src/lib/socket.ts`, `src/lib/local-transport.ts`, `src/hooks/use-game.ts` | client transport and game state |
| `src/components/` | front page, lobby, constellation studio, play board, reveal |
| `src/lib/keepsake.ts` | PNG keepsake of the finished constellation |
| `PRODUCT.md`, `docs/DESIGN.md` | product rules and visual design |

Built with Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Lucide React and Socket.io.
