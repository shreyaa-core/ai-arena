# Asset Inventory & Licensing Information

All external 3D models and audio/typography assets bundled in **AI Arena** are open-source and permissively licensed. No proprietary PUBG, Free Fire, or commercial game assets are copied.

## 1. Rigged 3D Human Characters (`client/public/assets/models/`)

| File | Role / Usage | Origin | License | Skeleton & Animations |
|---|---|---|---|---|
| `Soldier.glb` | Male Operator (`male-operator`) & tactical base clips | [Three.js Official GLTF Examples](https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Soldier.glb) | **MIT License** | Mixamo (`mixamorig:*`), clips: `Idle`, `Walk`, `Run`, `TPose` |
| `Michelle.glb` | Female Sentinel (`female-sentinel`) | [Three.js Official GLTF Examples](https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Michelle.glb) | **MIT License** | Mixamo (`mixamorig:*`), clips: `SambaDance`, `TPose` + cross-bound Mixamo locomotion clips from `Soldier.glb` / `Xbot.glb` |
| `Xbot.glb` | Hostile Outpost Squad Units & Shared Locomotion/Emote Library | [Three.js Official GLTF Examples](https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/Xbot.glb) | **MIT License** | Mixamo (`mixamorig:*`), clips: `idle`, `walk`, `run`, `agree`, `headShake`, `sad_pose`, `sneak_pose` |

## 2. Fonts & UI Iconography

- **Chakra Petch** & **Share Tech Mono** via `@fontsource/chakra-petch` and `@fontsource/share-tech-mono` (**SIL Open Font License 1.1**).
- **Lucide Icons** via `lucide-react` (**ISC License**).

## 3. Procedural Sound Engine

- **Web Audio API Synthesizer (`client/src/utils/audio3d.js`):** Real-time synthesized gunshots, footsteps, reload latches, hitmarkers, AI clearance tones, and victory/defeat cues. No copyrighted audio files are bundled.

## 4. Documented Temporary Procedural 3D Replacements (Section 22 Compliance)

Dedicated photorealistic GLTF prop packs for urban ruins, heavy vehicles, and firearm models are not yet bundled in `client/public/assets/models/`. The following environment & equipment meshes currently use clean procedural Three.js PBR geometries with Rapier physics colliders (`WorldEnvironment.jsx`, `CharacterModel.jsx`) as clearly documented functional placeholders:

- Primary/Secondary Tactical Firearms (`MK-18 Assault Carbine`, `Vector Tactical SMG`, `M24 Marksman Rifle`, `P226 Sidearm`) attached to `mixamorig:RightHand` bone socket.
- Sector Zero Outpost architectural structures (concrete urban barracks, climbable ramp, restricted bunker & sliding blast door, creek bridge, industrial silos, sandbag barricades, supply crates, pine forest clusters).
