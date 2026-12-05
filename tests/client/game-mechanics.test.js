import { describe, expect, it } from "vitest";
import {
  ARMOR_CATALOG,
  CHARACTER_ARCHETYPES,
  GAME_MODES,
  MISSIONS_OPS,
  OUTFIT_CATALOG,
  WEAPON_CATALOG,
  archetypeById,
  armorById,
  outfitById,
  weaponById,
} from "../../client/src/data/armory.js";

describe("AI Arena 3D Armory, Modes & Mission Definitions", () => {
  it("provides male and female rigged operator archetypes pointing to bundled GLB models", () => {
    expect(CHARACTER_ARCHETYPES).toHaveLength(2);
    const male = archetypeById("male-operator");
    const female = archetypeById("female-sentinel");
    expect(male.gender).toBe("Male");
    expect(male.modelUrl).toBe("/assets/models/Soldier.glb");
    expect(female.gender).toBe("Female");
    expect(female.modelUrl).toBe("/assets/models/Michelle.glb");
  });

  it("includes balanced non-pay-to-win loadout gear and starter items at 0 credits", () => {
    expect(weaponById("weapon-mk18").priceCredits).toBe(0);
    expect(armorById("armor-kevlar-1").priceCredits).toBe(0);
    expect(outfitById("outfit-olive-recon").priceCredits).toBe(0);
    expect(WEAPON_CATALOG.length).toBeGreaterThanOrEqual(4);
    expect(ARMOR_CATALOG.length).toBeGreaterThanOrEqual(2);
    expect(OUTFIT_CATALOG.length).toBeGreaterThanOrEqual(3);
  });

  it("defines all six required game modes and structured operations", () => {
    const ids = GAME_MODES.map((m) => m.id);
    expect(ids).toEqual([
      "solo-survival",
      "training-ground",
      "battle-royale",
      "squad",
      "ranked",
      "mission",
    ]);
    expect(MISSIONS_OPS.length).toBeGreaterThanOrEqual(3);
    for (const op of MISSIONS_OPS) {
      expect(op.tasksRequired.length).toBeGreaterThan(0);
      expect(op.rewardXp).toBeGreaterThan(0);
    }
  });
});
