/* eslint-disable @typescript-eslint/no-explicit-any */
import type Phaser from "phaser";
import { LEVELS } from "./levels";
import { installCathedral } from "./art/cathedral";
import { PixelCanvas } from "./art/PixelCanvas";
import { paintCathedralFacade } from "./art/conselheiro";
import { COUNSELLOR_W, COUNSELLOR_H, COUNSELLOR_FRAMES, paintCounsellor } from "./art/conselheiro-visual";

// O Conselheiro: chefe do Ato II. Troca o visual e a IA do chefe só nesta cena.
for (const l of LEVELS) if (l.act === 2 && l.boss) l.bossName = "O CONSELHEIRO";

const GROUND = 236, FW = COUNSELLOR_W, FH = COUNSELLOR_H;

function bake(scene: Phaser.Scene, key: string, frames: number, paint: (frame: number) => PixelCanvas) {
  if (scene.textures.exists(key)) return;
  const first = paint(0), canvas = document.createElement("canvas");
  canvas.width = first.w * frames; canvas.height = first.h;
  const ctx = canvas.getContext("2d")!;
  first.blitTo(ctx, 0, 0);
  for (let f = 1; f < frames; f++) paint(f).blitTo(ctx, f * first.w, 0);
  scene.textures.addCanvas(key, canvas);
}

