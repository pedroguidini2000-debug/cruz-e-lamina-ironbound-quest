import type Phaser from "phaser";
import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

/** Interior da catedral (arena do Conselheiro): nave escura, cruz, vitrais, velas e lustres. */
const W = 480, H = 236;
const STONE = 0x201f2d, IRON = 0x3a3e48, GOLD = 0xb09252, WAX = 0xe8dcc0, WOOD = 0x3a2418, OUT = 0x0c0707;
const GLASS = [0x65283e, 0x293c65, 0x88703d, 0x344c52];
const WINDOWS = [56, 132, 348, 424];
const COLUMNS = [12, 94, 170, 310, 386, 468];
const STANDS = [34, 118, 362, 446];
const ALTAR = [200, 210, 220, 258, 268, 278];
const candleH = (x: number) => 10 + (x % 3) * 3;

/** Arco ogival: dois círculos cruzados acima da linha sp, paredes retas abaixo. */
const inArch = (x: number, y: number, c: number, sp: number, hw: number) =>
  y >= sp ? Math.abs(x - c) <= hw : Math.hypot(x - c + hw * 0.6, y - sp) <= hw * 1.6 && Math.hypot(x - c - hw * 0.6, y - sp) <= hw * 1.6;

function paintWall() {
  const pc = new PixelCanvas(W, H);
  const r = rng(77);
  const tones = Array.from({ length: 64 }, () => (r() - 0.5) * 0.3);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const row = Math.floor(y / 10), off = x + (row % 2) * 11;
    const t = tones[(row * 13 + Math.floor(off / 22) * 7) % 64]!;
    let c = t > 0 ? lighten(STONE, t) : darken(STONE, -t);
    if (y % 10 === 0 || off % 22 === 0) c = darken(STONE, 0.45);
    else if (y % 10 === 1) c = lighten(c, 0.08);
    if (inArch(x, y, 240, 108, 60)) c = y % 7 ? 0x4a4052 : 0x2e2838;
    if (inArch(x, y, 240, 108, 52)) {
      const d = Math.hypot(x - 240, y - 100);
      c = d < 38 ? 0x2c1c28 : d < 58 ? 0x1f1421 : 0x130d19;
    }
    WINDOWS.forEach((w, i) => {
      if (y > 160 || !inArch(x, y, w, 76, 21)) return;
      c = 0x4a4052;
      if (y > 155 || !inArch(x, y, w, 76, 17)) return;
      const a = x + y, b = x - y + 440;
      const pane = GLASS[(i + Math.floor(a / 11) + Math.floor(b / 11)) % 4]!;
      c = a % 11 === 0 || b % 11 === 0 || x === w ? OUT : y < 84 ? lighten(pane, 0.25) : pane;
    });
    if (y < 48) c = darken(c, (48 - y) / 70);
    if ((x * 13 + y * 7) % 89 === 0) c = darken(c, 0.15);
    pc.px(x, y, c);
  }
  // nervuras da abóbada
  for (const i of [0, 1, 3, 4]) {
    const a = COLUMNS[i]!, b = COLUMNS[i + 1]!, m = Math.round((a + b) / 2);
    pc.line(a, 36, m, 6, 3, 0x3c3448);
    pc.line(m, 6, b, 36, 3, 0x3c3448);
  }
  // colunas com volume
  for (const cx of COLUMNS) {
    for (let dx = -9; dx < 9; dx++) {
      const k = (dx + 9) / 18;
      pc.rect(cx + dx, 36, 1, H - 36, k < 0.4 ? lighten(STONE, 0.28 - Math.abs(k - 0.22)) : darken(STONE, (k - 0.4) * 0.9));
    }
    pc.rect(cx - 12, 34, 24, 5, lighten(STONE, 0.32));
    pc.rect(cx - 10, 39, 20, 3, darken(STONE, 0.3));
    pc.rect(cx - 12, H - 12, 24, 12, lighten(STONE, 0.12));
    for (let y = 45; y < H - 12; y += 28) pc.rect(cx - 8, y, 16, 1, 0x15141f);
    pc.rect(cx - 4, 42, 2, H - 56, 0x4b4553);
    pc.rect(cx + 5, 42, 2, H - 56, 0x15141f);
  }
  // Recessed ritual banners flank, but never obscure, the central cross.
  for (const x of [184, 284]) {
    pc.poly([[x, 57], [x + 12, 57], [x + 12, 164], [x + 6, 173], [x, 164]], 0x481c2d);
    pc.rect(x + 2, 58, 1, 104, 0x743045); pc.rect(x + 9, 58, 2, 104, 0x281421);
    pc.rect(x - 2, 55, 16, 2, GOLD); pc.rect(x + 5, 75, 2, 25, GOLD); pc.rect(x + 1, 81, 10, 2, GOLD);
  }
  // a grande cruz ao fundo
  pc.rect(229, 32, 24, 167, OUT); pc.rect(197, 71, 87, 22, OUT);
  pc.rect(232, 34, 18, 164, WOOD); pc.rect(199, 74, 82, 16, WOOD);
  pc.rect(232, 34, 3, 164, GOLD); pc.rect(199, 74, 82, 3, GOLD);
  pc.rect(247, 35, 3, 163, darken(GOLD, 0.55)); pc.rect(200, 87, 81, 3, darken(GOLD, 0.55));
  pc.rect(236, 35, 2, 161, 0x785632); pc.rect(202, 78, 76, 2, 0x785632);
  for (let y = 40; y < 191; y += 13) pc.line(241, y, 244, y + 7, 1, 0x271b1a);
  for (const [x, y] of [[240, 40], [205, 82], [274, 82], [240, 185]]) pc.disc(x!, y!, 1, 0xe3c681);
  pc.disc(240, 82, 7, GOLD); pc.disc(240, 82, 5, 0x642637); pc.disc(238, 80, 2, 0xa65251);
  // altar
  pc.rect(194, 200, 92, 36, 0x39303e);
  pc.rect(190, 196, 100, 6, WAX);
  pc.rect(228, 196, 24, 40, 0x6a1620);
  pc.rect(228, 212, 24, 2, GOLD);
  for (const x of ALTAR) pc.rect(x, 196 - candleH(x), 3, candleH(x), WAX);
  // castiçais de chão
  for (const x of STANDS) {
    pc.rect(x, 190, 2, 46, IRON);
    pc.rect(x - 8, 190, 19, 2, IRON);
    pc.rect(x - 5, 233, 12, 3, IRON);
    for (const d of [-8, 0, 8]) pc.rect(x + d, d ? 181 : 177, 3, d ? 9 : 13, WAX);
  }
  // Carved altar panels and worn steps catch the candlelight.
  for (const x of [202, 214, 264, 276]) {
    pc.rect(x, 207, 5, 21, 0x211b2a); pc.rect(x, 207, 1, 21, 0x625260);
  }
  for (let i = 0; i < 3; i++) pc.rect(186 - i * 7, 230 + i * 2, 108 + i * 14, 2, i % 2 ? 0x28232f : 0x514653);
  return pc;
}

