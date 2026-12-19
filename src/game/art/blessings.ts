import { PixelCanvas, darken, lighten } from "./PixelCanvas";

export const ANGEL_W = 88, ANGEL_H = 66, ANGEL_FRAMES = 6;

type V = [number, number];
const INK = 0x22202a;

const C = {
  skin: 0xf6d6bd, skinShade: 0xdca98a, blush: 0xf2aa9a, lip: 0xc8756a,
  hair: 0xeabf4a, hairLight: 0xfbe590, hairDark: 0xb7842a,
  eye: 0x2c7bf0, eyeDeep: 0x1a4fb0,
  robe: 0xf8f5ec, robeShade: 0xd3d7e0, robeDeep: 0xaeb6c8,
  gold: 0xe2b444, goldLight: 0xffed9a, goldDark: 0x9c6f1f,
  steel: 0xf4f7fb, steelEdge: 0x6f7889, steelMid: 0xc4ccd8,
  leather: 0x6a4428,
};

/** One curl of blond hair: base disc, lit upper-left, shadowed lower-right, dark swirl in the middle. */
function curl(pc: PixelCanvas, x: number, y: number, r: number) {
  pc.disc(x, y, r, C.hair);
  pc.px(x - r * 0.45, y - r * 0.5, C.hairLight);
  pc.px(x, y - r * 0.7, C.hairLight);
  pc.px(x + r * 0.55, y + r * 0.55, C.hairDark);
  pc.px(x - r * 0.1, y + r * 0.7, C.hairDark);
  pc.px(x + 0.4, y + 0.2, C.hairDark);
}

/** Two-bone arm: returns the elbow so the sleeve bends naturally from shoulder to hand. */
function elbow(s: V, h: V, l1: number, l2: number, dir: number): V {
  const dx = h[0] - s[0], dy = h[1] - s[1];
  const len = Math.hypot(dx, dy) || 1;
  const d = Math.min(len, l1 + l2 - 0.05);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / len, uy = dy / len;
  return [s[0] + ux * a - uy * hh * dir, s[1] + uy * a + ux * hh * dir];
}

function halo(pc: PixelCanvas, cx: number, cy: number, rx: number, ry: number) {
  for (let j = -Math.ceil(ry); j <= Math.ceil(ry); j++)
    for (let i = -Math.ceil(rx); i <= Math.ceil(rx); i++) {
      const v = (i * i) / (rx * rx) + (j * j) / (ry * ry);
      if (v <= 1 && v >= 0.4) pc.px(cx + i, cy + j, j < 0 ? C.goldLight : C.gold);
    }
}

