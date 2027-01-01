import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Math: { Clamp: (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)) } } }));

import { GameScene, progress } from "@/game/engine";
import { coinChance, damageMult, maxHpWith, MAX_RANK, noAttributes, pendingPoints, readAttributes, regenMult, spendPoint, takenMult, xpMult } from "@/game/attributes";
import { MAX_XP, xpForLevel } from "@/game/xp";

describe("attributes", () => {
  it("earns one point every 10 levels, up to nine", () => {
    expect(pendingPoints(xpForLevel(10) - 1, noAttributes())).toBe(0);
    expect(pendingPoints(xpForLevel(10), noAttributes())).toBe(1);
    expect(pendingPoints(xpForLevel(27), noAttributes())).toBe(2);
    expect(pendingPoints(MAX_XP, noAttributes())).toBe(9);
    expect(pendingPoints(xpForLevel(27), { ...noAttributes(), forca: 2 })).toBe(0);
  });

  it("spends a point only when there is one and the attribute is not full", () => {
    const empty = noAttributes();
    expect(spendPoint(0, empty, "vida")).toBeNull();
    expect(spendPoint(xpForLevel(10), empty, "vida")).toEqual({ ...empty, vida: 1 });
    expect(empty.vida).toBe(0);
    expect(spendPoint(MAX_XP, { ...empty, vida: MAX_RANK }, "vida")).toBeNull();
  });

  it("keeps the gains small", () => {
    const full = { vida: 5, forca: 5, defesa: 5, folego: 5, sabedoria: 5, fortuna: 5 };
    expect(maxHpWith(100, full)).toBe(125);
    expect(damageMult(full)).toBeCloseTo(1.15);
    expect(takenMult(full)).toBeCloseTo(0.9);
    expect(regenMult(full)).toBeCloseTo(1.4);
    expect(xpMult(full)).toBeCloseTo(1.25);
    expect(coinChance(full)).toBeCloseTo(0.5);
  });

  it("cleans damaged or old saves", () => {
    expect(readAttributes(undefined)).toEqual(noAttributes());
    expect(readAttributes({ vida: 99, forca: -3, defesa: "x", folego: 2.7 })).toEqual({ ...noAttributes(), vida: 5, folego: 2 });
  });

  it("applies the choice in the middle of a fight and saves it", () => {
    const hooks = { progress: vi.fn() };
    const scene = Object.create(GameScene.prototype) as GameScene;
    Object.assign(scene, { hooks, pushHud: vi.fn(), player: { hp: 60, max: 100 } });
    Object.assign(progress, { xp: xpForLevel(10), maxHp: 100, attrs: noAttributes() });
    expect(scene.chooseAttribute("vida")).toBe(true);
    expect(scene.player.max).toBe(105);
    expect(scene.player.hp).toBe(65);
    expect(progress.attrs.vida).toBe(1);
    expect(hooks.progress).toHaveBeenCalledTimes(1);
    expect(scene.chooseAttribute("forca")).toBe(false);
    Object.assign(progress, { xp: 0, attrs: noAttributes() });
  });
});
