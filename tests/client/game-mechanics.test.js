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
import { MAP_OBSTACLES_2D, MAP_TREES_2D, WORLD_TASKS_2D } from "../../client/src/game2d/worldData2d.js";

describe("AI Arena 2D Armory, Map World Data, Modes & Missions", () => {
  it("provides male and female playable 2D operator archetypes", () => {
    expect(CHARACTER_ARCHETYPES).toHaveLength(2);
    const male = archetypeById("male-operator");
    const female = archetypeById("female-sentinel");
    expect(male.gender).toBe("Male");
    expect(female.gender).toBe("Female");
  });

  it("includes balanced non-pay-to-win loadout gear and starter items at 0 credits", () => {
    expect(weaponById("weapon-mk18").priceCredits).toBe(0);
    expect(armorById("armor-kevlar-1").priceCredits).toBe(0);
    expect(outfitById("outfit-olive-recon").priceCredits).toBe(0);
    expect(WEAPON_CATALOG.length).toBeGreaterThanOrEqual(4);
    expect(ARMOR_CATALOG.length).toBeGreaterThanOrEqual(2);
    expect(OUTFIT_CATALOG.length).toBeGreaterThanOrEqual(3);
  });

  it("defines 2D Sector Zero world obstacles, trees, protected task stations, and all six modes", () => {
    expect(WORLD_TASKS_2D.length).toBeGreaterThanOrEqual(8);
    expect(MAP_OBSTACLES_2D.some((o) => o.requiresUnlock === "bunker-door")).toBe(true);
    expect(MAP_TREES_2D.length).toBeGreaterThanOrEqual(10);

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
  });
});
