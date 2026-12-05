export const MAP_WIDTH = 2200;
export const MAP_HEIGHT = 1600;

export const WORLD_TASKS_2D = [
  {
    id: "crate-alpha",
    taskType: "unlock_supply_crate",
    label: "Supply Crate Alpha",
    x: 840,
    y: 650,
    rewardHint: "+45 Rifle Ammo & +35 Shield",
    color: "#D99B26",
  },
  {
    id: "tactical-jeep",
    taskType: "unlock_vehicle",
    label: "Disabled Recon 4x4",
    x: 1310,
    y: 920,
    rewardHint: "Vehicle Comms & +60 Credits",
    color: "#38BDF8",
  },
  {
    id: "armory-station",
    taskType: "obtain_equipment",
    label: "Garage Armory Locker",
    x: 690,
    y: 960,
    rewardHint: "Equip Field Marksman Rifle",
    color: "#588157",
  },
  {
    id: "bunker-door",
    taskType: "enter_restricted_building",
    label: "Restricted Brick Hall Door",
    x: 1470,
    y: 530,
    rewardHint: "Open Restricted Intel Vault",
    color: "#C43C3C",
  },
  {
    id: "mission-terminal",
    taskType: "access_mission_terminal",
    label: "Outpost Mission Terminal",
    x: 1020,
    y: 440,
    rewardHint: "Recon Telemetry & +45 XP",
    color: "#38BDF8",
  },
  {
    id: "repair-bench",
    taskType: "repair_equipment",
    label: "Field Armor Bench",
    x: 1210,
    y: 1120,
    rewardHint: "Full Shield & Armor Restore",
    color: "#588157",
  },
  {
    id: "intel-vault",
    taskType: "access_intel",
    label: "Classified Intel Terminal",
    x: 1470,
    y: 380,
    rewardHint: "Intel Dossier (+80 Credits)",
    color: "#38BDF8",
  },
  {
    id: "upgrade-console",
    taskType: "upgrade_equipment",
    label: "Training Range Console",
    x: 620,
    y: 450,
    rewardHint: "+35% Weapon Precision Boost",
    color: "#D99B26",
  },
  {
    id: "extraction-pad",
    taskType: "unlock_extraction",
    label: "Extraction Helipad Beacon",
    x: 1100,
    y: 1420,
    rewardHint: "Authorize Tactical Extraction",
    color: "#EAB308",
  },
];

// Solid rectangular walls, brick buildings, garages, fuel tanks, and sandbags
export const MAP_OBSTACLES_2D = [
  // West Brick Garage Building (with eastern doorway)
  { id: "gar-w", x: 560, y: 740, w: 28, h: 240, color: "#7B4535", border: "#3B241C", label: "Brick Garage" },
  { id: "gar-n", x: 560, y: 740, w: 180, h: 28, color: "#7B4535", border: "#3B241C" },
  { id: "gar-s", x: 560, y: 952, w: 180, h: 28, color: "#7B4535", border: "#3B241C" },
  { id: "gar-e1", x: 712, y: 740, w: 28, h: 75, color: "#2B6A8E", border: "#163B50" },
  { id: "gar-e2", x: 712, y: 905, w: 28, h: 75, color: "#2B6A8E", border: "#163B50" },

  // East Restricted Red-Brick Bunker (Blast Door spans x=1430..1510, y=500)
  { id: "bnk-w", x: 1350, y: 310, w: 28, h: 210, color: "#7B4535", border: "#3B241C" },
  { id: "bnk-e", x: 1570, y: 310, w: 28, h: 210, color: "#7B4535", border: "#3B241C" },
  { id: "bnk-n", x: 1350, y: 310, w: 248, h: 28, color: "#7B4535", border: "#3B241C", label: "Restricted Hall" },
  { id: "bnk-sw", x: 1350, y: 492, w: 80, h: 28, color: "#7B4535", border: "#3B241C" },
  { id: "bnk-se", x: 1510, y: 492, w: 88, h: 28, color: "#7B4535", border: "#3B241C" },
  { id: "bunker-blast-door", x: 1430, y: 494, w: 80, h: 24, color: "#8E2D2D", border: "#EF4444", requiresUnlock: "bunker-door" },

  // Training Ground Compound (North-West)
  { id: "trg-w", x: 470, y: 290, w: 22, h: 220, color: "#3F4A3C", border: "#222920" },
  { id: "trg-e", x: 760, y: 290, w: 22, h: 220, color: "#3F4A3C", border: "#222920" },
  { id: "trg-sb1", x: 540, y: 390, w: 72, h: 18, color: "#7C6E58", border: "#443B2E" },
  { id: "trg-sb2", x: 645, y: 350, w: 72, h: 18, color: "#7C6E58", border: "#443B2E" },

  // Disabled 4x4 Tactical Vehicle (East Midground)
  { id: "veh-jeep", x: 1265, y: 845, w: 92, h: 52, color: "#445243", border: "#1D241C", label: "Recon 4x4" },

  // Industrial Containers & Courtyard Cover
  { id: "cont-1", x: 1380, y: 990, w: 120, h: 48, color: "#2B6A8E", border: "#14374D" },
  { id: "cont-2", x: 1530, y: 1080, w: 48, h: 120, color: "#7D522D", border: "#422A15" },
  { id: "sb-center-1", x: 960, y: 740, w: 85, h: 20, color: "#7C6E58", border: "#443B2E" },
  { id: "sb-center-2", x: 1170, y: 720, w: 20, h: 85, color: "#7C6E58", border: "#443B2E" },
  { id: "sb-south", x: 950, y: 1020, w: 95, h: 22, color: "#7C6E58", border: "#443B2E" },

  // Creek Ravine Left & Right Water Barriers (Leaving Bridge x=1010..1190 walkable!)
  { id: "creek-w", x: 0, y: 1230, w: 1010, h: 80, color: "#1B3B4D", border: "#2B566E" },
  { id: "creek-e", x: 1190, y: 1230, w: 1010, h: 80, color: "#1B3B4D", border: "#2B566E" },
];

export const MAP_TREES_2D = [
  [260, 260], [340, 560], [280, 920], [310, 1140], [1840, 280],
  [1890, 620], [1820, 960], [1760, 1150], [880, 210], [1220, 200],
  [440, 1420], [1710, 1410], [220, 1450], [1980, 1430],
];
