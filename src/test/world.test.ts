import { beforeEach, describe, expect, it } from "vitest";
import { canCross, crossRegion, finishRegion, newWorld, readWorld, regionLevel, revealRegion } from "@/game/world";
import { createSlot, patchSlot, readSlot, writeSlot } from "@/game/saves";

describe("world discovery and first part", () => {
  beforeEach(() => localStorage.clear());
  it("shows only the village initially", () => {
    expect(newWorld().discovered).toEqual([0]); expect(newWorld().revealed).toEqual([0]);
  });
  it("requires the Carrasco defeat to leave the village", () => {
    const world = newWorld(); expect(canCross(world, 1)).toBe(false);
    expect(crossRegion(world, 1)).toBe(world);
    expect(canCross(finishRegion(world), 1)).toBe(true);
  });
  it("discovers the forest on entry but waits for its map animation acknowledgment", () => {
    const forest = crossRegion(finishRegion(newWorld()), 1);
    expect(forest.region).toBe(1); expect(forest.discovered).toEqual([0, 1]); expect(forest.revealed).toEqual([0]);
    expect(revealRegion(forest, 1).revealed).toEqual([0, 1]);
    expect(revealRegion(forest, 2)).toBe(forest);
  });
  it("allows returning to the village through its far entrance without sharing location state", () => {
    const forest = crossRegion(finishRegion(newWorld()), 1);
    const village = crossRegion(forest, -1);
    expect(village.region).toBe(0); expect(village.x).toBe(regionLevel(0).length - 85);
    expect(village.defeated).toEqual([0]); expect(forest.region).toBe(1);
  });
  it("requires traversing the forest before entering Gaza", () => {
    const forest = crossRegion(finishRegion(newWorld()), 1);
    expect(canCross(forest, 1)).toBe(false);
    expect(crossRegion(finishRegion(forest), 1).region).toBe(2);
  });
  it("ends at the Conselheiro without unlocking the mountain", () => {
    const gaza = crossRegion(finishRegion(crossRegion(finishRegion(newWorld()), 1)), 1);
    const done = finishRegion(gaza);
    expect(done.defeated).toEqual([0, 2]); expect(canCross(done, 1)).toBe(false);
    expect(done.discovered).toEqual([0, 1, 2]); expect(crossRegion(done, 1)).toBe(done);
  });
  it("keeps discoveries, reveals, position and defeats independent in each slot", () => {
    writeSlot(createSlot(1)); writeSlot(createSlot(2));
    const forest = crossRegion(finishRegion(newWorld()), 1);
    patchSlot(1, { world: { ...revealRegion(forest, 1), x: 700, hp: 65 } });
    expect(readSlot(1)?.world).toMatchObject({ region: 1, x: 700, hp: 65, defeated: [0], revealed: [0, 1] });
    expect(readSlot(2)?.world).toEqual(newWorld());
  });
  it("recovers old journeys without resetting upgrades and rejects unavailable locations", () => {
    const old = { ...createSlot(1), unlocked: 6, progress: { ...createSlot(1).progress, coins: 75 } };
    const { world: _world, ...legacy } = old;
    localStorage.setItem("ecee-slot-1", JSON.stringify(legacy));
    expect(readSlot(1)?.world).toMatchObject({ region: 2, discovered: [0, 1, 2], defeated: [0] });
    expect(readSlot(1)?.progress.coins).toBe(75);
    expect(readWorld({ region: 5, discovered: [0, 5], revealed: [5], hp: -5 }).region).toBe(0);
  });
  it("reuses both bosses but no boss in the forest or cleared regions", () => {
    expect(regionLevel(0)).toMatchObject({ boss: true, bossName: "CARRASCO DA ORDEM", act: 1, skyline: "fortress" });
    expect(regionLevel(1).boss).toBe(false);
    expect(regionLevel(2)).toMatchObject({ boss: true, bossName: "O CONSELHEIRO", act: 2 });
    expect(regionLevel(2, true)).toMatchObject({ boss: false, waves: [] });
  });
});
