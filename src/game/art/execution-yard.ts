import type Phaser from "phaser";
import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

/** Arena do Carrasco de Ferro: patio de execucao com guilhotina. Plugs into the running scene, like atmosphere.ts. */
const OUT = 0x0c0707, WOOD = 0x5e4030, EDGE = 0x92704a, IRON = 0x3a3e48, STEEL = 0xb8c0cc;
const CLOTH = 0x5c141c, STONE = 0x2b2630, GOLD = 0xa8843a;
const WALL_W = 520, WALL_H = 130;

/** Scaffold deck with posts, bracing and ladder. Ladder position matches GameScene.ladderAt. */
function paintDeck(pc: PixelCanvas, w: number, h: number, top: number) {
  const cx = Math.round(w * 0.48) + 8;
  for (let y = top + 10; y < top + h - 8; y += 34) {
    const end = Math.min(top + h - 3, y + 30);
    pc.line(10, y, w - 2, end, 3, darken(WOOD, 0.3));
    pc.line(w - 2, y, 10, end, 3, darken(WOOD, 0.15));
  }
  for (const x of [6, w - 4]) {
    pc.rect(x, top + 6, 6, h - 6, WOOD);
    pc.rect(x, top + 6, 1, h - 6, EDGE);
    pc.rect(x - 2, top + h - 4, 10, 4, IRON);
  }
  for (let x = 4; x < w + 4; x += 9) {
    const pw = Math.min(8, w + 4 - x);
    pc.rect(x, top, pw, 7, WOOD);
    pc.rect(x, top, pw, 1, lighten(EDGE, 0.15));
    pc.px(x + 2, top + 3, STEEL);
  }
  pc.rect(4, top + 7, w, 2, IRON);
  for (const x of [cx - 8, cx + 6]) {
    pc.rect(x, top + 8, 3, h - 8, WOOD);
    pc.rect(x, top + 8, 1, h - 8, EDGE);
  }
  for (let y = top + 14; y < top + h; y += 9) {
    pc.rect(cx - 9, y, 19, 2, EDGE);
    pc.rect(cx - 8, y + 2, 17, 1, darken(WOOD, 0.4));
  }
}

function paintGuillotine(w: number, h: number, top: number) {
  const pc = new PixelCanvas(w + 8, top + h);
  const cx = Math.round(w * 0.48) + 8;
  // tattered red drape with an iron cross under the blade side
  const dx = cx + 14, dw = w - 6 - dx;
  for (let i = 0; i < dw; i++) {
    const len = 30 + ((i * 7) % 9) - (i % 11 === 0 ? 8 : 0);
    pc.rect(dx + i, top + 9, 1, len, i % 10 < 3 ? darken(CLOTH, 0.3) : CLOTH);
  }
  pc.rect(dx + Math.floor(dw / 2) - 1, top + 14, 3, 18, IRON);
  pc.rect(dx + Math.floor(dw / 2) - 6, top + 19, 13, 3, IRON);
  paintDeck(pc, w, h, top);
  const a = w - 34, b = w - 10;
  for (const x of [a, b]) {
    pc.rect(x, top - 72, 5, 72, WOOD);
    pc.rect(x, top - 72, 1, 72, EDGE);
    pc.rect(x + 4, top - 72, 1, 72, darken(WOOD, 0.4));
    for (const y of [top - 60, top - 24]) pc.rect(x - 1, y, 7, 3, IRON);
  }
  pc.line(a - 9, top - 1, a, top - 22, 3, darken(WOOD, 0.2));
  pc.rect(a - 5, top - 77, b - a + 15, 7, WOOD);
  pc.rect(a - 5, top - 77, b - a + 15, 1, lighten(EDGE, 0.2));
  for (const x of [a - 5, b + 7]) pc.rect(x, top - 77, 3, 7, IRON);
  // lunette (neck board)
  pc.rect(a + 5, top - 13, b - a - 5, 11, darken(WOOD, 0.12));
  pc.rect(a + 5, top - 13, b - a - 5, 1, EDGE);
  pc.rect(a + 5, top - 8, b - a - 5, 1, OUT);
  pc.disc(a + 14, top - 8, 3, OUT);
  pc.rect(a - 4, top - 3, b - a + 13, 3, IRON);
  // wicker basket
  pc.rect(b + 7, top - 9, 10, 9, 0x7a5a32);
  for (let y = top - 8; y < top; y += 3) pc.rect(b + 7, y, 10, 1, 0x4a341c);
  pc.rect(b + 6, top - 10, 12, 2, 0x9a7a46);
  pc.outline(OUT);
  return pc;
}

