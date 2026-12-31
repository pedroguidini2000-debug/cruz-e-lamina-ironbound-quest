import type Phaser from "phaser";
import { ALL_CHARACTERS, CARRASCO_RAGE, type CharacterDef } from "./art/characters";

/**
 * Luta do Carrasco de Ferro (primeiro chefe): so golpes anunciados, cada um seguido de uma abertura para bater.
 * Replaces GameScene.updateBoss on this scene only; other bosses keep the engine's AI.
 */
const TUNE = {
  stun: 3, // segundos atordoado (facil = mais, dificil = menos)
  chargeSpeed: 260,
  spinSpeed: 105,
  spinTime: 2.6,
  phase1: ["charge", "slam"],
  phase2: ["spin", "slam", "charge", "leap"],
  damage: { charge: 20, slam: 18, spin: 14, leap: 16 },
};

type Fighter = {
  kind: string; def: CharacterDef; spr: Phaser.GameObjects.Sprite;
  x: number; y: number; vx: number; vy: number; face: 1 | -1;
  hp: number; max: number; state: string; t: number; cd: number;
  fired: boolean; onGround: boolean; dead: boolean; st: { h: number };
};
type Box = { x1: number; x2: number; y1: number; y2: number };
type BossScene = Phaser.Scene & {
  player: Fighter; enemies: Fighter[]; arena: [number, number] | null;
  rules: { bossStun: number; bossRest: number };
  sfx: { slam(): void; roar(): void; dash(): void; jump(): void; heavySwing(): void };
  dust: Phaser.GameObjects.Particles.ParticleEmitter;
  hooks: { toast(msg: string): void };
  step(f: Fighter, dt: number): boolean;
  sync(f: Fighter): void;
  play(f: Fighter, anim: string, restart?: boolean): void;
  done(f: Fighter): boolean;
  frame(f: Fighter): number;
  box(f: Fighter, reach: number, w: number, h: number): Box;
  hurtbox(f: Fighter): Box;
  overlap(a: Box, b: Box): boolean;
  damagePlayer(dmg: number, fromX: number, knock: number): void;
  shockwave(x: number, dir: 1 | -1, speed: number): void;
  makeFighter(kind: string, def: CharacterDef, x: number, base: object): Fighter;
  killEnemy(e: Fighter): void;
  updateBoss(b: Fighter, dt: number): void;
};

