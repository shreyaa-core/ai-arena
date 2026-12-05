import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { outfitById } from "../data/armory.js";
import { CharacterModel } from "./CharacterModel.jsx";

function HangarStage({ loadout }) {
  const rigRef = useRef(null);
  const outfit = outfitById(loadout.outfitId);

  useFrame((state) => {
    if (rigRef.current) {
      // Subtle operator weight shift on hangar turntable
      rigRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.18;
    }
  });

  return (
    <>
      <color attach="background" args={["#0D1014"]} />
      <fog attach="fog" args={["#0D1014", 9, 28]} />

      <ambientLight intensity={0.45} color="#B8C4D4" />
      <directionalLight
        position={[4, 7, 5]}
        intensity={1.65}
        castShadow
        shadow-mapSize={[1024, 1024]}
        color="#F8FAFC"
      />
      <spotLight position={[-4, 5, 2]} intensity={1.8} angle={0.55} penumbra={0.6} color="#D99B26" />
      <pointLight position={[0, 3.2, -3]} intensity={1.1} color="#5D7466" />

      {/* Hangar Concrete Platform & Tactical Structural Props */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial color="#171C23" roughness={0.88} metalness={0.12} />
      </mesh>

      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.8, 0.08, 24]} />
        <meshStandardMaterial color="#232A34" roughness={0.7} metalness={0.35} />
      </mesh>

      {/* Military Bunker Pillars & Supply Crates */}
      {[-4.2, 4.2].map((px) => (
        <mesh key={px} position={[px, 2.5, -5.5]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 5, 0.9]} />
          <meshStandardMaterial color="#1E252E" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[-2.6, 0.48, -2.8]} rotation={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.96, 1.1]} />
        <meshStandardMaterial color="#3F4A3C" roughness={0.75} />
      </mesh>
      <mesh position={[2.8, 0.4, -3.1]} rotation={[0, -0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.35, 0.8, 0.95]} />
        <meshStandardMaterial color="#2A323D" roughness={0.78} />
      </mesh>

      {/* Interactive Realistic 3D Human Operator */}
      <group ref={rigRef} position={[0, 0.08, 0]}>
        <CharacterModel
          archetype={loadout.characterArchetype}
          animState="idle"
          outfitHex={outfit.primaryHex}
          accentHex={outfit.accentHex}
          weaponId={loadout.primaryWeaponId}
        />
      </group>

      <ContactShadows position={[0, 0.09, 0]} opacity={0.65} scale={8} blur={1.8} far={4} />
    </>
  );
}

export function LobbyScene3D({ loadout, graphicsPreset = "high" }) {
  const dpr = graphicsPreset === "low" ? [0.75, 1] : graphicsPreset === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <div className="absolute inset-0">
      <Canvas shadows dpr={dpr} gl={{ antialias: graphicsPreset !== "low" }}>
        <PerspectiveCamera makeDefault position={[0.4, 1.55, 4.1]} fov={40} />
        <Suspense fallback={null}>
          <HangarStage loadout={loadout} />
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={2.6}
          maxDistance={6.0}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.52}
          target={[0, 1.05, 0]}
        />
      </Canvas>
    </div>
  );
}
