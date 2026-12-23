import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

export const HOUSE_W = 72, HOUSE_H = 72, HOUSE_FRAMES = 2;

const OUT = 0x0c0707;
const LIT = 0xffa040, LIT2 = 0xffd88a, GOLD = 0xe2b444;
const mix = (a: number, b: number, t: number): number => {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
};

/** Paints one state of the loot house: closed door (frame 0) or open door with a lit interior (frame 1). */
export function paintHouse(pc: PixelCanvas, open: boolean) {
  const SAND = 0xa98a64, STONE = 0x6e5e4e, ROOF = 0x7e5e3c, WOOD = 0x5a3a20;
  const G = HOUSE_H - 1; // ground line
  const t = rng(4242);

  // ---- main wall: left edge catches the light, right edge falls into shadow
  const wx = 6, wy = 22, ww = 60, wh = G - wy + 1;
  pc.rect(wx, wy, ww, wh, SAND);
  pc.rect(wx, wy, 2, wh, lighten(SAND, 0.16));
  pc.rect(wx + ww - 3, wy, 3, wh, darken(SAND, 0.22));
  pc.rect(wx + ww - 5, wy, 2, wh, darken(SAND, 0.1));
  pc.rect(wx, wy, ww, 1, lighten(SAND, 0.2));
  for (let i = 0; i < 260; i++) pc.px(wx + 2 + t() * (ww - 6), wy + 2 + t() * (wh - 4), t() < 0.55 ? darken(SAND, 0.13) : lighten(SAND, 0.08));
  // shadow cast by the roof lip
  pc.rect(wx, wy + 1, ww, 3, darken(SAND, 0.18));
  pc.rect(wx, wy + 4, ww, 1, darken(SAND, 0.08));
  // plaster cracks and exposed brick patches
  for (const [cx, cy] of [[14, 46], [58, 52], [46, 28]] as [number, number][]) {
    pc.rect(cx, cy, 5, 4, darken(SAND, 0.3));
    for (let j = 0; j < 4; j += 2) pc.rect(cx + (j % 4 ? 1 : 0), cy + j, 3, 1, darken(SAND, 0.42));
  }
  pc.line(40, 24, 37, 30, 1, darken(SAND, 0.4));
  // stone plinth with brick joints
  pc.rect(wx, G - 7, ww, 8, STONE);
  pc.rect(wx, G - 7, ww, 1, lighten(STONE, 0.2));
  for (let y = G - 6; y < G; y += 3) for (let x = wx + ((y / 3) % 2 ? 2 : 7); x < wx + ww; x += 10) pc.rect(x, y, 1, 3, darken(STONE, 0.35));
  pc.rect(wx, G - 4, ww, 1, darken(STONE, 0.3));
  pc.rect(wx + ww - 3, G - 7, 3, 8, darken(STONE, 0.28));

  // ---- flat roof with a tiled parapet, merlons and corner finials
  pc.rect(3, 12, 66, 10, ROOF);
  pc.rect(3, 12, 66, 2, lighten(ROOF, 0.22));
  pc.rect(3, 21, 66, 1, darken(ROOF, 0.4));
  pc.rect(3, 19, 66, 2, darken(ROOF, 0.2));
  for (let x = 4; x < 68; x += 6) pc.rect(x, 15, 3, 3, darken(ROOF, 0.25)); // tile ends
  for (let x = 3; x < 68; x += 8) { pc.rect(x, 8, 5, 4, ROOF); pc.rect(x, 8, 5, 1, lighten(ROOF, 0.25)); pc.rect(x + 4, 8, 1, 4, darken(ROOF, 0.3)); }
  for (const x of [3, 63]) {
    pc.rect(x, 4, 6, 9, darken(ROOF, 0.08)); pc.rect(x, 4, 6, 1, lighten(ROOF, 0.3));
    pc.rect(x + 5, 4, 1, 9, darken(ROOF, 0.32));
    pc.rect(x + 2, 1, 2, 3, GOLD); pc.px(x + 2, 1, LIT2);
  }
  // green banner with a golden crescent, flying from the roof
  pc.rect(35, 1, 1, 8, 0x3a2416);
  pc.rect(36, 1, 12, 7, 0x2a6a3a);
  pc.rect(36, 1, 12, 1, lighten(0x2a6a3a, 0.3));
  pc.rect(36, 7, 12, 1, darken(0x2a6a3a, 0.3));
  pc.disc(41, 4.5, 2.2, GOLD); pc.disc(42.2, 4.2, 1.9, 0x2a6a3a);
  pc.px(45, 4, LIT2);
  // clay jars on the parapet
  for (const [jx, jh] of [[24, 6], [51, 5]] as [number, number][]) {
    pc.rect(jx, 8 - jh + 4, 4, jh, 0x9a4a2a);
    pc.rect(jx + 1, 8 - jh + 3, 2, 1, 0x7a3a1e);
    pc.rect(jx, 8 - jh + 4, 1, jh, lighten(0x9a4a2a, 0.25));
    pc.rect(jx + 3, 8 - jh + 4, 1, jh, darken(0x9a4a2a, 0.3));
  }

  // ---- windows: lit arched glass, open shutters, stone sill and a warm halo on the wall
  const window = (x: number, y: number) => {
    pc.rect(x - 3, y - 3, 14, 17, mix(SAND, LIT, 0.14));
    pc.rect(x - 1, y - 1, 10, 13, mix(SAND, LIT, 0.28));
    pc.rect(x - 1, y - 1, 10, 13, OUT);
    pc.rect(x, y + 2, 8, 9, LIT);
    pc.rect(x + 1, y, 6, 2, LIT); pc.rect(x + 2, y - 1, 4, 1, LIT);
    pc.rect(x, y + 2, 8, 1, LIT2); pc.rect(x, y + 10, 8, 1, darken(LIT, 0.2));
    pc.rect(x + 4, y, 1, 11, darken(LIT, 0.45)); pc.rect(x, y + 5, 8, 1, darken(LIT, 0.45)); // muntins
    pc.px(x + 1, y + 3, 0xffffff);
    pc.rect(x - 4, y + 1, 3, 10, 0x4a2a16); pc.rect(x - 4, y + 1, 1, 10, 0x6a3e20);
    pc.rect(x + 9, y + 1, 3, 10, 0x3a2010); pc.rect(x + 11, y + 1, 1, 10, 0x24140a);
    for (let k = 0; k < 10; k += 3) { pc.rect(x - 4, y + 2 + k, 3, 1, 0x2a1a0e); pc.rect(x + 9, y + 2 + k, 3, 1, 0x1e1008); }
    pc.rect(x - 3, y + 12, 14, 2, lighten(STONE, 0.15)); pc.rect(x - 3, y + 14, 14, 1, darken(STONE, 0.4));
  };
  window(13, 31);
  window(52, 31);

  // ---- door: stone arch of alternating voussoirs, then either planks or a lit interior
  const dx = 28, dw = 16, dTop = 42, dBot = G - 7;
  const arcCx = dx + dw / 2, arcCy = dTop;
  for (let a = Math.PI; a <= Math.PI * 2 + 0.001; a += 0.16) {
    const col = Math.round((a - Math.PI) / 0.16) % 2 ? lighten(STONE, 0.28) : lighten(STONE, 0.1);
    for (let r = 8; r <= 11; r++) pc.px(arcCx + Math.cos(a) * r, arcCy + Math.sin(a) * r, col);
  }
  pc.rect(dx - 3, dTop, 3, dBot - dTop + 1, lighten(STONE, 0.14)); pc.rect(dx + dw, dTop, 3, dBot - dTop + 1, darken(STONE, 0.1));
  pc.rect(dx - 3, dTop, 1, dBot - dTop + 1, lighten(STONE, 0.3));
  // outline of the opening
  pc.rect(dx - 1, dTop, 1, dBot - dTop + 1, OUT); pc.rect(dx + dw, dTop, 1, dBot - dTop + 1, OUT);
  for (let a = Math.PI; a <= Math.PI * 2 + 0.001; a += 0.05) pc.px(arcCx + Math.cos(a) * 8.5, arcCy + Math.sin(a) * 8.5, OUT);

  const opening = (x: number, y: number) => ((x - arcCx) ** 2 + (y - arcCy) ** 2 <= 8 * 8) || (y >= arcCy && x >= dx && x < dx + dw);
  if (!open) {
    for (let y = dTop - 8; y <= dBot; y++) for (let x = dx; x < dx + dw; x++) if (opening(x, y)) pc.px(x, y, (x - dx) % 4 === 3 ? darken(WOOD, 0.32) : (x - dx) % 4 === 0 ? lighten(WOOD, 0.14) : WOOD);
    for (const sy of [dTop + 3, dTop + 13]) { pc.rect(dx, sy, dw, 2, 0x26262c); pc.rect(dx, sy, dw, 1, 0x4a4a54); }
    for (let x = dx + 2; x < dx + dw - 1; x += 4) { pc.px(x, dTop + 3, 0xa0a0a8); pc.px(x, dTop + 13, 0xa0a0a8); }
    pc.disc(dx + dw - 4, dTop + 8, 1.4, GOLD); pc.px(dx + dw - 5, dTop + 7, LIT2);
    pc.rect(dx + dw / 2, dTop - 8, 1, 7, darken(WOOD, 0.45));
  } else {
    for (let y = dTop - 8; y <= dBot; y++) for (let x = dx; x < dx + dw; x++) if (opening(x, y)) {
      const k = (y - (dTop - 8)) / (dBot - dTop + 8);
      pc.px(x, y, mix(0x2a1208, 0x9a5420, Math.pow(k, 1.6)));
    }
    // a shelf with jars inside and a warm glow pooling on the floor
    pc.rect(dx + 2, dTop + 6, 8, 1, 0x4a2a14); pc.rect(dx + 3, dTop + 3, 2, 3, 0x7a3a1e); pc.rect(dx + 7, dTop + 4, 2, 2, 0xb08a4a);
    pc.rect(dx + 3, dBot - 3, dw - 4, 3, 0xd0883a); pc.rect(dx + 5, dBot - 2, dw - 8, 2, LIT2);
    // the door leaf, swung inward on its hinges (left side)
    pc.poly([[dx - 1, dTop - 1], [dx + 3, dTop + 2], [dx + 3, dBot - 2], [dx - 1, dBot]], WOOD);
    pc.rect(dx - 1, dTop - 1, 1, dBot - dTop + 2, lighten(WOOD, 0.2));
    pc.rect(dx + 2, dTop + 2, 1, dBot - dTop - 4, darken(WOOD, 0.4));
    pc.rect(dx, dTop + 4, 3, 1, 0x26262c); pc.rect(dx, dTop + 13, 3, 1, 0x26262c);
    // light spilling onto the ground
    pc.rect(dx - 2, G - 1, dw + 6, 1, 0x7a4a24);
    pc.rect(dx + 1, G, dw + 1, 1, 0xa8682c);
  }

  // ---- striped cloth awning over the door
  const AW1 = 0x8a2228, AW2 = 0xe0d4b8;
  pc.rect(dx - 5, 26, dw + 10, 7, AW1);
  for (let x = dx - 5; x < dx + dw + 5; x += 4) pc.rect(x, 26, 2, 7, AW2);
  pc.rect(dx - 5, 26, dw + 10, 1, lighten(AW1, 0.3));
  for (let x = dx - 5; x < dx + dw + 5; x += 2) { pc.rect(x, 33, 2, 1 + ((x / 2) % 2), (x / 2) % 2 ? AW2 : AW1); }
  pc.rect(dx - 5, 33, dw + 10, 1, darken(AW1, 0.3));
  pc.rect(dx - 6, 26, 1, 8, OUT); pc.rect(dx + dw + 5, 26, 1, 8, OUT);
  pc.rect(dx - 5, 34, dw + 10, 1, darken(SAND, 0.4)); // shadow under the awning

  // ---- hanging lantern + barrel and a clay pot at the base
  pc.disc(52.5, 45, 4.6, mix(SAND, LIT, 0.16));
  pc.rect(50, 40, 3, 1, 0x26262c); pc.rect(52, 40, 1, 3, 0x26262c);
  pc.rect(51, 43, 3, 4, LIT); pc.rect(52, 44, 1, 2, LIT2); pc.rect(51, 43, 3, 1, 0x26262c); pc.rect(51, 47, 3, 1, 0x26262c);
  pc.rect(56, 60, 10, 11, 0x6a4424); pc.rect(56, 60, 10, 1, lighten(0x6a4424, 0.3));
  pc.rect(56, 63, 10, 1, 0x26262c); pc.rect(56, 68, 10, 1, 0x26262c);
  pc.rect(57, 60, 1, 11, lighten(0x6a4424, 0.2)); pc.rect(64, 60, 2, 11, darken(0x6a4424, 0.35));
  pc.rect(8, 64, 6, 7, 0x9a4a2a); pc.rect(9, 63, 4, 1, 0x7a3a1e); pc.rect(8, 64, 1, 7, lighten(0x9a4a2a, 0.25)); pc.rect(13, 64, 1, 7, darken(0x9a4a2a, 0.3));

  pc.outline(OUT);
}

export function bakeHouse(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = HOUSE_W * HOUSE_FRAMES; canvas.height = HOUSE_H;
  const ctx = canvas.getContext("2d")!;
  for (let f = 0; f < HOUSE_FRAMES; f++) {
    const pc = new PixelCanvas(HOUSE_W, HOUSE_H);
    paintHouse(pc, f === 1);
    pc.blitTo(ctx, f * HOUSE_W, 0);
  }
  return canvas;
}
