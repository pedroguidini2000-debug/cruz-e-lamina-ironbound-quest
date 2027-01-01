import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scene: class {}, Math: { Clamp: (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)) } } }));

import { GameScene, input, settings } from "@/game/engine";
import { MALIK, PALADIN, ORDER_KNIGHT } from "@/game/art/characters";
import { healedHp, steerGrace } from "@/game/grace";

function fixture(kind = "paladin") {
  const scene = Object.create(GameScene.prototype) as GameScene;
  const fighter = { kind, state: "free", dead: false, x: 100, y: 236, cd: 0, vx: 0, face: 1, fired: true, entered: true, hitSet: new Set(), st: { range: 32, speed: 58, cd: 1.2, h: 48 } };
  Object.assign(scene, { player: { x: 120, y: 236, dead: false, st: { w: 14 } }, step: vi.fn(), sync: vi.fn(), play: vi.fn(), done: () => false, frame: () => 3, box: vi.fn(), hurtbox: vi.fn(), overlap: () => false, sfx: { swing: vi.fn(), heavySwing: vi.fn(), roar: vi.fn() }, shockwave: vi.fn(), fireArrow: vi.fn() });
  return { scene, fighter: fighter as unknown as Parameters<GameScene["updateEnemy"]>[0] };
}

afterEach(() => {
  vi.restoreAllMocks(); settings.difficulty = "normal";
  for (const key of Object.keys(input) as (keyof typeof input)[]) input[key] = false;
});

