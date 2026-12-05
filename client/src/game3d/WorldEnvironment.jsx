import { useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";

export const WORLD_TASKS = [
  {
    id: "crate-alpha",
    taskType: "unlock_supply_crate",
    label: "Supply Crate Alpha",
    pos: [-16, 0.55, -14],
    rewardHint: "+30 Rifle Ammo & +35 Shield",
    color: "#D99B26",
  },
  {
    id: "crate-bravo",
    taskType: "unlock_supply_crate",
    label: "Supply Crate Bravo",
    pos: [24, 0.55, 18],
    rewardHint: "+40 Ammo & +30 HP",
    color: "#D99B26",
  },
  {
    id: "armory-station",
    taskType: "obtain_equipment",
    label: "Outpost Armory Locker",
    pos: [-26, 1.0, 14],
    rewardHint: "Equip Field Marksman / SMG",
    color: "#588157",
  },
  {
    id: "bunker-door",
    taskType: "enter_restricted_building",
    label: "Restricted Bunker Blast Door",
    pos: [24, 1.4, -22],
    rewardHint: "Open Restricted Intel Vault",
    color: "#C43C3C",
  },
  {
    id: "mission-terminal",
    taskType: "access_mission_terminal",
    label: "Tactical Mission Terminal",
    pos: [-6, 1.0, -28],
    rewardHint: "Recon Telemetry & +45 XP",
    color: "#38BDF8",
  },
  {
    id: "repair-bench",
    taskType: "repair_equipment",
    label: "Armor Repair Station",
    pos: [8, 0.9, 28],
    rewardHint: "Full Shield & Armor Restore",
    color: "#588157",
  },
  {
    id: "intel-vault",
    taskType: "access_intel",
    label: "Classified Intel Server",
    pos: [24, 1.0, -30],
    rewardHint: "Intel Dossier (+80 Credits)",
    color: "#38BDF8",
  },
  {
    id: "upgrade-console",
    taskType: "upgrade_equipment",
    label: "Ballistics Calibration Bench",
    pos: [-30, 0.9, -28],
    rewardHint: "+35% Weapon Precision Boost",
    color: "#D99B26",
  },
  {
    id: "extraction-pad",
    taskType: "unlock_extraction",
    label: "Extraction Helipad Beacon",
    pos: [0, 0.8, 46],
    rewardHint: "Authorize Tactical Extraction",
    color: "#EAB308",
  },
];

function StaticBox({ pos, size, color = "#2A313B", roughness = 0.85, metalness = 0.15 }) {
  return (
    <RigidBody type="fixed" position={pos} colliders="cuboid">
      <mesh castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
    </RigidBody>
  );
}

/**
 * Sector Zero: Explorable 3D Outpost & Military Training Compound.
 * Includes concrete urban buildings with interior spaces & climbable roof ramps,
 * industrial silos, steel bunker blast door, bridge over creek ravine, and pine forest cover.
 */
export function WorldEnvironment({ unlockedTaskIds = [], graphicsPreset = "high" }) {
  const bunkerOpen = unlockedTaskIds.includes("bunker-door");

  const trees = useMemo(
    () => [
      [-48, -42], [-56, -18], [-52, 8], [-46, 36], [-62, -52],
      [48, -44], [54, -14], [52, 22], [44, 42], [60, 48],
      [-28, -56], [12, -54], [38, -56], [-34, 52], [32, 54],
      [-64, 24], [64, -30], [66, 8], [-66, -4],
    ],
    [],
  );

  return (
    <group>
      {/* Ground Terrain & Perimeter World Floor */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[95, 0.5, 95]} position={[0, -0.5, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[190, 190]} />
          <meshStandardMaterial color="#252E24" roughness={0.95} />
        </mesh>
      </RigidBody>

      {/* Asphalt Road & Bridge Corridor (Central North-South & East-West Axis) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <planeGeometry args={[9, 130]} />
        <meshStandardMaterial color="#1F242B" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 4]} receiveShadow>
        <planeGeometry args={[120, 8]} />
        <meshStandardMaterial color="#1F242B" roughness={0.9} />
      </mesh>

      {/* Creek Trench + Walkable Tactical Bridge on South Approach */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 34]} receiveShadow>
        <planeGeometry args={[160, 7]} />
        <meshStandardMaterial color="#192B36" roughness={0.25} metalness={0.4} />
      </mesh>
      <StaticBox pos={[0, 0.25, 34]} size={[11, 0.5, 9]} color="#3A424E" />
      <StaticBox pos={[-5.2, 0.85, 34]} size={[0.5, 0.8, 9]} color="#4B5563" />
      <StaticBox pos={[5.2, 0.85, 34]} size={[0.5, 0.8, 9]} color="#4B5563" />

      {/* Extraction Helipad (South Plaza) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 48]} receiveShadow>
        <cylinderGeometry args={[8.5, 8.5, 0.05, 32]} />
        <meshStandardMaterial color="#2A313C" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 48]}>
        <ringGeometry args={[6.4, 7.0, 32]} />
        <meshStandardMaterial color="#D99B26" roughness={0.6} />
      </mesh>

      {/* Urban Building A (West Barracks — Enterable with Roof Access Ramp) */}
      <group position={[-22, 0, -4]}>
        <StaticBox pos={[-5.5, 2.2, 0]} size={[0.6, 4.4, 12]} color="#353D47" />
        <StaticBox pos={[5.5, 2.2, -3.5]} size={[0.6, 4.4, 5]} color="#353D47" />
        <StaticBox pos={[5.5, 2.2, 3.5]} size={[0.6, 4.4, 5]} color="#353D47" />
        <StaticBox pos={[0, 2.2, -6]} size={[11.6, 4.4, 0.6]} color="#353D47" />
        <StaticBox pos={[0, 2.2, 6]} size={[11.6, 4.4, 0.6]} color="#353D47" />
        <StaticBox pos={[0, 4.5, 0]} size={[12, 0.4, 12.6]} color="#2A3038" />
        {/* Climbable tactical ramp to roof deck */}
        <RigidBody type="fixed" position={[0, 2.25, 9.8]} rotation={[0.48, 0, 0]} colliders="cuboid">
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.35, 9.6]} />
            <meshStandardMaterial color="#454E59" roughness={0.85} />
          </mesh>
        </RigidBody>
      </group>

      {/* Military Training Ground Compound (North-West Sector) */}
      <group position={[-26, 0, -28]}>
        <StaticBox pos={[-10, 1.4, 0]} size={[0.6, 2.8, 16]} color="#3F4A3C" />
        <StaticBox pos={[10, 1.4, 0]} size={[0.6, 2.8, 16]} color="#3F4A3C" />
        <StaticBox pos={[0, 0.65, -4]} size={[4, 1.3, 0.8]} color="#7C6E58" />
        <StaticBox pos={[-5, 0.65, -1]} size={[3.2, 1.3, 0.8]} color="#7C6E58" />
        {/* Shooting range steel targets */}
        {[-6, 0, 6].map((tx, i) => (
          <StaticBox key={i} pos={[tx, 1.1, -9]} size={[0.9, 1.8, 0.25]} color="#C87E2A" metalness={0.6} />
        ))}
      </group>

      {/* Restricted Concrete Bunker & Lockable Blast Door (North-East Sector) */}
      <group position={[24, 0, -28]}>
        <StaticBox pos={[-6, 2.1, 0]} size={[0.8, 4.2, 12]} color="#29303A" />
        <StaticBox pos={[6, 2.1, 0]} size={[0.8, 4.2, 12]} color="#29303A" />
        <StaticBox pos={[0, 2.1, -6]} size={[12.8, 4.2, 0.8]} color="#29303A" />
        <StaticBox pos={[-4.2, 2.1, 6]} size={[4.2, 4.2, 0.8]} color="#29303A" />
        <StaticBox pos={[4.2, 2.1, 6]} size={[4.2, 4.2, 0.8]} color="#29303A" />
        <StaticBox pos={[0, 4.3, 0]} size={[13.2, 0.5, 13.2]} color="#1E242C" />
        {/* Blast Door physically blocks entry until AI Challenge is passed */}
        {!bunkerOpen && (
          <StaticBox pos={[0, 1.9, 6]} size={[4.2, 3.8, 0.5]} color="#8C3333" metalness={0.55} />
        )}
      </group>

      {/* Industrial Fuel Tanks & Shipping Containers (South-East Sector) */}
      <StaticBox pos={[24, 1.4, 12]} size={[6.2, 2.8, 2.6]} color="#3F4A3C" />
      <StaticBox pos={[31, 1.4, 21]} size={[2.6, 2.8, 6.2]} color="#7D522D" />
      <RigidBody type="fixed" position={[16, 2.4, 14]} colliders="hull">
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[2.2, 2.2, 4.8, 16]} />
          <meshStandardMaterial color="#4B5563" metalness={0.45} roughness={0.65} />
        </mesh>
      </RigidBody>

      {/* Courtyard Tactical Sandbag & Crate Cover Objects */}
      <StaticBox pos={[-6, 0.65, -8]} size={[3.6, 1.3, 0.9]} color="#6E6350" />
      <StaticBox pos={[7, 0.65, -6]} size={[0.9, 1.3, 3.8]} color="#6E6350" />
      <StaticBox pos={[-8, 0.65, 12]} size={[3.8, 1.3, 0.9]} color="#6E6350" />
      <StaticBox pos={[9, 0.8, 10]} size={[2.2, 1.6, 2.2]} color="#434C59" />

      {/* Outer Containment Concrete Perimeter Walls */}
      <StaticBox pos={[0, 3, -84]} size={[170, 6, 2]} color="#232932" />
      <StaticBox pos={[0, 3, 84]} size={[170, 6, 2]} color="#232932" />
      <StaticBox pos={[-84, 3, 0]} size={[2, 6, 170]} color="#232932" />
      <StaticBox pos={[84, 3, 0]} size={[2, 6, 170]} color="#232932" />

      {/* Pine Forest Cover Clusters */}
      {trees.map(([tx, tz], idx) => (
        <RigidBody key={idx} type="fixed" position={[tx, 0, tz]} colliders={false}>
          <CuboidCollider args={[0.45, 2.4, 0.45]} position={[0, 2.4, 0]} />
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.44, 3.6, 8]} />
            <meshStandardMaterial color="#4A3525" roughness={0.9} />
          </mesh>
          <mesh position={[0, 4.8, 0]} castShadow>
            <coneGeometry args={[2.1, 4.4, 8]} />
            <meshStandardMaterial color="#273B29" roughness={0.9} />
          </mesh>
          {graphicsPreset !== "low" && (
            <mesh position={[0, 6.7, 0]} castShadow>
              <coneGeometry args={[1.45, 3.2, 8]} />
              <meshStandardMaterial color="#2E4630" roughness={0.9} />
            </mesh>
          )}
        </RigidBody>
      ))}

      {/* Interactive Gameplay Task Stations */}
      {WORLD_TASKS.map((task) => {
        const unlocked = unlockedTaskIds.includes(task.id);
        return (
          <group key={task.id} position={task.pos}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.35, 1.0, 1.35]} />
              <meshStandardMaterial
                color={unlocked ? "#3F4A3C" : "#1E252E"}
                metalness={0.5}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[0.45, 0.25, 0.45]} />
              <meshStandardMaterial
                color={unlocked ? "#4ADE80" : task.color}
                emissive={unlocked ? "#22C55E" : task.color}
                emissiveIntensity={unlocked ? 0.4 : 0.65}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
