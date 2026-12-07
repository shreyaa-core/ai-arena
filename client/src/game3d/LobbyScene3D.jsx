import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera, Sky } from "@react-three/drei";
import { outfitById } from "../data/armory.js";
import { CharacterModel } from "./CharacterModel.jsx";
import { getAsphaltTexture, getBrickTexture, getCorrugatedDoorTexture } from "./textures3d.js";

function AlleyLandingStage({ loadout }) {
  const opRef = useRef(null);
  const outfit = outfitById(loadout.outfitId);

  const brickTex = useMemo(() => getBrickTexture(6, 2), []);
  const asphaltTex = useMemo(() => getAsphaltTexture(2, 12), []);
  const blueDoorTex = useMemo(() => getCorrugatedDoorTexture("#2B6A8E"), []);

  useFrame((state) => {
    if (opRef.current) {
      // Subtle hero idle turn while facing the lobby camera in 3/4 stance
      opRef.current.rotation.y = 0.28 + Math.sin(state.clock.elapsedTime * 0.5) * 0.08;
    }
  });

  const wingmanArch = loadout.characterArchetype === "male-operator" ? "female-sentinel" : "male-operator";

  return (
    <>
      <color attach="background" args={["#95B8D1"]} />
      <fog attach="fog" args={["#A8C2D6", 20, 72]} />
      <Sky sunPosition={[35, 34, 42]} turbidity={4.5} rayleigh={1.1} />

      {/* 3-Point Hero Lighting: Sun Key + Warm Rim + Camera Front Fill so Operator is crisp head-to-toe */}
      <ambientLight intensity={0.75} color="#E2E8F0" />
      <hemisphereLight args={["#BAE6FD", "#4A5240", 0.78]} />
      <directionalLight position={[18, 28, 22]} intensity={2.1} castShadow shadow-mapSize={[1024, 1024]} color="#FFFDF5" />
      <spotLight position={[-3.5, 4.2, 4.5]} intensity={1.9} angle={0.6} penumbra={0.65} color="#FDE68A" />

      {/* Cracked Asphalt Street Alley */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[14, 56]} />
        <meshStandardMaterial color={asphaltTex ? "#FFFFFF" : "#2E333B"} map={asphaltTex} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -10]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#3B4933" roughness={0.95} />
      </mesh>

      {/* Left Brick Garage Row with Concrete Parapet & Blue Doors */}
      <group position={[-6.0, 0, -12]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 3.8, 34]} />
          <meshStandardMaterial color="#FFFFFF" map={brickTex} roughness={0.86} />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <boxGeometry args={[2.4, 0.22, 34.2]} />
          <meshStandardMaterial color="#4B525C" roughness={0.8} />
        </mesh>
        {[-10, -2, 6].map((dz, i) => (
          <mesh key={i} position={[1.14, 1.35, dz]} castShadow>
            <boxGeometry args={[0.1, 2.5, 3.8]} />
            <meshStandardMaterial color="#FFFFFF" map={blueDoorTex} metalness={0.4} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Right Brick Warehouse Row with Concrete Parapet & Blue Doors */}
      <group position={[6.0, 0, -12]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 3.8, 34]} />
          <meshStandardMaterial color="#FFFFFF" map={brickTex} roughness={0.86} />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <boxGeometry args={[2.4, 0.22, 34.2]} />
          <meshStandardMaterial color="#4B525C" roughness={0.8} />
        </mesh>
        {[-8, 2, 10].map((dz, i) => (
          <mesh key={i} position={[-1.14, 1.35, dz]} castShadow>
            <boxGeometry args={[0.1, 2.5, 3.8]} />
            <meshStandardMaterial color="#FFFFFF" map={blueDoorTex} metalness={0.4} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Parked Tactical 4x4 Recon Vehicle in Midground Right */}
      <group position={[2.8, 0, -8.5]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 0.85, 4.1]} />
          <meshStandardMaterial color="#445243" roughness={0.65} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.35, -0.25]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.7, 2.0]} />
          <meshStandardMaterial color="#303842" roughness={0.5} metalness={0.45} />
        </mesh>
        {[[-1.0, 1.3], [1.0, 1.3], [-1.0, -1.3], [1.0, -1.3]].map(([wx, wz], idx) => (
          <mesh key={idx} position={[wx, 0.36, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.28, 14]} />
            <meshStandardMaterial color="#14171C" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Distant Outpost Brick Building & Pine Trees */}
      <mesh position={[-1.5, 4.8, -30]} castShadow>
        <boxGeometry args={[8.5, 9.6, 6.0]} />
        <meshStandardMaterial color="#FFFFFF" map={brickTex} roughness={0.88} />
      </mesh>
      {[[-10, -24], [-8, -16], [9, -22], [11, -14], [4, -30], [-6, -34]].map(([tx, tz], i) => (
        <group key={i} position={[tx, 0, tz]}>
          <mesh position={[0, 3.5, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.38, 7, 7]} />
            <meshStandardMaterial color="#4A3525" />
          </mesh>
          <mesh position={[0, 8.2, 0]} castShadow>
            <coneGeometry args={[2.0, 5.2, 8]} />
            <meshStandardMaterial color="#2D452C" />
          </mesh>
        </group>
      ))}

      {/* Primary Hero Operator — Framed Full Head-to-Toe Above Bottom UI Controls */}
      <group ref={opRef} position={[-0.45, 0.0, 0.15]}>
        <CharacterModel
          archetype={loadout.characterArchetype}
          animState="idle"
          skinTone={loadout.skinTone}
          outfitHex={outfit.primaryHex}
          accentHex={outfit.accentHex}
          weaponId={loadout.primaryWeaponId}
        />
      </group>

      {/* Wingman Operator Standing Overwatch in Background Left */}
      <group position={[-2.35, 0.0, -3.2]} rotation={[0, 0.35, 0]}>
        <CharacterModel
          archetype={wingmanArch}
          animState="idle"
          outfitHex="#202630"
          accentHex="#D99B26"
          weaponId="weapon-vector"
        />
      </group>

      <ContactShadows position={[0, 0.01, 0]} opacity={0.55} scale={12} blur={1.6} far={4} />
    </>
  );
}

export function LobbyScene3D({ loadout, graphicsPreset = "high" }) {
  const dpr = graphicsPreset === "low" ? [0.75, 1] : graphicsPreset === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <div className="absolute inset-0">
      <Canvas shadows={graphicsPreset !== "low"} dpr={dpr} gl={{ antialias: graphicsPreset !== "low" }}>
        <PerspectiveCamera makeDefault position={[0.25, 1.38, 4.55]} fov={44} />
        <Suspense fallback={null}>
          <AlleyLandingStage loadout={loadout} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={2.5}
          maxDistance={6.8}
          minPolarAngle={Math.PI * 0.26}
          maxPolarAngle={Math.PI * 0.52}
          target={[-0.25, 0.92, -0.3]}
        />
      </Canvas>
    </div>
  );
}