function blessingFixture() {
  const { scene } = fixture();
  const visual = () => {
    const obj = { setDepth: () => obj, setDisplaySize: () => obj, setAlpha: () => obj, setFlipX: () => obj, setScale: vi.fn(), play: () => obj, setPosition: vi.fn(), destroy: vi.fn(), stop: vi.fn(), explode: vi.fn() };
    return obj;
  };
  Object.assign(scene, { arena: [0, 480], angel: null, angelCooldown: 0, fireWarnings: [], projs: [], enemies: [],
    sfx: { bell: vi.fn() }, add: { sprite: visual, image: visual, ellipse: visual, particles: visual }, time: { delayedCall: vi.fn() } });
  return scene;
}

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

  it("rings once on frame 3 and finishes the bishop special", () => {
    const { scene, fighter } = fixture("bishop");
    Object.assign(scene, { arena: [0, 480], angel: null, angelCooldown: 0, summonAngel: vi.fn() });
    scene.player.x = 260;
    scene.updateEnemy(fighter, 0);
    expect(fighter.state).toBe("bell");
    expect(scene.angelCooldown).toBe(14);
    scene.frame = () => 2;
    scene.updateEnemy(fighter, 0);
    expect(scene.summonAngel).not.toHaveBeenCalled();
    scene.frame = () => 3;
    scene.updateEnemy(fighter, 0); scene.updateEnemy(fighter, 0);
    expect(scene.summonAngel).toHaveBeenCalledTimes(1);
    scene.done = () => true;
    scene.updateEnemy(fighter, 0);
    expect(fighter.state).toBe("free");
  });

  it("heals every living enemy including the boss once, never Malik or dead enemies", () => {
    const scene = blessingFixture();
    const { fighter } = fixture();
    scene.enemies = ["paladin", "bishop", "boss"].map((kind) => ({ ...fighter, kind, hp: 20, max: 100 })) as typeof scene.enemies;
    scene.enemies.push({ ...fighter, hp: 0, max: 100, dead: true });
    scene.player.hp = 30;
    scene.summonAngel();
    scene.updateBlessings(2.5); scene.updateBlessings(0.2);
    expect(scene.enemies.map((e) => e.hp)).toEqual([28, 28, 28, 0]);
    expect(scene.player.hp).toBe(30);
    expect(healedHp(97, 100, false, "bishop")).toBe(100);
    expect(healedHp(30, 100, false, "player")).toBe(30);
  });

  it("drops exactly three vertical fires in distinct random lanes only on hard", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    for (const difficulty of ["easy", "normal", "hard"] as const) {
      settings.difficulty = difficulty;
      const scene = blessingFixture();
      scene.summonAngel();
      for (let i = 0; i < 60; i++) scene.updateBlessings(0.1);
      expect(scene.projs).toHaveLength(difficulty === "hard" ? 3 : 0);
      if (difficulty === "hard") {
        expect(new Set(scene.projs.map((pr) => pr.x)).size).toBe(3);
        expect(scene.projs.every((pr) => pr.vx === 0 && pr.vy === 180 && pr.kind === "fire")).toBe(true);
      }
      expect(scene.angel).toBeNull();
    }
  });

  it("shields all living enemies even at full health, excludes Malik and corpses, and expires", () => {
    const scene = blessingFixture();
    const { fighter } = fixture();
    scene.enemies = ["paladin", "bishop", "boss"].map((kind) => ({ ...fighter, kind, hp: 100, max: 100 })) as typeof scene.enemies;
    scene.enemies.push({ ...fighter, hp: 0, max: 100, dead: true });
    scene.summonAngel(); scene.updateBlessings(2.5);
    expect(scene.enemies.map((e) => e.blessingHp ?? 0)).toEqual([24, 24, 24, 0]);
    expect(scene.player.blessingHp).toBeUndefined();
    expect(scene.enemies[0]?.blessingTime).toBe(8);
    scene.updateBlessings(8);
    expect(scene.enemies.every((e) => e.blessingHp === 0 && !e.blessingAura)).toBe(true);
  });

  it("absorbs damage before health and carries excess damage through a broken shield", () => {
    const { scene, fighter } = fixture();
    fighter.kind = "boss"; fighter.hp = 100; fighter.blessingHp = 24;
    fighter.st.shield = false;
    Object.assign(fighter, { spr: { setTintFill: vi.fn() } });
    Object.assign(scene, { sparks: { explode: vi.fn() }, sfx: { clang: vi.fn(), hit: vi.fn() }, time: { delayedCall: vi.fn() }, freeze: vi.fn(), cameras: { main: { shake: vi.fn() } }, energy: 0, combo: 0 });
    scene.damageEnemy(fighter, 10, 0, false);
    expect(fighter.hp).toBe(100); expect(fighter.blessingHp).toBe(14);
    scene.damageEnemy(fighter, 20, 0, true);
    expect(fighter.hp).toBe(94); expect(fighter.blessingHp).toBe(0);
  });

  it("explodes falling fire at ground contact into exactly two opposite ground flames", () => {
    const scene = blessingFixture();
    const spr = scene.add.image(200, 215, "angel_fire");
    scene.projs.push({ spr, x: 200, y: 215, vx: 0, vy: 180, w: 12, h: 18, dmg: 14, kind: "fire", life: 2, owner: "enemy" });
    scene.updateProjs(0.02);
    expect(scene.projs).toHaveLength(1);
    scene.updateProjs(0.1);
    expect(scene.projs.map((p) => p.kind)).toEqual(["groundFire", "groundFire"]);
    expect(scene.projs.map((p) => p.vx)).toEqual([-105, 105]);
    expect(scene.projs.every((p) => p.y === 229 && p.vy === 0)).toBe(true);
    scene.updateProjs(0.1);
    expect(scene.projs.map((p) => p.x)).toEqual([189.5, 210.5]);
    scene.updateProjs(2);
    expect(scene.projs).toHaveLength(0);
  });

  it("grabs a siege ladder, climbs to its platform and descends back to the ground", () => {
    const { scene } = fixture();
    const spr = { setAlpha: vi.fn(), anims: { timeScale: 1 } };
    Object.assign(scene.player, { state: "free", x: 147, y: 236, vx: 0, vy: 0, onGround: true, inv: 0, dead: false, spr });
    Object.assign(scene, { plats: [{ x: 100, y: 180, w: 90 }], ended: false, energy: 50, moveT: 0 });
    expect(MALIK.anims["climb"]?.frames).toHaveLength(12);

    input.jump = true; scene.prev = { ...input, jump: false };
    scene.updatePlayer(0.1);
    expect(scene.player.state).toBe("climb");
    expect(scene.player.x).toBe(147);
    scene.updatePlayer(0.1);
    expect(scene.player.y).toBeCloseTo(227.5);
    scene.player.y = 180.2; scene.updatePlayer(0.1);
    expect(scene.player.y).toBe(180);
    expect(scene.player.onGround).toBe(true);
    expect(scene.player.state).toBe("free");

    input.jump = false; input.block = true; scene.prev = { ...input, block: false };
    scene.updatePlayer(0.1);
    expect(scene.player.state).toBe("climb");
    scene.updatePlayer(0.1);
    expect(scene.player.y).toBeCloseTo(193.5);
    scene.player.y = 235.9; scene.updatePlayer(0.1);
    expect(scene.player.y).toBe(236);
    expect(scene.player.onGround).toBe(true);
    expect(scene.player.state).toBe("free");
  });

  it("steers grace toward Malik for 1.5 seconds and stops tracking after reflection", () => {
    const { scene, fighter } = fixture("bishop");
    const obj = { setDepth: () => obj, setPosition: vi.fn(), setFlipX: () => obj, setTint: vi.fn(), destroy: vi.fn(), flipX: false };
    Object.assign(scene, { projs: [], enemies: [], add: { image: () => obj }, tweens: { add: vi.fn() }, sfx: { arrow: vi.fn(), clang: vi.fn() }, sparks: { explode: vi.fn() } });
    scene.fireArrow = GameScene.prototype.fireArrow;
    scene.fireArrow(fighter);
    const projectile = scene.projs[0];
    if (!projectile) throw new Error("Missing bishop projectile");
    expect(projectile.track).toBe(1.5);
    scene.player.y = 150; scene.player.st.h = 40;
    scene.updateProjs(0.1);
    expect(projectile.vy).toBeLessThan(0);
    scene.updateProjs(1.4);
    const vy = projectile.vy;
    scene.player.y = 260;
    scene.updateProjs(0.1);
    expect(projectile.vy).toBe(vy);
    projectile.track = 1; scene.player.state = "block"; scene.player.face = -1;
    projectile.vx = 150; scene.overlap = () => true;
    scene.updateProjs(0);
    expect(projectile.owner).toBe("player");
    expect(projectile.track).toBe(0);
    expect(projectile.vx).toBeLessThan(0);
    expect(Math.hypot(projectile.vx, projectile.vy ?? 0)).toBeCloseTo(180);
    expect(Math.hypot(...Object.values(steerGrace(150, 0, 100, -50, 0.1)))).toBeCloseTo(150);
  });
});