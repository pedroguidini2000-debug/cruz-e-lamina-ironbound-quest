import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Math: { Clamp: (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)) } } }));

import { GameScene, progress } from "@/game/engine";
import { addXp, levelInfo, MAX_LEVEL, MAX_XP, xpForLevel, xpToNext } from "@/game/xp";

describe("experience", () => {
  it("starts at level 1 and rises after two soldiers", () => {
    expect(levelInfo(0)).toEqual({ level: 1, into: 0, need: 20, ratio: 0 });
    expect(addXp(10, 10)).toEqual({ xp: 20, gained: 10, level: 2, leveledUp: true });
  });

  it("asks for more XP at every level", () => {
    for (let level = 2; level < MAX_LEVEL; level++) {
      expect(xpToNext(level)).toBeGreaterThan(xpToNext(level - 1));
      expect(levelInfo(xpForLevel(level)).level).toBe(level);
      expect(levelInfo(xpForLevel(level) - 1).level).toBe(level - 1);
    }
  });

  it("stops at level 99", () => {
    expect(addXp(MAX_XP - 5, 1000)).toEqual({ xp: MAX_XP, gained: 5, level: 99, leveledUp: true });
    expect(addXp(MAX_XP, 100).gained).toBe(0);
    expect(levelInfo(MAX_XP).ratio).toBe(1);
  });

  it("rewards a kill, saves it and announces the new level once", () => {
    const text = { setOrigin: () => text, setDepth: () => text };
    const emitter = { setDepth: () => emitter, explode: vi.fn(), destroy: vi.fn() };
    const hooks = { progress: vi.fn(), levelUp: vi.fn() };
    const sfx = { levelUp: vi.fn() };
    const scene = Object.create(GameScene.prototype) as GameScene;
    Object.assign(scene, { level: { act: 1 }, hooks, sfx, player: { x: 0, y: 236 }, add: { text: () => text, particles: () => emitter }, tweens: { add: vi.fn() }, time: { delayedCall: vi.fn() } });
    const enemy = { kind: "soldier", x: 10, y: 236, st: { h: 40 } } as unknown as Parameters<GameScene["gainXp"]>[0];
    progress.xp = 0;
    scene.gainXp(enemy);
    expect(progress.xp).toBe(10);
    expect(sfx.levelUp).toHaveBeenCalledTimes(0);
    scene.gainXp(enemy);
    expect(sfx.levelUp).toHaveBeenCalledTimes(1);
    expect(hooks.levelUp).toHaveBeenCalledWith(2);
    expect(hooks.progress).toHaveBeenCalledTimes(2);
    progress.xp = 0;
  });
});
