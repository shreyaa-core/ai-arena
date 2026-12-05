# AI Arena — 2D Tactical Action & AI Efficiency Game

**AI Arena** is a browser-based **2D top-down tactical action and survival game** built with **React**, **HTML5 Canvas 2D / SVG**, **Node.js / Express**, **Socket.IO**, and **PostgreSQL**. Players explore Sector Zero Outpost, fight patrolling hostiles with cover and line-of-sight mechanics, and solve server-validated **AI Efficiency Challenges** in an in-game CRT terminal before unlocking key tactical tasks (supply crates, armory gear, restricted buildings, disabled vehicles, armor repair, intel vaults, and extraction).

## Key Architecture

- **2D Game Engine & Art:** Custom HTML5 Canvas 2D engine (`client/src/game2d/ArenaWorld2D.jsx`, `worldData2d.js`) with wall-sliding AABB/circle collision, line-of-sight occlusion, articulated 2D human operators (`OperatorSprite2D.jsx`), and a lightweight **146 kB** gzipped client bundle.
- **Server-Authoritative Challenge & Unlock Engine:**
  - `POST /api/challenges/request` — selects/generates a challenge without sending answers or rubrics to the client.
  - `POST /api/challenges/submit` — grades answers (deterministic & AI rubric), calculates weighted 6-factor **AI Efficiency Index (AEI 0–100)**, adapts difficulty (`Beginner` -> `Master`), and issues single-use `unlockToken`s.
  - `POST /api/challenges/consume-unlock` — enforces server authorization before executing protected gameplay actions.
- **Settings Hub & Live Avatar Switcher:** Access **All Navigations**, switch Male/Female avatars (`Kaelen Vance` / `Aria Sato`), customize skin/hair/uniforms, and adjust audio/graphics/controls in both the Lobby and the In-Match Pause Menu.
- **Multiplayer & Database:** Authoritative Socket.IO match rooms (up to **6 players** per match) paired with normalized PostgreSQL tables (`database/schema.sql` + `database/migrations/002_3d_tactical_arena.sql`), compatible with **pgAdmin 4**.

## Quick Local Run (PowerShell)

1. Ensure `.env` is configured from `.env.example` (never expose API keys to client).
2. Apply PostgreSQL migrations & seed data:
   ```powershell
   node database/migrate.js
   node database/seed.js
   ```
3. Start backend + frontend together:
   ```powershell
   npm.cmd run dev
   ```
4. Open **http://localhost:5173/** in your browser.

## Documentation

- [Asset Inventory & Licensing](docs/ASSET_INVENTORY.md)
- [Testing & Performance Report](docs/TESTING_AND_PERFORMANCE.md)
- [Database Setup & pgAdmin Guide](DATABASE_SETUP.md)
- [API Reference](docs/API_REFERENCE.md)
