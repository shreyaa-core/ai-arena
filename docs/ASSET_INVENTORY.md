# Asset Inventory & Licensing Information

All visual, typography, and audio assets in **AI Arena** are custom procedural/vector assets or permissively licensed open-source packages. No proprietary PUBG, Free Fire, or commercial game assets are used.

## 1. Custom 2D Tactical Art & Character Sprites

- **Full-Body 2D Tactical Operators (`client/src/game2d/OperatorSprite2D.jsx`):** Hand-authored procedural SVG full-body articulated human operators (`Kaelen Vance` Male Recon Operator, `Aria Sato` Female Field Sentinel) with customizable skin tone, hair styles, uniform camos, armor plate carriers, backpacks, helmets/headsets, and equipped firearms.
- **2D Lobby Stage (`client/src/game2d/LobbyScene2D.jsx`):** Procedural daylight brick-compound alleyway backdrop with corrugated doors, watchtower, pine treeline, parked 4×4 vehicle, and dual squad character staging.
- **2D Top-Down Tactical Battlefield (`client/src/game2d/ArenaWorld2D.jsx`, `worldData2d.js`):** HTML5 Canvas 2D renderer drawing articulated top-down human operators, patrol hostiles, brick buildings, creek & bridge, training compound, containment ring, laser aim, tracers, and particle sparks.

## 2. Fonts & UI Iconography

- **Chakra Petch** & **Share Tech Mono** via `@fontsource/chakra-petch` and `@fontsource/share-tech-mono` (**SIL Open Font License 1.1**).
- **Lucide Icons** via `lucide-react` (**ISC License**).

## 3. Audio Synthesizer

- **Web Audio API Synthesizer (`client/src/utils/audio3d.js`):** Real-time synthesized gunshots, footsteps, reload clicks, hitmarkers, AI clearance chimes, and victory/defeat cues. Zero external copyrighted audio files.