export function installConselheiro(scene: Phaser.Scene) {
  const s = scene as any;
  if (s.level?.act !== 2) return;
  bake(scene, "conselheiro", COUNSELLOR_FRAMES, paintCounsellor);
  bake(scene, "catedral_fora", 1, paintCathedralFacade);
  const tex = scene.textures.get("conselheiro");
  for (let f = 0; f < COUNSELLOR_FRAMES; f++) if (!tex.has(`f${f}`)) tex.add(`f${f}`, 0, f * FW, 0, FW, FH);
  const anims: Record<string, number[]> = { idle: [0, 1, 2, 3], walk: [0, 1, 2, 3], leap: [4], roar: [4, 5, 6, 7], cast: [4, 5, 6, 7], hurt: [8, 9], death: [8, 9, 10, 11] };
  for (const [name, frames] of Object.entries(anims)) {
    const key = `conselheiro_${name}`;
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames: frames.map((f) => ({ key: "conselheiro", frame: `f${f}` })), frameRate: name === "idle" ? 5 : 8, repeat: name === "idle" || name === "walk" ? -1 : 0 });
  }

  const left = s.level.length - 480;
  const facade = scene.add.image(left + 40, GROUND, "catedral_fora").setOrigin(0.5, 1).setDepth(-5.5);
  const balls = [0, 1, 2].map(() => scene.add.image(0, 0, "grace").setDepth(16).setScale(1.4).setVisible(false));
  let boss: any = null, bubble: Phaser.GameObjects.Ellipse, shield = 0, turn = 0, count = 0;
  let aura: Phaser.GameObjects.Image | null = null; // só existe na segunda fase
  let pulseCathedral = () => {};
  let hazards: { x: number; dir: number; t: number; ray: boolean; hit: boolean; fired: boolean; rune: Phaser.GameObjects.Graphics; bolt: Phaser.GameObjects.Graphics; o: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle }[] = [];
  const set = (b: any, state: string, t: number) => {
    b.state = state; b.t = t; count = 0;
    s.play(b, state === "stun" ? "hurt" : state === "free" ? "idle" : state === "awaken" ? "roar" : "cast", true);
  };
  const destroyHazard = (h: (typeof hazards)[number]) => { h.o.destroy(); h.core.destroy(); h.rune.destroy(); h.bolt.destroy(); };
  const clear = () => { hazards.forEach(destroyHazard); hazards = []; };
  // quiet: colunas extras do Julgamento não repetem som, tremor e clarão
  const addHazard = (x: number, dir: number, ray: boolean, quiet = false) => {
    const len = dir > 0 ? left + 480 - x : x - left;
    const make = (thick: number, color: number) => ray
      ? scene.add.rectangle(x, GROUND - 12, len, thick, color).setOrigin(dir > 0 ? 0 : 1, 0.5).setDepth(14)
      : scene.add.rectangle(x, GROUND / 2, thick, GROUND, color).setDepth(14);
    const rune = scene.add.graphics().setDepth(14), bolt = scene.add.graphics().setDepth(16).setBlendMode("ADD");
    hazards.push({ x, dir, ray, t: 0, hit: false, fired: quiet, rune, bolt,
      o: make(ray ? 18 : 28, 0xe9b958).setBlendMode("ADD"),
      core: make(ray ? 3 : 4, 0xfff9dc).setBlendMode("ADD").setVisible(false) });
    if (!quiet) s.sfx.bell();
  };

  const damageEnemy = s.damageEnemy.bind(s);
  s.damageEnemy = (e: any, dmg: number, knock: number, heavy: boolean) => {
    if (e === boss && e.state === "awaken") return s.sfx.clang();
    if (e !== boss || shield <= 0) return damageEnemy(e, dmg, knock, heavy);
    shield -= heavy ? 2 : 1;
    s.sfx.clang(); s.sparks.explode(12, e.x, e.y - 40);
    if (shield <= 0) { set(e, "stun", 3.5 * s.rules.bossStun); s.hooks.toast("BARREIRA QUEBRADA!"); }
  };

  s.updateBoss = (b: any, dt: number) => {
    const p = s.player;
    if (!boss) {
      boss = b;
      b.def = { ...b.def, key: "conselheiro" };
      b.spr.setTexture("conselheiro", "f0").setOrigin(0.5, 1);
      b.st = { ...b.st, w: 24, h: 68 };
      b.x = left + 380; b.y = GROUND;
      facade.destroy();
      pulseCathedral = installCathedral(scene, left);
      scene.cameras.main.fadeIn(1200, 0, 0, 0);
      bubble = scene.add.ellipse(0, 0, 72, 100, 0xfff2b0, 0.18).setStrokeStyle(2, 0xffd24a).setDepth(13).setVisible(false);
      set(b, "free", 2);
      s.hooks.toast("O CONSELHEIRO");
    }
    const rage = b.hp <= b.max / 2;
    if (b.dead) {
      clear(); shield = 0; bubble.setVisible(false); aura?.setVisible(false); balls.forEach((o) => o.setVisible(false));
      s.step(b, dt); s.sync(b); return;
    }
    b.t -= dt; b.vx = 0;
    // virada para a segunda fase: ele fica intocável enquanto desperta
    if (rage && !aura && b.state !== "stun") {
      clear(); shield = 0; turn = 0;
      aura = scene.add.image(b.x, b.y - 44, "glow").setTint(0xff3048).setBlendMode("ADD").setDepth(9);
      set(b, "awaken", 2.4);
      s.sfx.roar(); pulseCathedral();
      scene.cameras.main.flash(500, 150, 20, 40);
      scene.cameras.main.shake(1200, 0.009);
      s.hooks.toast("SEGUNDA FASE: A IRA SANTA");
    }
    if (b.state !== "stun" && b.state !== "awaken") {
      b.face = p.x > b.x ? 1 : -1;
      b.bodyCd = Math.max(0, (b.bodyCd ?? 0) - dt);
      s.bodyContact(b);
    }
    if (b.state === "free" && b.t <= 0 && !p.dead) {
      const cycle = rage ? ["judgement", "orbs", "ray", "barrier", "beams"] : ["orbs", "beams", "barrier", "orbs", "ray"];
      const next = cycle[turn++ % cycle.length]!;
      set(b, next, next === "ray" || next === "judgement" ? 1.6 : 0.6);
      if (next === "barrier") { shield = rage ? 5 : 3; s.sfx.roar(); }
      if (next === "ray") {
        addHazard(b.x + b.face * 18, b.face, true);
        if (rage) addHazard(b.x - b.face * 18, -b.face, true, true);
      }
      if (next === "judgement") {
        // luz na arena inteira, menos num vão perto do Malik
        const side = p.x > left + 240 ? -1 : 1, safe = p.x + side * 96;
        s.hooks.toast("JULGAMENTO! ACHE O VÃO");
        s.sfx.bell();
        for (let x = left + 17; x < left + 480; x += 34) if (Math.abs(x - safe) >= 40) addHazard(x, 1, false, true);
        const first = hazards[0]; if (first) first.fired = false;
      }
    } else if (b.state !== "free" && b.t <= 0) {
      if (b.state === "orbs" && count < 3) {
        const spr = scene.add.image(b.x, b.y - 30, "grace").setDepth(15).setScale(1.2);
        s.projs.push({ spr, x: b.x + b.face * 20, y: b.y - 30, vx: b.face * 130, vy: -30, track: rage ? 2.2 : 1.5, w: 10, h: 10, dmg: 14, kind: "grace", life: 3.5, owner: "enemy" });
        count++; b.t = rage ? 0.45 : 0.7;
      } else if (b.state === "beams" && count < (rage ? 5 : 3)) {
        addHazard(p.x, 1, false); count++; b.t = rage ? 0.45 : 0.65;
      } else if (b.state === "stun") {
        b.x = p.x < left + 240 ? left + 400 : left + 80;
        scene.cameras.main.flash(180, 255, 242, 176); set(b, "free", 1);
      } else set(b, "free", (rage ? 1 : 1.8) * s.rules.bossRest + 0.4);
    }
    hazards = hazards.filter((h) => {
      h.t += dt;
      const live = h.t >= 0.9;
      const fade = live ? Math.max(0, 1 - (h.t - 0.9) / 0.4) : 0;
      h.rune.clear(); h.bolt.clear();
      const cx = h.ray ? h.x + h.dir * 12 : h.x;
      h.rune.lineStyle(1, 0xffd780, live ? fade : 0.35 + h.t * 0.55);
      h.rune.strokeEllipse(cx, GROUND - 2, 36 + (1 - Math.min(1, h.t / 0.9)) * 20, 9);
      h.rune.strokeEllipse(cx, GROUND - 2, 22, 5);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + h.t * 2;
        const rx = cx + Math.cos(a) * 18, ry = GROUND - 2 + Math.sin(a) * 4;
        h.rune.lineBetween(rx - 2, ry - 2, rx + 2, ry + 2);
      }
      if (live && !h.fired) {
        h.fired = true;
        scene.cameras.main.flash(85, 255, 232, 178, false);
        scene.cameras.main.shake(130, 0.003);
        s.sfx.clang(); s.sfx.heavySwing();
        s.sparks.explode(24, cx, GROUND - 4);
        pulseCathedral();
      }
      const thin = live ? 0.8 + Math.sin(h.t * 65) * 0.15 : 0.035;
      h.o.setScale(h.ray ? 1 : thin, h.ray ? thin : 1).setAlpha(live ? fade * 0.28 : 0.25);
      h.core.setVisible(live).setAlpha(fade);
      if (live) {
        const length = h.ray ? (h.dir > 0 ? left + 480 - h.x : h.x - left) : GROUND;
        for (const [width, color, alpha] of [[5, 0xe8a33e, 0.45], [2, 0xfff5cf, 1]] as const) {
          h.bolt.lineStyle(width, color, fade * alpha);
          h.bolt.beginPath(); h.bolt.moveTo(h.x, h.ray ? GROUND - 12 : 0);
          for (let d = 8; d < length; d += 8) {
            const zig = Math.sin(d * 3.7 + Math.floor(h.t * 30)) * 5;
            h.bolt.lineTo(h.ray ? h.x + d * h.dir : h.x + zig, h.ray ? GROUND - 12 + zig : d);
          }
          h.bolt.lineTo(h.ray ? h.x + length * h.dir : h.x, h.ray ? GROUND - 12 : GROUND);
          h.bolt.strokePath();
        }
      }
      const touching = h.ray ? p.y > GROUND - 14 && (p.x - h.x) * h.dir > 0 : Math.abs(p.x - h.x) < 18;
      if (live && !h.hit && touching) { h.hit = true; s.damagePlayer(18, h.x, 180, h.ray); }
      if (h.t < 1.3) return true;
      destroyHazard(h); return false;
    });
    bubble.setVisible(shield > 0).setPosition(b.x, b.y - 45);
    const time = scene.time.now / 350;
    aura?.setPosition(b.x, b.y - 44).setScale(1.3 + Math.sin(time * 2) * 0.15).setAlpha(0.45);
    balls.forEach((o, i) => o
      .setVisible(!(b.state === "orbs" && i < count))
      .setPosition(b.x + b.face * 26 + Math.cos(time + i * 2.1) * 14, b.y - (b.state === "cast" ? 84 : 72) + Math.sin(time + i * 2.1) * 7));
    s.step(b, dt);
    s.sync(b);
  };
}