/** Paint one flight frame of the guardian angel: curly blond hair, blue eyes, gilded white robe, two-handed sword. */
export function paintAngel(pc: PixelCanvas, f: number) {
  const ph = (f / ANGEL_FRAMES) * Math.PI * 2;
  const lift = Math.sin(ph) * 9;
  const b = Math.round(-Math.sin(ph) * 1.5); // body rides opposite the wing beat
  const sway = Math.sin(ph - 0.9);
  const sway2 = Math.sin(ph - 1.8);

  // ---- wings (behind everything)
  for (const side of [-1, 1]) {
    for (let feather = 0; feather < 10; feather++) {
      const rootX = 44 + side * 4, rootY = 28 + b + feather * 0.8;
      const tipX = 44 + side * (37 - feather * 1.7);
      const tipY = 10 + feather * 3.5 + lift;
      pc.poly([[rootX, rootY], [tipX, tipY], [tipX - side * 2, tipY + 8], [rootX, rootY + 6]], 0x787b87);
      pc.line(rootX, rootY + 2, tipX - side, tipY + 2, 3, feather % 2 ? 0xe4e8ed : 0xfff8df);
      pc.line(rootX, rootY + 3, tipX - side * 2, tipY + 6, 1, 0xb6c0ce);
    }
  }

  // ---- halo
  halo(pc, 46, 9 + b, 7.5, 2.6);

  // ---- hair that falls behind the shoulders (shoulder length, trailing back in flight)
  const back: [number, number, number][] = [
    [42.5, 17, 2.7], [40.2, 20.2, 2.9], [39, 23.8, 2.9], [38.4, 27.4, 2.9], [39.4, 31, 2.8], [41.8, 33.4, 2.4],
    [36.6, 24.8, 2.1], [36.2, 28.6, 2.3], [37.6, 32.4, 2.1],
  ];
  back.forEach(([x, y, r], i) => {
    const drift = i >= 3 ? -0.9 - sway * 0.9 * ((y - 20) / 12) : 0;
    curl(pc, x + drift, y + b, r);
  });

  // ---- legs peeking under the robe, golden sandals
  const legB: [V, V] = [[43.5, 49 + b], [38.5 + sway2 * 1.2, 58 + b]];
  const legF: [V, V] = [[47, 49 + b], [50.5 - sway * 0.8, 58 + b]];
  pc.line(legB[0][0], legB[0][1], legB[1][0], legB[1][1], 3, C.skinShade);
  pc.line(legF[0][0], legF[0][1], legF[1][0], legF[1][1], 3, C.skin);
  pc.line(legB[1][0] - 1, legB[1][1] + 1, legB[1][0] + 2.5, legB[1][1] + 1, 2, C.goldDark);
  pc.line(legF[1][0] - 1, legF[1][1] + 1, legF[1][0] + 3, legF[1][1] + 1, 2, C.gold);

  // ---- robe: back panel (trailing in the wind), front skirt, bodice
  const s1 = sway * 1.6, s2 = sway2 * 1.4;
  pc.poly([[40, 37 + b], [35, 45 + b], [28 + s1, 55 + b], [31 + s1, 59 + b + s2 * 0.4], [38, 55 + b], [43, 49 + b]], C.robeShade);
  pc.poly([[41, 37 + b], [50.5, 37 + b], [54, 50 + b], [52, 55 + b], [46, 56.5 + b + s2 * 0.3], [40, 56 + b], [36.5 + s1 * 0.4, 52 + b], [38, 44 + b]], C.robe);
  // folds + shadow side
  pc.line(43, 41 + b, 41 + s1 * 0.3, 55 + b, 1, C.robeShade);
  pc.line(47, 42 + b, 47.5, 56 + b, 1, C.robeShade);
  pc.line(50.5, 40 + b, 52.5, 53 + b, 1, C.robeShade);
  pc.poly([[40, 37 + b], [43, 37 + b], [42, 48 + b], [37 + s1 * 0.4, 52 + b], [38, 44 + b]], C.robeShade);
  // gilded hem on the front skirt and the back panel
  pc.line(36.5 + s1 * 0.4, 52 + b, 40, 56 + b, 1, C.gold);
  pc.line(40, 56 + b, 46, 56.5 + b + s2 * 0.3, 2, C.gold);
  pc.line(46, 56.5 + b + s2 * 0.3, 52, 55 + b, 2, C.gold);
  pc.line(52, 55 + b, 54, 50 + b, 1, C.gold);
  pc.line(40, 56.8 + b, 46, 57.3 + b + s2 * 0.3, 1, C.goldDark);
  pc.line(28 + s1, 55 + b, 31 + s1, 59 + b + s2 * 0.4, 1, C.gold);
  pc.line(31 + s1, 59 + b + s2 * 0.4, 38, 55 + b, 1, C.gold);
  // bodice
  pc.poly([[40.5, 28.5 + b], [51, 28.5 + b], [50, 40 + b], [41.5, 40 + b]], C.robe);
  pc.poly([[40.5, 28.5 + b], [43, 28.5 + b], [43, 40 + b], [41.5, 40 + b]], C.robeShade);
  pc.line(50.5, 30 + b, 49.7, 39 + b, 1, C.robeDeep);
  // collar, central stripe, sash
  pc.line(42, 28.6 + b, 50, 28.6 + b, 2, C.gold);
  pc.line(43.5, 29.5 + b, 46, 33.5 + b, 1, C.gold);
  pc.line(48.5, 29.5 + b, 46, 33.5 + b, 1, C.gold);
  pc.px(46, 34 + b, C.goldLight);
  pc.line(41.2, 39.6 + b, 50.2, 39.6 + b, 2, C.gold);
  pc.line(41.2, 38.8 + b, 50.2, 38.8 + b, 1, C.goldLight);
  pc.rect(45, 38 + b, 3, 3, C.goldDark);
  pc.px(46, 39 + b, C.goldLight);
  pc.line(45.5, 41 + b, 45, 50 + b, 1, C.gold); // sash tail

  // ---- neck + head
  const HX = 46, HY = 21 + b;
  pc.line(46, 25 + b, 46, 28.5 + b, 3, C.skinShade);
  pc.ellipse(HX, HY, 4.3, 4.7, C.skin);
  pc.px(HX + 3, HY + 3, C.skinShade); pc.px(HX + 2, HY + 4, C.skinShade); pc.px(HX - 1, HY + 4, C.skinShade);
  pc.px(HX + 5, HY + 2, C.skin); // nose
  // fringe + framing curls
  const front: [number, number, number][] = [
    [43.2, 17.6, 2.0], [45.8, 16.3, 2.2], [48.5, 16.9, 2.1], [50.4, 18.9, 1.7], [41.9, 20.8, 2.0], [41.6, 24.2, 1.9],
  ];
  front.forEach(([x, y, r]) => curl(pc, x, y + b, r));
  // blue eyes, lashes, rosy cheeks, mouth
  for (const ex of [45, 49]) {
    pc.px(ex, HY - 1, C.hairDark);
    pc.px(ex, HY, C.eyeDeep);
    pc.px(ex, HY + 1, C.eye);
  }
  pc.px(44, HY + 2.5, C.blush); pc.px(50, HY + 2.5, C.blush);
  pc.px(48, HY + 3.5, C.lip); pc.px(49, HY + 3.5, C.lip);

  // ---- two-handed sword, held point-up in front of the chest
  const ang = (58 * Math.PI) / 180;
  const d: V = [Math.cos(ang), -Math.sin(ang)];
  const n: V = [-d[1], d[0]];
  const at = (o: V, k: number, m = 0): V => [o[0] + d[0] * k + n[0] * m, o[1] + d[1] * k + n[1] * m];
  const G: V = [54, 32.5 + b];
  const sh1: V = [44, 30 + b];   // far shoulder
  const sh2: V = [50, 30.5 + b]; // near shoulder
  const handHi = at(G, -2.6);    // far hand, upper grip
  const handLo = at(G, -6.2);    // near hand, lower grip
  const pommel = at(G, -8.8);

  // far arm sleeve (behind the sword)
  const e1 = elbow(sh1, handHi, 6.2, 6, 1);
  pc.line(sh1[0], sh1[1], e1[0], e1[1], 5.2, INK);
  pc.line(e1[0], e1[1], handHi[0], handHi[1], 5.2, INK);
  pc.line(sh1[0], sh1[1], e1[0], e1[1], 4, C.robeShade);
  pc.line(e1[0], e1[1], handHi[0], handHi[1], 4, C.robe);

  // blade
  const tip = at(G, 29);
  const tipInk = at(G, 31);
  pc.poly([at(G, -0.5, 3.1), at(G, 25, 2.5), tipInk, at(G, 25, -2.5), at(G, -0.5, -3.1)], INK);
  pc.poly([at(G, 0, 2.3), at(G, 25, 1.8), tip, at(G, 25, -1.8), at(G, 0, -2.3)], C.steelEdge);
  pc.poly([at(G, 1, 1.4), at(G, 25, 0.9), at(G, 27.5), at(G, 25, -0.9), at(G, 1, -1.4)], C.steel);
  pc.line(at(G, 2)[0], at(G, 2)[1], at(G, 24)[0], at(G, 24)[1], 1, C.steelMid);
  pc.px(tip[0] - d[0] * 2, tip[1] - d[1] * 2, 0xffffff);
  // grip, crossguard, pommel
  pc.line(G[0], G[1], pommel[0], pommel[1], 2, C.leather);
  for (const k of [-2, -4.5, -7]) { const w = at(G, k); pc.px(w[0] + n[0], w[1] + n[1], darken(C.leather, 0.4)); }
  const gA = at(G, 0, 4.6), gB = at(G, 0, -4.6);
  pc.line(gA[0], gA[1], gB[0], gB[1], 2, C.gold);
  pc.line(at(G, 0.6, 4)[0], at(G, 0.6, 4)[1], at(G, 0.6, -4)[0], at(G, 0.6, -4)[1], 1, C.goldLight);
  pc.disc(gA[0], gA[1], 1, C.goldDark); pc.disc(gB[0], gB[1], 1, C.goldDark);
  pc.disc(pommel[0], pommel[1], 1.7, C.gold); pc.px(pommel[0] - 0.5, pommel[1] - 0.5, C.goldLight);

  // far hand grips above, near arm grips below
  pc.disc(handHi[0], handHi[1], 2.3, INK);
  pc.disc(handHi[0], handHi[1], 1.5, C.skin);
  const e2 = elbow(sh2, handLo, 6.2, 6, -1);
  pc.line(sh2[0], sh2[1], e2[0], e2[1], 5.2, INK);
  pc.line(e2[0], e2[1], handLo[0], handLo[1], 5.2, INK);
  pc.line(sh2[0], sh2[1], e2[0], e2[1], 4, C.robe);
  pc.line(e2[0], e2[1], handLo[0], handLo[1], 4, C.robe);
  pc.line(sh2[0] - 0.5, sh2[1], e2[0] - 0.5, e2[1], 1, C.robeShade);
  for (const [hand, el] of [[handHi, e1], [handLo, e2]] as [V, V][]) {
    const dx = hand[0] - el[0], dy = hand[1] - el[1], l = Math.hypot(dx, dy) || 1;
    const cuff: V = [hand[0] - (dx / l) * 2, hand[1] - (dy / l) * 2];
    pc.disc(cuff[0], cuff[1], 1.6, C.gold);
    pc.px(cuff[0] - 0.6, cuff[1] - 0.6, C.goldLight);
  }
  pc.disc(handLo[0], handLo[1], 2.3, INK);
  pc.disc(handLo[0], handLo[1], 1.5, C.skin);
  pc.px(handLo[0] + 0.6, handLo[1] + 0.6, C.skinShade);
}

