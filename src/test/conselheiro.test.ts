import { describe, expect, it, vi } from "vitest";

const pulse = vi.hoisted(() => vi.fn());
vi.mock("@/game/art/cathedral", () => ({ installCathedral: () => pulse }));
import { installConselheiro } from "@/game/conselheiro";

function fixture() {
  const visual = () => {
    const obj: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const key of ["setOrigin", "setDepth", "setScale", "setVisible", "setBlendMode", "setTexture", "setStrokeStyle", "setPosition", "setAlpha", "clear", "lineStyle", "strokeEllipse", "lineBetween", "beginPath", "moveTo", "lineTo", "strokePath", "destroy"]) obj[key] = vi.fn(() => obj);
    return obj;
  };
  const scene = {
    level: { act: 2, length: 2000 }, textures: { exists: () => true, get: () => ({ has: () => true }) },
    anims: { exists: () => true }, add: { image: visual, ellipse: visual, rectangle: visual, graphics: visual },
    time: { now: 0 }, cameras: { main: { fadeIn: vi.fn(), flash: vi.fn(), shake: vi.fn() } },
    player: { x: 1700, y: 236, dead: false }, damagePlayer: vi.fn(), damageEnemy: vi.fn(),
    sfx: { bell: vi.fn(), clang: vi.fn(), heavySwing: vi.fn(), roar: vi.fn() },
    sparks: { explode: vi.fn() }, hooks: { toast: vi.fn() }, freeze: vi.fn(),
    rules: { bossStun: 1, bossRest: 1 }, play: vi.fn(), bodyContact: vi.fn(), step: vi.fn(), sync: vi.fn(), projs: [],
    updateBoss: (_b: typeof boss, _dt: number) => {},
  };
  const boss = { hp: 100, max: 100, dead: false, state: "free", t: 0, x: 0, y: 236, def: {}, spr: visual(), st: {} };
  installConselheiro(scene as never);
  scene.updateBoss(boss, 0);
  scene.cameras.main.flash.mockClear(); pulse.mockClear();
  return { scene, boss };
}

describe("Conselheiro attack presentation preserves combat", () => {
  it("charges a column before damage, pulses once on firing, and never adds hitstop", () => {
    const { scene, boss } = fixture();
    boss.state = "beams"; boss.t = 0;
    scene.updateBoss(boss, 0);
    boss.state = "free"; boss.t = 10;
    scene.updateBoss(boss, 0.89);
    expect(scene.damagePlayer).not.toHaveBeenCalled();
    expect(scene.cameras.main.flash).not.toHaveBeenCalled();
    scene.updateBoss(boss, 0.02);
    expect(scene.damagePlayer).toHaveBeenCalledWith(18, 1700, 180, false);
    expect(pulse).toHaveBeenCalledTimes(1);
    scene.updateBoss(boss, 0.01);
    expect(scene.damagePlayer).toHaveBeenCalledTimes(1);
    expect(scene.cameras.main.flash).toHaveBeenCalledTimes(1);
    expect(scene.cameras.main.shake).toHaveBeenCalledTimes(1);
    expect(scene.freeze).not.toHaveBeenCalled();
  });

  it("clears pending attacks on death instead of firing them", () => {
    const { scene, boss } = fixture();
    boss.state = "beams"; boss.t = 0;
    scene.updateBoss(boss, 0);
    boss.dead = true;
    scene.updateBoss(boss, 1);
    expect(scene.damagePlayer).not.toHaveBeenCalled();
    expect(pulse).not.toHaveBeenCalled();
  });
});