/** Second deck: headsman's block with the great axe buried in it. */
function paintBlockDeck(w: number, h: number, top: number) {
  const pc = new PixelCanvas(w + 8, top + h);
  paintDeck(pc, w, h, top);
  pc.rect(10, top - 12, 18, 12, darken(WOOD, 0.1));
  pc.rect(10, top - 12, 18, 2, EDGE);
  pc.rect(10, top - 5, 18, 2, IRON);
  pc.line(19, top - 14, 31, top - 31, 2, EDGE);
  pc.poly([[10, top - 20], [21, top - 19], [22, top - 11], [15, top - 11]], IRON);
  pc.line(10, top - 20, 15, top - 12, 1, STEEL);
  pc.px(18, top - 11, 0x6a1418);
  pc.px(19, top - 10, 0x6a1418);
  pc.outline(OUT);
  return pc;
}

function paintBlade() {
  const pc = new PixelCanvas(19, 20);
  pc.rect(0, 0, 19, 7, IRON);
  pc.rect(0, 0, 19, 1, lighten(IRON, 0.3));
  for (const x of [3, 9, 15]) pc.px(x, 3, STEEL);
  pc.poly([[1, 7], [18, 7], [18, 19], [1, 11]], 0x78808e);
  pc.line(1, 11, 17, 18, 1, lighten(STEEL, 0.4));
  for (const [x, y] of [[11, 14], [12, 15], [14, 16], [14, 15]]) pc.px(x!, y!, 0x6a1418);
  return pc;
}

/** Low ruined wall: dark and desaturated on purpose, so fighters stay readable. */
function paintWall() {
  const pc = new PixelCanvas(WALL_W, WALL_H);
  const arches = [130, 340];
  const inArch = (x: number, y: number, c: number, r: number) =>
    Math.hypot(x - c - 18, y - 88) <= r && Math.hypot(x - c + 18, y - 88) <= r;
  const r = rng(1291);
  const tones = Array.from({ length: 64 }, () => (r() - 0.5) * 0.24);
  for (let x = 0; x < WALL_W; x++) {
    // the left end crumbles away so the arena never starts with a hard edge
    const top = x < 90 ? 118 - Math.floor(x / 8) * 6 + ((x * 3) % 5) : x % 24 < 14 ? 42 : 50;
    for (let y = top; y < WALL_H; y++) {
      const arch = arches.find((c) => inArch(x, y, c, 36));
      if (arch !== undefined) {
        if ((x - arch + 21) % 7 === 0 || y % 14 === 0) pc.px(x, y, 0x17141a);
        continue;
      }
      const row = Math.floor(y / 8), off = x + (row % 2) * 8;
      const tone = tones[(row * 13 + Math.floor(off / 16) * 7) % 64]!;
      let c = tone > 0 ? lighten(STONE, tone) : darken(STONE, -tone);
      if (y % 8 === 0 || off % 16 === 0) c = darken(STONE, 0.4);
      if (arches.some((a) => inArch(x, y, a, 41))) c = y % 9 ? 0x403a48 : 0x221e28;
      if (y === top) c = lighten(STONE, 0.22);
      if (y > 116) c = darken(c, 0.25);
      pc.px(x, y, c);
    }
  }
  // banners with the iron cross, matching the Carrasco's dark red cape
  for (const x of [196, 440]) {
    pc.rect(x - 3, 54, 24, 2, IRON);
    for (let i = 0; i < 18; i++) pc.rect(x + i, 56, 1, 40 + Math.abs(i - 9) - ((i * 5) % 4), i % 6 < 2 ? darken(CLOTH, 0.28) : CLOTH);
    pc.rect(x, 58, 18, 1, GOLD);
    pc.rect(x + 8, 64, 3, 22, 0x17141a);
    pc.rect(x + 3, 70, 13, 3, 0x17141a);
  }
  // one empty gibbet cage on an iron bracket
  pc.rect(384, 56, 16, 2, IRON);
  for (let y = 58; y < 70; y += 3) pc.rect(397, y, 1, 2, STEEL);
  for (const y of [70, 80, 92]) pc.rect(390, y, 15, 2, IRON);
  for (const x of [390, 394, 400, 404]) pc.rect(x, 70, 1, 23, IRON);
  return pc;
}

function paintBrazier(f: number) {
  const pc = new PixelCanvas(22, 40);
  pc.line(6, 26, 3, 39, 2, IRON);
  pc.line(15, 26, 18, 39, 2, IRON);
  pc.line(11, 26, 11, 37, 2, darken(IRON, 0.3));
  pc.poly([[2, 19], [20, 19], [16, 27], [6, 27]], IRON);
  pc.rect(2, 19, 18, 2, 0x6a6e78);
  const s = [0, 2, -2][f]!;
  pc.poly([[4, 19], [18, 19], [15, 11], [11 + s, 2 + f], [7, 11]], 0xc8461a);
  pc.poly([[6, 19], [16, 19], [13, 13], [11 - s, 7], [9, 13]], 0xff8a2a);
  pc.poly([[8, 19], [14, 19], [11 + s / 2, 12]], 0xffd24a);
  pc.outline(OUT);
  return pc;
}