/** Layered flight feathers behind a white-robed, golden-haired celestial swordsman. */
export function bakeAngel() {
  const canvas = document.createElement("canvas");
  canvas.width = ANGEL_W * ANGEL_FRAMES; canvas.height = ANGEL_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  for (let f = 0; f < ANGEL_FRAMES; f++) {
    const pc = new PixelCanvas(ANGEL_W, ANGEL_H);
    paintAngel(pc, f);
    pc.outline(0x22202a);
    pc.blitTo(ctx, f * ANGEL_W, 0);
  }
  return canvas;
}

/** Oak siege scaffold with ground-planted posts, bracing, ropes and ladder. */
export function bakeSiege(w: number, h: number) {
  const pc = new PixelCanvas(w + 8, h + 8);
  const timber = 0x705139, edge = 0xa88453, iron = 0x38404a;
  const beam = (x: number, y: number, width: number, height: number) => {
    pc.rect(x, y, width, height, timber);
    pc.rect(x, y, 1, height, edge);
    pc.rect(x + width - 1, y, 1, height, darken(timber, 0.35));
    for (let dy = y + 4; dy < y + height - 2; dy += 9) pc.line(x + 1, dy, x + width - 2, dy + 3, 1, darken(timber, 0.18));
  };
  for (const x of [8, w - 5]) {
    beam(x, 2, 6, h + 2);
    for (const y of [8, h - 10]) {
      pc.rect(x - 1, y, 8, 3, iron); pc.px(x, y, 0xb6c0ce);
    }
    for (let y = 15; y < 22; y += 2) pc.rect(x - 1, y, 8, 1, 0xb8a078);
    pc.rect(x - 3, h + 2, 12, 3, iron);
  }
  for (let y = 24; y < h - 6; y += 44) {
    const end = Math.min(h - 4, y + 40);
    pc.line(12, y, w - 3, end, 4, darken(timber, 0.1));
    pc.line(w - 3, y, 12, end, 3, edge);
    beam(8, end, w - 7, 3);
  }
  const ladder = Math.round(w * 0.48);
  beam(ladder, 10, 3, h - 8); beam(ladder + 14, 10, 3, h - 8);
  for (let y = 17; y < h; y += 9) {
    pc.rect(ladder - 1, y, 19, 3, edge); pc.rect(ladder, y + 2, 17, 1, darken(timber, 0.3));
  }
  for (let x = 4; x < w + 4; x += 8) {
    pc.rect(x, 0, Math.min(7, w + 4 - x), 8, timber);
    pc.rect(x, 0, Math.min(7, w + 4 - x), 1, lighten(edge, 0.15));
    pc.px(x + 2, 3, iron);
  }
  pc.rect(3, 7, w + 2, 3, darken(timber, 0.35));
  pc.outline(0x211813);
  const canvas = document.createElement("canvas"); canvas.width = pc.w; canvas.height = pc.h;
  const ctx = canvas.getContext("2d"); if (ctx) pc.blitTo(ctx, 0, 0);
  return canvas;
}
