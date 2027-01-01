import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

export const COUNSELLOR_W = 64, COUNSELLOR_H = 80, COUNSELLOR_FRAMES = 12;
const OUT = 0x100e19, IVORY = 0xd8d5c9, GOLD = 0xb8974f, RED = 0x791f32;

/** Separate hand-painted poses; the combat clock and hurtbox remain unchanged. */
export function paintCounsellor(frame: number) {
  const pc = new PixelCanvas(COUNSELLOR_W, COUNSELLOR_H);
  const casting = frame >= 4 && frame <= 7;
  const hurt = frame === 8 || frame === 9;
  const dy = hurt ? 4 : [0, 1, 1, 0][frame % 4]!;
  const sway = [0, 1, 0, -1][frame % 4]!;
  if (frame >= 10) {
    pc.poly([[7, 73], [19, 62], [39, 65], [53, 76], [52, 78], [7, 78]], IVORY);
    for (let x = 12; x < 50; x += 5) pc.line(x, 71, x + 4, 77, 2, 0x929096);
    pc.ellipse(46, 68, 6, 5, 0xe4b18a); pc.line(6, 78, 54, 78, 2, RED);
    pc.line(12, 60, 57, 74, 2, GOLD);
    pc.outline(OUT); return pc;
  }
  // Iron halo: dark outer ring, silver rim and small engraved studs.
  pc.disc(28, 20 + dy, 16, OUT); pc.disc(28, 20 + dy, 15, 0x555666);
  pc.disc(28, 20 + dy, 13, 0xaaa7a2); pc.disc(28, 20 + dy, 12, OUT);
  for (let a = 0; a < 8; a++) {
    const angle = a * Math.PI / 4;
    pc.px(28 + Math.cos(angle) * 14, 20 + dy + Math.sin(angle) * 14, 0xe4d7b1);
  }
  // Flowing mantle, sculpted silhouette and folds that change with breathing.
  pc.poly([[20, 32 + dy], [36, 32 + dy], [42, 45], [49 + sway, 76], [43, 79], [9, 78], [14, 49]], 0x9b9aa0);
  pc.poly([[22, 33 + dy], [34, 34 + dy], [40, 49], [46 + sway, 76], [33, 78], [12, 76], [18, 46]], IVORY);
  for (let y = 42 + dy; y < 77; y++) {
    const spread = (y - 38) / 4;
    pc.line(25 - spread + sway, y, 27 - spread + sway, y, 1, 0xf0ebda);
    pc.line(30 + spread, y, 32 + spread, y, 1, 0xa3a1a4);
    pc.px(21 - spread, y, 0xb7b6b5);
  }
  pc.line(17, 47, 10, 76, 2, RED); pc.line(39, 47, 47 + sway, 76, 2, RED);
  pc.line(12, 77, 45, 78, 2, GOLD);
  pc.poly([[22, 32 + dy], [28, 36 + dy], [35, 32 + dy], [33, 44], [24, 44]], 0xf5edda);
  pc.rect(25, 38 + dy, 7, 32 - dy, RED); pc.rect(26, 39 + dy, 1, 29 - dy, 0xb4454b);
  pc.rect(28, 43 + dy, 2, 14, GOLD); pc.rect(24, 47 + dy, 10, 2, GOLD);
  // Blond hair, profile, sapphire eye, brow and shaded jaw.
  pc.ellipse(28, 23 + dy, 7, 10, 0x986c36);
  pc.poly([[22, 17 + dy], [32, 16 + dy], [35, 21 + dy], [34, 30 + dy], [29, 34 + dy], [23, 30 + dy]], 0xe2b48e);
  pc.rect(22, 16 + dy, 11, 4, 0xd6ad5e); pc.rect(23, 16 + dy, 7, 1, 0xf6d58a);
  pc.rect(21, 20 + dy, 3, 8, 0xb48742); pc.px(23, 29 + dy, 0xf2c9a2);
  pc.line(27, 23 + dy, 30, 23 + dy, 1, 0x674e43); pc.px(29, 24 + dy, 0x488edd);
  pc.px(30, 24 + dy, 0xdcecff); pc.line(32, 24 + dy, 34, 27 + dy, 1, 0xb78063);
  pc.line(29, 30 + dy, 32, 30 + dy, 1, 0x865a50);
  const handY = casting ? 32 - (frame - 4) * 3 : 47 + dy;
  pc.poly([[35, 35 + dy], [41, 37 + dy], [46, handY], [51, handY + 5], [40, 51], [35, 46]], IVORY);
  pc.line(40, 39 + dy, 45, handY + 4, 2, 0xaaa6aa);
  pc.rect(46, handY, 5, 6, RED); pc.rect(49, handY + 1, 4, 4, 0xe6b58e);
  const top = casting ? 5 : 16 + dy;
  pc.rect(52, top + 6, 3, 71 - top, 0x705329); pc.rect(52, top + 6, 1, 71 - top, 0xe4cd85);
  pc.rect(51, top, 5, 16, GOLD); pc.rect(47, top + 5, 13, 4, GOLD);
  pc.rect(52, top + 1, 1, 14, 0xffe7a0); pc.rect(48, top + 5, 11, 1, 0xffe7a0);
  pc.disc(53, top + 7, 2, casting ? 0xfff5cf : 0x9d3143);
  pc.outline(OUT); pc.shade(OUT);
  return pc;
}

