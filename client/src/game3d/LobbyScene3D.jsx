import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { outfitById } from "../data/armory.js";
import { CharacterModel } from "./CharacterModel.jsx";

function makeBriefingWallTexture() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  if (!g) return null;

  const grad = g.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, "#102835");
  grad.addColorStop(0.5, "#194356");
  grad.addColorStop(1, "#0E2430");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);

  // Subtle horizontal scanlines & grid
  g.strokeStyle = "rgba(120, 210, 235, 0.14)";
  g.lineWidth = 1;
  for (let y = 0; y < 512; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(1024, y);
    g.stroke();
  }

  // Center holographic radar & emblem
  g.strokeStyle = "rgba(155, 235, 255, 0.42)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(512, 240, 125, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(512, 240, 78, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = "rgba(180, 240, 255, 0.72)";
  g.font = "bold 28px Chakra Petch, sans-serif";
  g.textAlign = "center";
  g.fillText("AI ARENA // TACTICAL BRIEFING", 512, 74);

  // Left & Right telemetry strips
  g.textAlign = "left";
  g.font = "16px monospace";
  g.fillStyle = "rgba(170, 230, 245, 0.55)";
  ["SECTOR: ZERO OUTPOST", "CLEARANCE: ACTIVE", "COMMS: SECURED", "UNIT: ALPHA"].forEach((txt, i) => {
    g.strokeRect(48, 120 + i * 68, 220, 44);
    g.fillText(txt, 62, 148 + i * 68);
  });

  ["PRIMARY: CARBINE", "ARMOR: PLATE CARRIER", "EXTRACTION: HELIPAD"].forEach((txt, i) => {
    g.strokeRect(745, 130 + i * 74, 230, 46);
    g.fillText(txt, 760, 158 + i * 74);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function HangarStage({ loadout }) {
  const rigRef = useRef(null);
  const outfit = outfitById(loadout.outfitId);
  const wallTex = useMemo(() => makeBriefingWallTexture(), []);

  useFrame((state) => {
    if (rigRef.current) {
      rigRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.32) * 0.14;
    }
  });

  const flankingArch = loadout.characterArchetype === "male-operator" ? "female-sentinel" : "male-operator";

  return (
    <>
      <color attach="background" args={["#0A1117"]} />
      <fog attach="fog" args={["#0A1117", 10, 30]} />

      <ambientLight intensity={0.5} color="#B8D4E3" />
      <directionalLight
        position={[3.5, 7, 5]}
        intensity={1.75}
        castShadow
        shadow-mapSize={[1024, 1024]}
        color="#F8FAFC"
      />
      <spotLight position={[-4, 5.5, 3]} intensity={1.7} angle={0.55} penumbra={0.6} color="#D99B26" />
      <pointLight position={[0, 3.0, -3.5]} intensity={1.8} color="#38BDF8" />

      {/* Illuminated Holographic War-Room Briefing Screen Behind Squad */}
      <mesh position={[0, 2.35, -4.4]}>
        <planeGeometry args={[9.6, 4.2]} />
        <meshBasicMaterial map={wallTex} color="#FFFFFF" />
      </mesh>
      <mesh position={[0, 2.35, -4.48]}>
        <boxGeometry args={[9.9, 4.5, 0.12]} />
        <meshStandardMaterial color="#182029" metalness={0.6} roughness={0.5} />
      </mesh>

      {/* Hangar Concrete Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial color="#151A21" roughness={0.84} metalness={0.18} />
      </mesh>

      {/* Military Crates & Gear Staging Props (Right Flank) */}
      <mesh position={[2.65, 0.42, -1.6]} rotation={[0, -0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 0.84, 0.95]} />
        <meshStandardMaterial color="#3F4A3C" roughness={0.78} />
      </mesh>
      <mesh position={[-2.75, 0.36, -1.9]} rotation={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.15, 0.72, 0.88]} />
        <meshStandardMaterial color="#252E38" roughness={0.8} />
      </mesh>

      {/* Squad Formation: Center Active Operator + Flanking Squadmates */}
      <group ref={rigRef} position={[0, 0.02, 0.35]}>
        <CharacterModel
          archetype={loadout.characterArchetype}
          animState="idle"
          outfitHex={outfit.primaryHex}
          accentHex={outfit.accentHex}
          weaponId={loadout.primaryWeaponId}
        />
      </group>

      <group position={[-1.48, 0.02, -0.6]} rotation={[0, 0.24, 0]}>
        <CharacterModel
          archetype={flankingArch}
          animState="idle"
          outfitHex="#202630"
          accentHex="#94A3B8"
          weaponId="weapon-vector"
        />
      </group>

      <group position={[1.52, 0.02, -0.7]} rotation={[0, -0.26, 0]}>
        <CharacterModel
          archetype="male-operator"
          animState="idle"
          outfitHex="#7A6A53"
          accentHex="#D99B26"
          weaponId="weapon-m24"
        />
      </group>

      <ContactShadows position={[0, 0.03, 0]} opacity={0.7} scale={10} blur={1.7} far={4} />
    </>
  );
}

export function LobbyScene3D({ loadout, graphicsPreset = "high" }) {
  const dpr = graphicsPreset === "low" ? [0.75, 1] : graphicsPreset === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <div className="absolute inset-0">
      <Canvas shadows dpr={dpr} gl={{ antialias: graphicsPreset !== "low" }}>
        <PerspectiveCamera makeDefault position={[0.15, 1.48, 4.4]} fov={39} />
        <Suspense fallback={null}>
          <HangarStage loadout={loadout} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={2.8}
          maxDistance={6.2}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.52}
          target={[0, 1.0, -0.2]}
        />
      </Canvas>
    </div>
  );
}
