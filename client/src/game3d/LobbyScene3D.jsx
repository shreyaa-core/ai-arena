import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, Sky } from "@react-three/drei";
import * as THREE from "three";
import { outfitById } from "../data/armory.js";
import { CharacterModel } from "./CharacterModel.jsx";
import { getAsphaltTexture, getBrickTexture, getCorrugatedDoorTexture } from "./textures3d.js";

function AlleyLandingStage({ loadout }) {
  const opRef = useRef(null);
  const outfit = outfitById(loadout.outfitId);

  const brickTex = useMemo(() => getBrickTexture(5, 2), []);
  const asphaltTex = useMemo(() => getAsphaltTexture(2, 12), []);
  const blueDoorTex = useMemo(() => getCorrugatedDoorTexture("#2B6A8E"), []);

  useFrame((state) => {
    if (opRef.current) {
      // Subtle ready-stance breathing shift while aiming down the sunlit brick alley
      opRef.current.rotation.y = Math.PI + Math.sin(state.clock.elapsedTime * 0.45) * 0.05;
    }
  });

  return (
    <>
      <color attach="background" args={["#89AEC9"]} />
      <fog attach="fog" args={["#9BB6C9", 18, 70]} />
      <Sky sunPosition={[45, 38, -25]} turbidity={5} rayleigh={1.1} />

      <ambientLight intensity={0.62} color="#E2E8F0" />
      <hemisphereLight args={["#BAE6FD", "#3E4B35", 0.7]} />
      <directionalLight position={[28, 42, -18]} intensity={2.1} castShadow shadow-mapSize={[1024, 1024]} color="#FFFDF2" />

      {/* Cracked Asphalt Street Alley */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[14, 56]} />
        <meshStandardMaterial color={asphaltTex ? "#FFFFFF" : "#2E333B"} map={asphaltTex} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -10]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#3B4933" roughness={0.95} />
      </mesh>

      {/* Left Brick Garage Row with Blue Metal Doors */}
      <group position={[-5.4, 0, -12]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 3.8, 34]} />
          <meshStandardMaterial color="#FFFFFF" map={brickTex} roughness={0.86} />
        </mesh>
        {[-10, -2, 6].map((dz, i) => (
          <mesh key={i} position={[1.14, 1.35, dz]} castShadow>
            <boxGeometry args={[0.1, 2.5, 3.8]} />
            <meshStandardMaterial color="#FFFFFF" map={blueDoorTex} metalness={0.4} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Right Brick Warehouse Row with Blue Doors & Tactical Debris Crates */}
      <group position={[5.4, 0, -12]}>
        <mesh position={[0, 1.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 3.8, 34]} />
          <meshStandardMaterial color="#FFFFFF" map={brickTex} roughness={0.86} />
        </mesh>
        {[-8, 2, 10].map((dz, i) => (
          <mesh key={i} position={[-1.14, 1.35, dz]} castShadow>
            <boxGeometry args={[0.1, 2.5, 3.8]} />
            <meshStandardMaterial color="#FFFFFF" map={blueDoorTex} metalness={0.4} roughness={0.55} />
          </mesh>
        ))}
      </group>

      {/* Foreground Tactical Sandbag & Cover Crates */}
      <mesh position={[2.8, 0.52, -3.2]} rotation={[0, -0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 1.04, 1.3]} />
        <meshStandardMaterial color="#3F4A3C" roughness={0.85} />
      </mesh>
      <mesh position={[2.1, 0.42, -5.0]} rotation={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.84, 1.1]} />
        <meshStandardMaterial color="#2D343E" roughness={0.82} />
      </mesh>

      {/* Distant Outpost Tower & Pine Trees Rising Behind Garages */}
      <mesh position={[-1.8, 5.2, -32]} castShadow>
        <boxGeometry args={[6.5, 10.4, 5.5]} />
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

      {/* Over-the-Shoulder Armed 3D Operator Wearing Backpack, Helmet & Rifle */}
      <group ref={opRef} position={[-0.55, 0.0, 0.8]} rotation={[0, Math.PI, 0]}>
        <CharacterModel
          archetype={loadout.characterArchetype}
          animState="walk"
          outfitHex={outfit.primaryHex}
          accentHex={outfit.accentHex}
          weaponId={loadout.primaryWeaponId}
          isAiming={true}
        />
      </group>
    </>
  );
}

export function LobbyScene3D({ loadout, graphicsPreset = "high" }) {
  const dpr = graphicsPreset === "low" ? [0.75, 1] : graphicsPreset === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <div className="absolute inset-0">
      <Canvas shadows={graphicsPreset !== "low"} dpr={dpr} gl={{ antialias: graphicsPreset !== "low" }}>
        <PerspectiveCamera makeDefault position={[0.25, 1.58, 3.35]} fov={46} />
        <Suspense fallback={null}>
          <AlleyLandingStage loadout={loadout} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={2.2}
          maxDistance={6.5}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.54}
          target={[-0.25, 1.15, -0.6]}
        />
      </Canvas>
    </div>
  );
}