export function installCarrasco(scene: Phaser.Scene) {
  const s = scene as unknown as BossScene;
  const soldier = ALL_CHARACTERS.find((d) => d.key === "soldier")!;
  let raged = false, summoned = false, cleared = false, next = 0, hitCd = 0;
  let dir: 1 | -1 = 1;
  const tired = scene.add.text(0, 0, "\u2726 \u2726 \u2726", { fontSize: "10px", color: "#ffe08a", stroke: "#2a0a0a", strokeThickness: 2 })
    .setOrigin(0.5).setDepth(20).setVisible(false);

  // every hit box is low (48px): jumping well or climbing the scaffold gets Malik out of the way
  const strike = (b: Fighter, w: number, dmg: number, reach = 0) => {
    if (hitCd > 0 || !s.overlap(s.box(b, reach, w, 48), s.hurtbox(s.player))) return;
    hitCd = 1;
    s.damagePlayer(dmg, b.x, 240);
  };
  const impact = (b: Fighter) => { s.sfx.slam(); scene.cameras.main.shake(300, 0.012); s.dust.explode(24, b.x, b.y); };
  const rest = (b: Fighter, sec: number) => { b.state = "free"; b.vx = 0; b.cd = sec * s.rules.bossRest; b.spr.anims.timeScale = 1; b.spr.clearTint(); };
  const exhaust = (b: Fighter) => { b.state = "stun"; b.t = TUNE.stun * s.rules.bossStun; b.vx = 0; b.spr.clearTint(); s.play(b, "hurt", true); };
  const roar = (b: Fighter, time: number) => { b.state = "roar"; b.t = time; b.vx = 0; s.play(b, "roar", true); s.sfx.roar(); };

  const start = (b: Fighter, attack: string) => {
    const [a, z] = s.arena!;
    b.face = s.player.x > b.x ? 1 : -1;
    b.fired = false; b.vx = 0;
    b.spr.setTint(0xff9a7a); // the warning: red means an attack is coming
    if (attack === "charge") {
      b.face = b.x < (a + z) / 2 ? 1 : -1; // always crosses to the far side
      b.state = "windup"; b.t = 0.8; s.play(b, "roar", true);
    } else if (attack === "slam") {
      b.state = "slam"; s.play(b, "slam", true); b.spr.anims.timeScale = 0.7;
    } else if (attack === "spin") {
      b.state = "spinWind"; b.t = 0.8; b.spr.anims.stop(); b.spr.setFrame("sweep_1");
    } else {
      b.state = "leap"; b.spr.clearTint();
      b.vy = -440; b.onGround = false;
      b.vx = Math.max(-260, Math.min(260, (s.player.x - b.x) / (880 / 900)));
      s.play(b, "leap", true); s.sfx.jump();
    }
  };

  s.updateBoss = (b, dt) => {
    const p = s.player;
    const [a, z] = s.arena ?? [b.x - 240, b.x + 240];
    hitCd -= dt;
    tired.setVisible(b.state === "stun" && !b.dead).setPosition(b.x, b.y - b.st.h - 6 + Math.sin(scene.time.now / 120) * 2);
    if (b.dead) {
      b.vx *= 0.95;
      if (!cleared) { cleared = true; for (const e of s.enemies) if (e !== b && !e.dead) s.killEnemy(e); }
      s.step(b, dt); s.sync(b); return;
    }
    b.cd -= dt;
    const dx = p.x - b.x;
    switch (b.state) {
      case "intro":
        s.play(b, "leap");
        if (b.onGround) { impact(b); roar(b, 1.4); }
        break;
      case "roar":
        b.t -= dt; b.vx = 0;
        if (b.t > 0) break;
        if (raged && !summoned) {
          summoned = true;
          s.hooks.toast("REFOR\u00c7OS!");
          for (const x of [a - 20, z + 20]) {
            const e = s.makeFighter("soldier", soldier, x, { hp: 40, dmg: 6, speed: 40, range: 26, cd: 2, w: 14, h: 40 });
            e.face = x < a ? 1 : -1;
            s.enemies.push(e);
          }
        }
        rest(b, 1);
        break;
      case "free": {
        b.face = dx > 0 ? 1 : -1;
        if (!raged && b.hp <= b.max / 2) {
          raged = true; next = 0;
          roar(b, 1.6);
          b.def = CARRASCO_RAGE; b.spr.setTexture(CARRASCO_RAGE.key); s.play(b, "roar", true);
          scene.cameras.main.flash(200, 255, 80, 40);
          break;
        }
        // keeps his distance: he only walks up when Malik is far away
        if (Math.abs(dx) > 170) { b.vx = b.face * 35; s.play(b, "walk"); } else { b.vx = 0; s.play(b, "idle"); }
        const cycle = raged ? TUNE.phase2 : TUNE.phase1;
        if (b.cd <= 0 && !p.dead) start(b, cycle[next++ % cycle.length]!);
        break;
      }
      case "windup":
        b.t -= dt;
        if (b.t <= 0) { b.state = "charge"; b.t = 2.5; b.spr.clearTint(); s.play(b, "charge", true); s.sfx.dash(); }
        break;
      case "charge":
        b.t -= dt; b.vx = b.face * TUNE.chargeSpeed;
        s.dust.explode(1, b.x - b.face * 20, b.y);
        strike(b, 44, TUNE.damage.charge);
        if ((b.face > 0 ? b.x >= z - 44 : b.x <= a + 44) || b.t <= 0) { impact(b); exhaust(b); }
        break;
      case "slam":
        if (s.frame(b) >= 4 && !b.fired) {
          b.fired = true; impact(b);
          strike(b, 70, TUNE.damage.slam, 60);
          s.shockwave(b.x + b.face * 60, b.face, 150);
          if (raged) s.shockwave(b.x - b.face * 30, b.face > 0 ? -1 : 1, 150);
        }
        if (s.done(b)) rest(b, 1.8);
        break;
      case "spinWind":
        b.t -= dt;
        if (b.t <= 0) { b.state = "spin"; b.t = TUNE.spinTime; b.spr.clearTint(); dir = dx > 0 ? 1 : -1; }
        break;
      case "spin": {
        b.t -= dt;
        if (b.t < TUNE.spinTime / 2 && !b.fired) { b.fired = true; dir = dx > 0 ? 1 : -1; }
        if (b.x <= a + 40) dir = 1;
        if (b.x >= z - 40) dir = -1;
        b.vx = dir * TUNE.spinSpeed;
        const k = Math.floor(b.t * 12);
        b.face = k % 2 ? 1 : -1;
        b.spr.setFrame(k % 4 < 2 ? "sweep_2" : "sweep_3");
        if (Math.floor(b.t / 0.4) !== Math.floor((b.t + dt) / 0.4)) { s.sfx.heavySwing(); s.dust.explode(5, b.x, b.y); }
        strike(b, 110, TUNE.damage.spin);
        if (b.t <= 0) exhaust(b);
        break;
      }
      case "leap":
        if (b.onGround) {
          impact(b);
          strike(b, 100, TUNE.damage.leap);
          s.shockwave(b.x + 30, 1, 140); s.shockwave(b.x - 30, -1, 140);
          s.play(b, "idle", true);
          rest(b, 1.8);
        }
        break;
      case "stun":
        b.t -= dt; b.vx = 0;
        if (b.t <= 0) rest(b, 1);
        break;
    }
    s.step(b, dt);
    s.sync(b);
  };
}
