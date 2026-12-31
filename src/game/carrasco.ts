import type Phaser from "phaser";
import { ALL_CHARACTERS, CARRASCO_RAGE, type CharacterDef } from "./art/characters";
import { PixelCanvas } from "./art/PixelCanvas";

/**
 * Luta do Carrasco de Ferro (primeiro chefe): golpes anunciados, cada um com uma abertura para bater.
 * Replaces GameScene.updateBoss on this scene only; other bosses keep the engine's AI.
 */
const TUNE = {
  stun: 3, // segundos atordoado (facil = mais, dificil = menos)
  chargeSpeed: 260,
  spinSpeed: 105,
  spinTime: [2.6, 3.4], // fase 1, fase 2
  spinRetarget: 1.1, // de quanto em quanto tempo o giro volta para o Malik
  phase1: ["charge", "spin", "slam"],
  phase2: ["spin", "charge", "slam", "spin", "leap"],
  damage: { charge: 20, slam: 18, spin: 14, leap: 16 },
};

type Fighter = {
  kind: string; def: CharacterDef; spr: Phaser.GameObjects.Sprite;
  x: number; y: number; vx: number; vy: number; face: 1 | -1;
  hp: number; max: number; state: string; t: number; cd: number; bodyCd?: number;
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
  bodyContact(b: Fighter): void;
  shockwave(x: number, dir: 1 | -1, speed: number): void;
  makeFighter(kind: string, def: CharacterDef, x: number, base: object): Fighter;
  killEnemy(e: Fighter): void;
  updateBoss(b: Fighter, dt: number): void;
};

/** Pixel-art birds and stars that circle the boss's head while he is dazed. */
function makeDizzy(scene: Phaser.Scene) {
  const bake = (key: string, w: number, h: number, paint: (pc: PixelCanvas) => void) => {
    if (scene.textures.exists(key)) return;
    const pc = new PixelCanvas(w, h);
    paint(pc);
    pc.outline(0x0c0707);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    pc.blitTo(c.getContext("2d")!, 0, 0);
    scene.textures.addCanvas(key, c);
  };
  for (const f of [0, 1]) {
    bake(`dizzy_bird${f}`, 14, 12, (pc) => {
      pc.px(1, 4, 0xd89a20); pc.px(2, 5, 0xd89a20); pc.px(2, 6, 0xd89a20); // tail
      pc.disc(5, 6, 2.4, 0xffd23a);
      pc.disc(9, 5, 1.8, 0xffe27a);
      pc.px(10, 4, 0x1a1210); // eye
      pc.px(11, 5, 0xff8a2a); pc.px(12, 5, 0xff8a2a); // beak
      pc.poly(f === 0 ? [[3, 6], [8, 6], [4, 1]] : [[3, 6], [8, 6], [4, 11]], 0xf0a020);
    });
  }
  bake("dizzy_star", 7, 7, (pc) => {
    pc.rect(3, 1, 1, 5, 0xffe27a); pc.rect(1, 3, 5, 1, 0xffe27a); pc.px(3, 3, 0xffffff);
  });
  const items = Array.from({ length: 6 }, (_, i) => scene.add.image(0, 0, i % 2 ? "dizzy_star" : "dizzy_bird0").setVisible(false));
  return (on: boolean, x: number, y: number) => {
    const t = scene.time.now;
    items.forEach((img, i) => {
      img.setVisible(on);
      if (!on) return;
      const angle = t / 280 + (i * Math.PI) / 3;
      const depth = Math.sin(angle); // front half passes over the helmet, back half behind it
      img.setPosition(Math.round(x + Math.cos(angle) * 27), Math.round(y + depth * 7)).setDepth(depth > 0 ? 21 : 9);
      if (i % 2) img.setScale(0.8 + 0.3 * Math.abs(Math.sin(t / 110 + i)));
      else img.setTexture(`dizzy_bird${Math.floor(t / 110 + i) % 2}`).setFlipX(depth > 0);
    });
  };
}

export function installCarrasco(scene: Phaser.Scene) {
  const s = scene as unknown as BossScene;
  const heavy = ALL_CHARACTERS.find((d) => d.key === "heavy")!;
  const dizzy = makeDizzy(scene);
  let raged = false, summoned = false, cleared = false, next = 0, hitCd = 0;
  let dir: 1 | -1 = 1;

  // every attack box is low (48px): jumping well or climbing the scaffold gets Malik out of the way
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
    dizzy(b.state === "stun" && !b.dead, b.x, b.y - b.st.h + 4);
    if (b.dead) {
      b.vx *= 0.95;
      if (!cleared) { cleared = true; for (const e of s.enemies) if (e !== b && !e.dead) s.killEnemy(e); }
      s.step(b, dt); s.sync(b); return;
    }
    b.cd -= dt;
    // his body hurts to touch, except while dazed (the reward window); charge and spin already hit on their own
    b.bodyCd = Math.max(0, (b.bodyCd ?? 0) - dt);
    if (!["intro", "roar", "stun", "leap", "charge", "spin"].includes(b.state)) s.bodyContact(b);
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
            const e = s.makeFighter("heavy", heavy, x, { hp: 120, dmg: 16, speed: 30, range: 34, cd: 1.8, w: 20, h: 50, armor: true, shield: true });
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
        if (b.t <= 0) { b.state = "spin"; b.t = TUNE.spinTime[raged ? 1 : 0]!; b.spr.clearTint(); dir = dx > 0 ? 1 : -1; }
        break;
      case "spin": {
        const before = b.t;
        b.t -= dt;
        if (Math.floor(before / TUNE.spinRetarget) !== Math.floor(b.t / TUNE.spinRetarget)) dir = dx > 0 ? 1 : -1;
        if (b.x <= a + 40) dir = 1;
        if (b.x >= z - 40) dir = -1;
        b.vx = dir * TUNE.spinSpeed;
        const k = Math.floor(b.t * 12);
        b.face = k % 2 ? 1 : -1;
        b.spr.setFrame(k % 4 < 2 ? "sweep_2" : "sweep_3");
        if (Math.floor(before / 0.4) !== Math.floor(b.t / 0.4)) { s.sfx.heavySwing(); s.dust.explode(5, b.x, b.y); }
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
