import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Math: { Clamp: (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)) } } }));

import { GameScene } from "@/game/engine";
import { PALADIN, ORDER_KNIGHT } from "@/game/art/characters";

function fixture(kind = "paladin") {
  const scene = Object.create(GameScene.prototype) as GameScene;
  const fighter = { kind, state: "free", dead: false, x: 100, y: 236, cd: 0, vx: 0, face: 1, fired: true, entered: true, hitSet: new Set(), st: { range: 32, speed: 58, cd: 1.2, h: 48 } };
  Object.assign(scene, { player: { x: 120, y: 236, dead: false, st: { w: 14 } }, step: vi.fn(), sync: vi.fn(), play: vi.fn(), done: () => false, frame: () => 3, box: vi.fn(), hurtbox: vi.fn(), overlap: () => false, sfx: { swing: vi.fn(), heavySwing: vi.fn(), roar: vi.fn() }, shockwave: vi.fn(), fireArrow: vi.fn() });
  return { scene, fighter: fighter as unknown as Parameters<GameScene["updateEnemy"]>[0] };
}

afterEach(() => vi.restoreAllMocks());

describe("Act II combat regressions", () => {
  it("selects the paladin sacred cut and emits one wave on each new attack", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const { scene, fighter } = fixture();
    for (let i = 0; i < 2; i++) {
      fighter.state = "free"; fighter.cd = 0;
      scene.updateEnemy(fighter, 0);
      expect(fighter.state).toBe("atk2");
      expect(fighter.fired).toBe(false);
      scene.updateEnemy(fighter, 0);
      scene.updateEnemy(fighter, 0);
    }
    expect(scene.shockwave).toHaveBeenCalledTimes(2);
  });

  it("releases bishop magic on frame 3 without changing archer frame 4", () => {
    for (const kind of ["bishop", "archer"]) {
      const { scene, fighter } = fixture(kind);
      fighter.state = "shoot"; fighter.fired = false;
      scene.updateEnemy(fighter, 0);
      expect(scene.fireArrow).toHaveBeenCalledTimes(kind === "bishop" ? 1 : 0);
      scene.frame = () => 4;
      scene.updateEnemy(fighter, 0);
      scene.updateEnemy(fighter, 0);
      expect(scene.fireArrow).toHaveBeenCalledTimes(1);
    }
  });

  it("targets Malik with a pillar at both arena edges", () => {
    const { scene, fighter } = fixture();
    Object.assign(scene, { arena: [0, 480], pillars: [], add: { ellipse: () => ({ setDepth: () => ({}) }) }, tweens: { add: vi.fn() } });
    for (const x of [7, 473]) {
      scene.player.x = x;
      scene.pillars = [];
      scene.summonPillars(fighter);
      expect(scene.pillars.some((pillar) => pillar.x === x)).toBe(true);
    }
  });

  it("keeps charge animations available for both charger enemies", () => {
    expect(PALADIN.anims["charge"]?.frames.length).toBeGreaterThan(0);
    expect(ORDER_KNIGHT.anims["charge"]?.frames.length).toBeGreaterThan(0);
  });
});