/** Gothic facade: recessed masonry, buttresses, lancets, rose window and oak doors. */
export function paintCathedralFacade() {
  const pc = new PixelCanvas(240, 236), random = rng(314);
  const stone = 0x383544;
  const block = (x: number, y: number, w: number, h: number) => {
    pc.rect(x, y, w, h, stone);
    for (let j = y; j < y + h; j += 8) for (let i = x - (j % 16 ? 7 : 0); i < x + w; i += 14) {
      const xx = Math.max(x, i), ww = Math.min(i + 13, x + w) - xx;
      if (ww > 0) { pc.rect(xx, j, ww, Math.min(7, y + h - j), lighten(stone, random() * 0.14)); pc.rect(xx, j, ww, 1, 0x575161); }
    }
  };
  const arch = (cx: number, y: number, width: number, height: number, color: number) => {
    pc.poly([[cx, y], [cx + width / 2, y + width * 0.7], [cx + width / 2, y + height], [cx - width / 2, y + height], [cx - width / 2, y + width * 0.7]], color);
  };
  for (const cx of [34, 206]) {
    block(cx - 26, 64, 52, 168);
    pc.poly([[cx - 30, 64], [cx, 17], [cx + 30, 64]], 0x191e30);
    for (let j = 25; j < 64; j += 6) pc.line(cx - (j - 17) * 0.62, j, cx + (j - 17) * 0.62, j, 1, 0x44475d);
    pc.rect(cx - 1, 5, 3, 17, GOLD); pc.rect(cx - 6, 10, 13, 3, GOLD);
    for (const y of [82, 137]) { arch(cx, y, 20, 38, 0x625a68); arch(cx, y + 3, 14, 34, OUT); pc.line(cx, y + 12, cx, y + 34, 1, GOLD); }
    for (const x of [cx - 26, cx + 19]) { pc.rect(x, 68, 7, 166, 0x242330); pc.rect(x, 68, 2, 166, 0x6a606e); }
  }
  block(62, 96, 116, 138);
  pc.poly([[60, 97], [120, 46], [180, 97]], stone);
  pc.line(60, 97, 120, 46, 3, 0x736777); pc.line(120, 46, 180, 97, 3, 0x736777);
  pc.rect(119, 33, 3, 18, GOLD); pc.rect(113, 38, 15, 3, GOLD);
  pc.disc(120, 111, 26, 0x756575); pc.disc(120, 111, 23, OUT);
  const glass = [0x813b50, 0x425681, 0xa18b4c];
  for (let y = -21; y <= 21; y++) for (let x = -21; x <= 21; x++) {
    const d = Math.hypot(x, y), angle = Math.atan2(y, x);
    if (d < 21) pc.px(120 + x, 111 + y, Math.abs(Math.sin(angle * 6)) < 0.16 || Math.abs(d - 11) < 1.2 ? OUT : glass[Math.floor((angle + Math.PI) * 6 / Math.PI) % 3]!);
  }
  pc.disc(120, 111, 4, 0xe1c885);
  arch(120, 144, 68, 89, 0x70616d); arch(120, 149, 59, 84, 0x322631); arch(120, 154, 50, 79, 0x110f19);
  arch(120, 173, 40, 60, 0x49302e);
  for (let x = 103; x < 140; x += 5) pc.rect(x, 193, 1, 39, 0x251c23);
  for (const y of [204, 220]) pc.rect(102, y, 37, 2, 0x151520);
  pc.rect(119, 187, 2, 46, OUT); pc.disc(116, 215, 1, GOLD); pc.disc(124, 215, 1, GOLD);
  for (let j = 0; j < 3; j++) { pc.rect(78 - j * 5, 229 + j * 2, 84 + j * 10, 2, 0x6a5e6b); }
  pc.outline(OUT); return pc;
}