type Plat = { x: number; y: number; w: number };
type YardScene = Phaser.Scene & {
  plats: Plat[];
  skyline: Phaser.GameObjects.TileSprite[];
  bossStarted: boolean;
  boss: null | { state: string; dead: boolean; def: { key: string } };
  sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  sfx: { clang(): void };
  step(f: { kind: string }, dt: number, drop?: boolean): boolean;
};

export function installExecutionYard(scene: Phaser.Scene, o: { length: number; W: number; ground: number }) {
  const s = scene as unknown as YardScene;
  const left = o.length - o.W, ground = o.ground;
  const add = (key: string, pc: PixelCanvas) => {
    if (scene.textures.exists(key)) return key;
    const c = document.createElement("canvas");
    c.width = pc.w; c.height = pc.h;
    pc.blitTo(c.getContext("2d")!, 0, 0);
    scene.textures.addCanvas(key, c);
    return key;
  };

  // remove the generic wooden towers and road banners inside the arena
  for (const obj of scene.children.list) {
    const img = obj as Phaser.GameObjects.Image;
    const key = img.texture?.key ?? "";
    if (img.x >= left - 40 && (key.startsWith("siege_") || key.startsWith("flags_"))) img.setVisible(false);
  }

  scene.add.image(left - 40, ground - WALL_H, add("yard_wall", paintWall())).setOrigin(0).setDepth(-5.5);

  [0, 1, 2].forEach((f) => add(`yard_brazier${f}`, paintBrazier(f)));
  if (!scene.anims.exists("yard_fire")) {
    scene.anims.create({ key: "yard_fire", frames: [0, 1, 0, 2].map((f) => ({ key: `yard_brazier${f}` })), frameRate: 9, repeat: -1 });
  }
  const fires = [left + 32, left + 332].map((x) => {
    const spr = scene.add.sprite(x, ground, "yard_brazier0").setOrigin(0.5, 1).setDepth(-4.5).play("yard_fire");
    const glow = scene.add.image(x, ground - 28, "glow").setBlendMode("ADD").setDepth(-2).setAlpha(0.3).setScale(1.4);
    scene.tweens.add({ targets: glow, alpha: 0.48, duration: 170, yoyo: true, repeat: -1 });
    return { spr, glow };
  });

  const decks = s.plats.filter((p) => p.x >= left && p.w > 20).sort((a, b) => a.x - b.x);
  const main = decks[0], side = decks[1];
  if (!main) return;
  main.x -= 32; main.w = 120; // wider walkable deck to hold the guillotine
  const top = 78, h = ground - main.y;
  scene.add.image(main.x - 4, main.y - top, add("yard_guillotine", paintGuillotine(main.w, h, top))).setOrigin(0).setDepth(6);
  if (side) scene.add.image(side.x - 4, side.y - 34, add("yard_block", paintBlockDeck(side.w, ground - side.y, 34))).setOrigin(0).setDepth(6);

  // animated blade: purely visual, it never damages anyone
  const bx = main.x - 4 + main.w - 29, high = main.y - 69, low = main.y - 30;
  const rope = scene.add.rectangle(bx + 9, main.y - top + 2, 1, 1, 0xb8a078).setOrigin(0).setDepth(6.1);
  const blade = scene.add.image(bx, high, add("yard_blade", paintBlade())).setOrigin(0).setDepth(6.2);
  let busy = false;
  const chop = () => {
    if (busy) return;
    busy = true;
    scene.tweens.add({
      targets: blade, y: low, duration: 130, ease: "Quad.in",
      onComplete: () => {
        s.sfx.clang();
        s.sparks.explode(14, bx + 9, low + 18);
        scene.cameras.main.shake(120, 0.004);
        scene.tweens.add({ targets: blade, y: high, delay: 900, duration: 2200, onComplete: () => { busy = false; } });
      },
    });
  };

  // the Carrasco is three times Malik's height: he never perches on the decks
  const step = s.step.bind(s);
  s.step = (f, dt, drop) => step(f, dt, drop || f.kind === "boss");

  let last = "", raged = false, dead = false, dimmed = false;
  scene.events.on("update", () => {
    rope.displayHeight = Math.max(1, blade.y - rope.y);
    if (s.bossStarted && !dimmed) {
      dimmed = true; // calm the city skyline so the arena stands out
      if (s.skyline[0]) scene.tweens.add({ targets: s.skyline[0], alpha: 0.2, duration: 900 });
    }
    const boss = s.boss;
    if (!boss) return;
    if (last === "intro" && boss.state !== "intro") chop(); // his landing drops the blade
    last = boss.state;
    if (!raged && boss.def.key === "carrasco_rage") {
      raged = true;
      chop();
      for (const f of fires) { f.spr.setScale(1.25); f.glow.setTint(0xff5a3a).setScale(1.9); }
    }
    if (!dead && boss.dead) { dead = true; chop(); }
  });
}
