/* eslint-disable @typescript-eslint/no-explicit-any */
import type Phaser from "phaser";
import { LEVELS } from "./levels";

// O Conselheiro: chefe do Ato II. Troca o visual e a IA do chefe só nesta cena.
for (const l of LEVELS) if (l.act === 2 && l.boss) l.bossName = "O CONSELHEIRO";

const GROUND = 236, FW = 56, FH = 72;
type R = (color: string, x: number, y: number, w: number, h: number) => void;

function bake(scene: Phaser.Scene, key: string, w: number, h: number, paint: (r: R) => void) {
  if (scene.textures.exists(key)) return;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  paint((color, x, y, rw, rh) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), rw, rh); });
  scene.textures.addCanvas(key, c);
}

/** Arco gótico pontudo, em degraus de pixel. */
function arch(r: R, color: string, cx: number, y: number, w: number, h: number) {
  for (let k = 0; k < h; k++) {
    const half = Math.round((w / 2) * Math.min(1, Math.sqrt((k + 1) / (w * 0.7))));
    r(color, cx - half, y + k, half * 2, 1);
  }
}
function roof(r: R, color: string, cx: number, y: number, h: number, half: number) {
  for (let k = 0; k < h; k++) { const w = Math.round((half * k) / h); r(color, cx - w, y + k, w * 2 + 1, 1); }
}
function rose(r: R, cx: number, cy: number, size: number) {
  const glass = ["#c8323c", "#2f66c8", "#e2b444", "#3a9a6a"];
  for (let y = -size; y <= size; y++) for (let x = -size; x <= size; x++) {
    const d = Math.hypot(x, y);
    if (d > size) continue;
    const petal = Math.floor(((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * 12);
    const lead = d > size - 3 || Math.abs(d - size / 2) < 1.2;
    r(lead ? "#1a1420" : d < size / 4 ? "#fff2b0" : glass[petal % 4]!, cx + x, cy + y, 1, 1);
  }
}

function paintBoss(r: R, f: number) {
  const o = f * FW, dy = f === 1 ? 1 : f === 3 ? 8 : 0;
  const p: R = (c, x, y, w, h) => r(c, o + x, y, w, h);
  if (f === 4) {
    p("#e9e6dd", 6, 62, 42, 10); p("#a3161f", 6, 70, 42, 2); p("#e8c65a", 40, 57, 10, 7); p("#6e6e78", 36, 55, 16, 2);
    return;
  }
  // argola santa de ferro: sai do pescoço e passa por cima da cabeça
  for (let a = 0; a < 360; a += 5) {
    const x = 25 + Math.cos((a * Math.PI) / 180) * 13, y = 19 + dy + Math.sin((a * Math.PI) / 180) * 13;
    p("#4a4a54", x, y, 3, 3); p("#a8a8b4", x, y, 1, 1);
  }
  // manto branco, grosso e largo
  for (let y = 30 + dy; y < FH; y++) {
    const half = Math.min(21, 9 + Math.round((y - 30 - dy) * 0.34));
    p("#e9e6dd", 25 - half, y, half * 2, 1);
    p("#b9b4ab", 25 - half + 4, y, 3, 1); p("#b9b4ab", 25 + half - 8, y, 3, 1);
    p("#a3161f", 25 - half, y, 2, 1); p("#a3161f", 25 + half - 2, y, 2, 1);
  }
  p("#a3161f", 5, 69, 40, 2);
  p("#a3161f", 22, 31 + dy, 7, 24); p("#e2b444", 24, 36 + dy, 3, 11); p("#e2b444", 21, 39 + dy, 9, 3);
  // cabeça: loiro de olhos azuis
  p("#e8c65a", 19, 15 + dy, 13, 15); p("#f0c8a0", 21, 19 + dy, 10, 11); p("#fff0a8", 20, 15 + dy, 10, 3);
  p("#2f7bff", 23, 23 + dy, 2, 2); p("#2f7bff", 28, 23 + dy, 2, 2);
  // cetro grande com cruz
  const top = f === 2 ? 4 : 14;
  p("#c89a3a", 45, top, 3, 66 - top); p("#fff2b0", 45, top, 1, 66 - top);
  p("#e2b444", 45, top - 4, 3, 12); p("#e2b444", 41, top - 1, 11, 3);
  p("#e9e6dd", 34, f === 2 ? 30 : 39 + dy, 12, 6); p("#a3161f", 43, f === 2 ? 30 : 39 + dy, 2, 6); p("#f0c8a0", 45, f === 2 ? 31 : 40 + dy, 3, 4);
}

function paintOutside(r: R) {
  for (const x of [34, 186]) {
    r("#8d8378", x - 28, 62, 56, 158); r("#6f665e", x + 18, 62, 10, 158);
    roof(r, "#3d4a6a", x, 14, 48, 31);
    r("#e2b444", x - 1, 2, 3, 14); r("#e2b444", x - 5, 6, 11, 3);
    for (const y of [80, 130]) { arch(r, "#1a1420", x, y, 18, 34); arch(r, "#e2b444", x, y + 4, 10, 28); }
  }
  r("#a59a8c", 62, 90, 96, 130); roof(r, "#a59a8c", 110, 50, 40, 48);
  for (let y = 96; y < 220; y += 10) for (let x = 64 + (y % 20 ? 8 : 0); x < 150; x += 18) r("#8d8378", x, y, 10, 1);
  rose(r, 110, 108, 22);
  arch(r, "#6f665e", 110, 138, 58, 82); arch(r, "#e2b444", 110, 144, 48, 76); arch(r, "#1a0e14", 110, 148, 42, 72);
  arch(r, "#7a4a20", 110, 172, 20, 48);
}

function paintInside(r: R) {
  r("#17121f", 0, 0, 480, 270);
  for (let y = 8; y < GROUND; y += 14) for (let x = y % 28 ? 0 : 14; x < 480; x += 28) r("#221b2e", x, y, 26, 1);
  for (const x of [46, 140, 340, 434]) {
    arch(r, "#6a5a48", x, 36, 46, 134); arch(r, "#2f66c8", x, 41, 38, 126);
    arch(r, "#c8323c", x, 70, 22, 80); r("#e2b444", x - 3, 84, 6, 44); r("#e2b444", x - 10, 96, 20, 6);
    for (let y = 58; y < 166; y += 18) r("#1a1420", x - 19, y, 38, 1);
  }
  rose(r, 240, 66, 46);
  arch(r, "#2a2238", 240, 120, 96, 116); r("#e2b444", 236, 138, 8, 76); r("#e2b444", 220, 154, 40, 8);
  r("#e9e6dd", 206, 214, 68, 22); r("#a3161f", 232, 214, 16, 22);
  for (const x of [0, 93, 188, 292, 387, 480]) {
    r("#4a4058", x - 9, 0, 18, GROUND); r("#6a5e7c", x - 7, 0, 3, GROUND); r("#e2b444", x - 12, 40, 24, 4); r("#2a2238", x - 12, 226, 24, 10);
  }
}

export function installConselheiro(scene: Phaser.Scene) {
  const s = scene as any;
  if (s.level?.act !== 2) return;
  bake(scene, "conselheiro", FW * 5, FH, (r) => { for (let f = 0; f < 5; f++) paintBoss(r, f); });
  bake(scene, "catedral_fora", 220, 220, paintOutside);
  bake(scene, "catedral_dentro", 480, 270, paintInside);
  const tex = scene.textures.get("conselheiro");
  for (let f = 0; f < 5; f++) if (!tex.has(`f${f}`)) tex.add(`f${f}`, 0, f * FW, 0, FW, FH);
  const anims: Record<string, number[]> = { idle: [0, 1], walk: [0, 1], leap: [0], roar: [2], cast: [2], hurt: [3], death: [3, 4] };
  for (const [name, frames] of Object.entries(anims)) {
    const key = `conselheiro_${name}`;
    if (!scene.anims.exists(key)) scene.anims.create({ key, frames: frames.map((f) => ({ key: "conselheiro", frame: `f${f}` })), frameRate: 3, repeat: name === "idle" || name === "walk" ? -1 : 0 });
  }

  const left = s.level.length - 480;
  const facade = scene.add.image(left + 40, GROUND, "catedral_fora").setOrigin(0.5, 1).setDepth(-5.5);
  const balls = [0, 1, 2].map(() => scene.add.image(0, 0, "grace").setDepth(16).setScale(1.2).setVisible(false));
  let boss: any = null, bubble: Phaser.GameObjects.Ellipse, shield = 0, turn = 0, count = 0;
  let hazards: { x: number; dir: number; t: number; ray: boolean; hit: boolean; o: Phaser.GameObjects.Rectangle; core: Phaser.GameObjects.Rectangle }[] = [];
  const set = (b: any, state: string, t: number) => {
    b.state = state; b.t = t; count = 0;
    s.play(b, state === "stun" ? "hurt" : state === "free" ? "idle" : "cast", true);
  };
  const clear = () => { for (const h of hazards) { h.o.destroy(); h.core.destroy(); } hazards = []; };
  const addHazard = (x: number, dir: number, ray: boolean) => {
    const len = dir > 0 ? left + 480 - x : x - left;
    const make = (thick: number, color: number) => ray
      ? scene.add.rectangle(x, GROUND - 12, len, thick, color).setOrigin(dir > 0 ? 0 : 1, 0.5).setDepth(14)
      : scene.add.rectangle(x, GROUND / 2, thick, GROUND, color).setDepth(14);
    hazards.push({ x, dir, ray, t: 0, hit: false, o: make(ray ? 18 : 28, 0xffc833), core: make(ray ? 8 : 12, 0xffffff).setVisible(false) });
    s.sfx.bell();
  };

  const damageEnemy = s.damageEnemy.bind(s);
  s.damageEnemy = (e: any, dmg: number, knock: number, heavy: boolean) => {
    if (e !== boss || shield <= 0) return damageEnemy(e, dmg, knock, heavy);
    shield -= heavy ? 2 : 1;
    s.sfx.clang(); s.sparks.explode(12, e.x, e.y - 30);
    if (shield <= 0) { set(e, "stun", 3.5 * s.rules.bossStun); s.hooks.toast("BARREIRA QUEBRADA!"); }
  };

  s.updateBoss = (b: any, dt: number) => {
    const p = s.player;
    if (!boss) {
      boss = b;
      b.def = { ...b.def, key: "conselheiro" };
      b.spr.setTexture("conselheiro", "f0").setOrigin(0.5, 1);
      b.st = { ...b.st, w: 22, h: 56 };
      b.x = left + 380; b.y = GROUND;
      facade.destroy();
      scene.add.image(left, 0, "catedral_dentro").setOrigin(0).setDepth(-7);
      scene.cameras.main.fadeIn(1200, 0, 0, 0);
      bubble = scene.add.ellipse(0, 0, 54, 72, 0xfff2b0, 0.2).setStrokeStyle(2, 0xffd24a).setDepth(13).setVisible(false);
      set(b, "free", 2);
      s.hooks.toast("O CONSELHEIRO");
    }
    const rage = b.hp <= b.max / 2;
    if (b.dead) {
      clear(); shield = 0; bubble.setVisible(false); balls.forEach((o) => o.setVisible(false));
      s.step(b, dt); s.sync(b); return;
    }
    b.t -= dt; b.vx = 0;
    if (b.state !== "stun") {
      b.face = p.x > b.x ? 1 : -1;
      b.bodyCd = Math.max(0, (b.bodyCd ?? 0) - dt);
      s.bodyContact(b);
    }
    if (b.state === "free" && b.t <= 0 && !p.dead) {
      const next = ["orbs", "beams", "barrier", "orbs", "ray"][turn++ % 5]!;
      set(b, next, next === "ray" ? 1.6 : 0.6);
      if (next === "barrier") { shield = rage ? 5 : 3; s.sfx.roar(); }
      if (next === "ray") addHazard(b.x + b.face * 18, b.face, true);
    } else if (b.state !== "free" && b.t <= 0) {
      if (b.state === "orbs" && count < 3) {
        const spr = scene.add.image(b.x, b.y - 30, "grace").setDepth(15).setScale(1.2);
        s.projs.push({ spr, x: b.x + b.face * 16, y: b.y - 30, vx: b.face * 130, vy: -30, track: rage ? 2.2 : 1.5, w: 10, h: 10, dmg: 14, kind: "grace", life: 3.5, owner: "enemy" });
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
      const thin = live ? 1 : 0.1;
      h.o.setScale(h.ray ? 1 : thin, h.ray ? thin : 1).setAlpha(live ? 0.95 : 0.4 + 0.4 * Math.abs(Math.sin(h.t * 16)));
      h.core.setVisible(live);
      const touching = h.ray ? p.y > GROUND - 14 && (p.x - h.x) * h.dir > 0 : Math.abs(p.x - h.x) < 18;
      if (live && !h.hit && touching) { h.hit = true; s.damagePlayer(18, h.x, 180, h.ray); }
      if (h.t < 1.3) return true;
      h.o.destroy(); h.core.destroy(); return false;
    });
    bubble.setVisible(shield > 0).setPosition(b.x, b.y - 32);
    const time = scene.time.now / 350;
    balls.forEach((o, i) => o
      .setVisible(!(b.state === "orbs" && i < count))
      .setPosition(b.x + b.face * 18 + Math.cos(time + i * 2.1) * 12, b.y - (b.state === "cast" ? 68 : 58) + Math.sin(time + i * 2.1) * 6));
    s.step(b, dt);
    s.sync(b);
  };
}
