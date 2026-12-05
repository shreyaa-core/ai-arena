# AI Arena — Third-Person 3D Tactical Action & AI Efficiency Game

**AI Arena** is a browser-based, third-person 3D tactical action and survival game built with **React**, **Three.js / React Three Fiber**, **Rapier Physics**, **Node.js / Express**, **Socket.IO**, and **PostgreSQL**. Players explore a 3D outpost, engage patrolling hostiles, manage shields/ammunition, and solve server-validated **AI Efficiency Challenges** before unlocking significant battlefield tasks (supply crates, armory gear, restricted bunkers, repair benches, intel vaults, and extraction).

## Key Architecture

- **3D Engine & Physics:** `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, and `three`.
- **Rigged 3D Human Characters:** MIT-licensed Mixamo-rigged `Soldier.glb`, `Michelle.glb`, and `Xbot.glb` bundled locally in `client/public/assets/models/`.
- **Server-Authoritative Challenge & Unlock Engine:**
  - `POST /api/challenges/request` — selects/generates a challenge without sending answers or rubrics to the client.
  - `POST /api/challenges/submit` — grades answers (deterministic & AI rubric), calculates weighted 6-factor **AI Efficiency Index (AEI 0–100)**, adapts difficulty (`Beginner` -> `Master`), and issues single-use `unlockToken`s.
  - `POST /api/challenges/consume-unlock` — enforces server authorization before executing protected gameplay actions.
- **Multiplayer:** Authoritative Socket.IO match rooms supporting up to **6 concurrent players** per room across Solo Survival, Training Ground, AI Battle Royale, Squad Mode, Ranked Arena, and Mission Mode.
- **Database:** Normalized PostgreSQL schema (`database/schema.sql` + `database/migrations/002_3d_tactical_arena.sql`), fully compatible with **pgAdmin 4**.

## Quick Installation & Local Run

1. **Configure Environment Variables:**
   ```powershell
   copy .env.example .env
   ```
   Fill in your PostgreSQL connection settings, strong JWT secrets, and optional backend `GROQ_API_KEY` / `GEMINI_API_KEY`. *(API keys remain strictly backend-side.)*

2. **Install Dependencies:**
   ```powershell
   npm install
   npm --prefix client install
   npm --prefix server install
   ```

3. **Run PostgreSQL Migrations & Seed Data:**
   ```powershell
   node database/migrate.js
   node database/seed.js
   ```
   *(Or execute `database/pgadmin_full_setup.sql` inside pgAdmin 4 Query Tool.)*

4. **Start Development Servers:**
   ```powershell
   npm.cmd run dev
   ```
   Open **http://localhost:5173/** in a WebGL-capable browser.

## Docker Deployment

```powershell
docker compose up --build -d
```
- **Client (Nginx):** `http://localhost` (port `80`)
- **API & Socket Server:** `http://localhost:5000`
- **PostgreSQL 16:** port `5432` (auto-initialized from `database/`)

## Documentation

- [Asset Inventory & Licensing](docs/ASSET_INVENTORY.md)
- [Testing, Performance & Honest Feature Audit](docs/TESTING_AND_PERFORMANCE.md)
- [Database Setup & pgAdmin Guide](DATABASE_SETUP.md)
- [API Reference](docs/API_REFERENCE.md)