function paintFlame(f: number) {
  const pc = new PixelCanvas(5, 9);
  pc.poly([[0, 6], [4, 6], [f === 1 ? 3 : f === 2 ? 1 : 2, f]], 0xff8a2a);
  pc.rect(1, 5, 3, 3, 0xffd24a);
  pc.px(2, 6, 0xfff2b0);
  return pc;
}

function paintChandelier() {
  const pc = new PixelCanvas(48, 60);
  for (let y = 0; y < 34; y += 4) pc.rect(23, y, 2, 3, 0x6a6e78);
  pc.line(23, 34, 4, 48, 1, IRON);
  pc.line(24, 34, 43, 48, 1, IRON);
  pc.rect(2, 48, 44, 3, GOLD);
  pc.rect(4, 51, 40, 2, darken(GOLD, 0.45));
  for (const x of [3, 13, 22, 31, 42]) pc.rect(x, 41, 3, 7, WAX);
  pc.disc(24, 55, 2, GOLD);
  return pc;
}

export function installCathedral(scene: Phaser.Scene, left: number) {
  const add = (key: string, pc: PixelCanvas) => {
    if (scene.textures.exists(key)) return key;
    const c = document.createElement("canvas");
    c.width = pc.w; c.height = pc.h;
    pc.blitTo(c.getContext("2d")!, 0, 0);
    scene.textures.addCanvas(key, c);
    return key;
  };

  // tira da arena as tochas, torres e bandeiras da rua
  for (const obj of scene.children.list) {
    const img = obj as Phaser.GameObjects.Image;
    const key = img.texture?.key ?? "";
    if (img.x >= left - 40 && (key === "torch" || key === "glow" || key.startsWith("siege_") || key.startsWith("flags_"))) img.setVisible(false);
  }
  scene.add.image(left, 0, add("cath_wall", paintWall())).setOrigin(0).setDepth(-5.7);
  const floor = new PixelCanvas(W, 34);
  for (let y = 0; y < 34; y++) for (let x = 0; x < W; x++) {
    const seam = y % 9 === 0 || (x + Math.floor(y / 9) * 19) % 38 === 0;
    floor.px(x, y, seam ? 0x151420 : (x * 17 + y * 11) % 37 === 0 ? 0x48404a : 0x302b38);
  }
  floor.rect(0, 0, W, 1, 0x7e6c67);
  scene.add.image(left, H, add("cath_floor", floor)).setOrigin(0).setDepth(-1);

  const glow = (x: number, y: number, scale: number, alpha: number) => {
    const g = scene.add.image(x, y, "glow").setBlendMode("ADD").setDepth(-2).setScale(scale).setAlpha(alpha);
    scene.tweens.add({ targets: g, alpha: alpha * 1.6, scale: scale * 1.08, duration: 130 + ((x * 7) % 160), yoyo: true, repeat: -1 });
    return g;
  };

  // luz colorida entrando pelos vitrais
  if (!scene.textures.exists("cath_shaft")) {
    const c = document.createElement("canvas");
    c.width = 140; c.height = 180;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 180);
    g.addColorStop(0, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(42, 0); ctx.lineTo(140, 180); ctx.lineTo(58, 180); ctx.fill();
    scene.textures.addCanvas("cath_shaft", c);
  }
  WINDOWS.forEach((w, i) => {
    const right = w > 240;
    const ray = scene.add.image(left + w - (right ? 113 : 27), 58, "cath_shaft").setOrigin(0).setFlipX(right)
      .setTint(lighten(GLASS[i]!, 0.45)).setBlendMode("ADD").setDepth(-2.5).setAlpha(0.14);
    scene.tweens.add({ targets: ray, alpha: 0.32, duration: 2200 + i * 450, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  });
  scene.add.particles(0, 0, "px", {
    x: { min: left, max: left + W }, y: { min: 60, max: 200 }, speedX: { min: -4, max: 4 }, speedY: { min: 3, max: 10 },
    lifespan: 4000, alpha: { start: 0.7, end: 0 }, tint: 0xfff2b0, frequency: 120,
  }).setDepth(-1.5);

  // velas
  [0, 1, 2].forEach((f) => add(`cath_flame${f}`, paintFlame(f)));
  if (!scene.anims.exists("cath_fire")) scene.anims.create({ key: "cath_fire", frames: [0, 1, 0, 2].map((f) => ({ key: `cath_flame${f}` })), frameRate: 10, repeat: -1 });
  const flame = (x: number, y: number) => {
    const f = scene.add.sprite(x, y, "cath_flame0").setOrigin(0.5, 1).setDepth(-3).play("cath_fire");
    f.anims.setProgress(((Math.abs(x) * 13) % 100) / 100);
    return f;
  };
  for (const x of ALTAR) flame(left + x + 1, 197 - candleH(x));
  for (const x of STANDS) {
    for (const d of [-8, 0, 8]) flame(left + x + d + 1, d ? 182 : 178);
    glow(left + x, 176, 0.7, 0.22);
  }
  glow(left + 240, 184, 1.1, 0.2);
  glow(left + 240, 82, 1.9, 0.16).setTint(0xffe2a0);
  const crossLight = scene.add.image(left + 240, 82, "glow").setTint(0xffe5ac).setBlendMode("ADD").setDepth(-2).setScale(2.6).setAlpha(0);
  // Slow incense drifting at the feet; never conceals combat silhouettes.
  scene.add.particles(0, 0, "px", {
    x: { min: left + 190, max: left + 290 }, y: 218,
    speedX: { min: -5, max: 5 }, speedY: { min: -15, max: -8 },
    lifespan: 2800, scale: { start: 1, end: 5 }, alpha: { start: 0.16, end: 0 },
    tint: 0x9f96ab, frequency: 200,
  }).setDepth(-1.5);

  // lustres balançando
  add("cath_chandelier", paintChandelier());
  [130, 350].forEach((x, i) => {
    const light = scene.add.image(0, 44, "glow").setBlendMode("ADD").setAlpha(0.3);
    const candles = [3, 13, 22, 31, 42].map((cx) => flame(cx - 23, 42));
    const lamp = scene.add.container(left + x, -4, [light, scene.add.image(0, 0, "cath_chandelier").setOrigin(0.5, 0), ...candles]).setDepth(-3).setAngle(-5);
    scene.tweens.add({ targets: lamp, angle: 5, duration: 1900 + i * 300, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  });
  return () => {
    scene.tweens.killTweensOf(crossLight);
    crossLight.setAlpha(0.65);
    scene.tweens.add({ targets: crossLight, alpha: 0, duration: 320, ease: "Quad.easeOut" });
  };
}
