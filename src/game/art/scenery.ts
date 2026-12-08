import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

/** Hand-structured pixel-art scenery: the near skyline row (detailed buildings), the merchant and waving banners. */
const OUT = 0x0c0707;
const LIT = 0xffa040, LIT2 = 0xffd88a, DARKWIN = 0x1a0f0e, GOLD = 0xc89a3a;
const HOLY = 0xffe9a8; // sacred highlight (cross / blade glints)
export type Theme = "city" | "fortress" | "camp" | "harbor";
const BASE = 236;

type Item = { kind: string; x: number; w: number; h: number; v: number };

/** Linear blend between two 0xRRGGBB colors (no alpha needed, keeps the palette cohesive). */
const mix = (a: number, b: number, t: number): number => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t), g = Math.round(ag + (bg - ag) * t), bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
};

export function bakeNearSkyline(theme: Theme, H: number): HTMLCanvasElement {
  const W = 480;
  const pc = new PixelCanvas(W, H);
  const r = rng(theme.length * 7919 + theme.charCodeAt(0));
  const pal = {
    city: { wall: 0x3e2a22, roof: 0x2c1c18, trim: 0x5a3e2c },
    fortress: { wall: 0x2e2a2e, roof: 0x221e24, trim: 0x46404a },
    camp: { wall: 0x3a2a1e, roof: 0x2a1e16, trim: 0x5a4430 },
    harbor: { wall: 0x2e2622, roof: 0x221a18, trim: 0x4a3a30 },
  }[theme];

  // plan the row once, then draw it twice (offset -W) so it tiles seamlessly
  const items: Item[] = [];
  let x = 0;
  const kinds: Record<Theme, string[]> = {
    city: ["house", "house", "dome", "minaret", "house", "dome"],
    fortress: ["tower", "keep", "wall", "tower", "wall"],
    camp: ["tent", "tent", "palisade", "siege", "tent"],
    harbor: ["warehouse", "mast", "warehouse", "crane", "mast"],
  };
  while (x < W) {
    const kind = kinds[theme][Math.floor(r() * kinds[theme].length)]!;
    const w = kind === "minaret" || kind === "mast" ? 16 : kind === "wall" || kind === "palisade" ? 30 + Math.floor(r() * 20) : 34 + Math.floor(r() * 26);
    const h = 30 + Math.floor(r() * 34);
    items.push({ kind, x, w, h, v: r() });
    x += w + 2 + Math.floor(r() * 10);
  }

  // Light comes from the upper-left: left edges catch light, right edges fall into shadow.
  const wall = (x: number, y: number, w: number, h: number, c: number) => {
    pc.rect(x, y, w, h, c);
    // soft vertical falloff: slightly lighter near the top, darker near the ground (ambient occlusion)
    pc.rect(x, y + h - 4, w, 4, darken(c, 0.12));
    pc.rect(x, y + h - 2, w, 2, darken(c, 0.24));
    pc.rect(x, y, 1, h, lighten(c, 0.14));
    pc.rect(x + 1, y, 1, h, lighten(c, 0.05));
    pc.rect(x + w - 2, y, 2, h, darken(c, 0.25));
    pc.rect(x + w - 3, y, 1, h, darken(c, 0.1));
    // moonlit rim on the roofline
    pc.rect(x, y, w, 1, lighten(c, 0.2));
    pc.rect(x - 1, y - 1, w + 2, 1, OUT);
    pc.rect(x - 1, y, 1, h, OUT);
    pc.rect(x + w, y, 1, h, OUT);
    // plaster/brick texture
    const t = rng(x * 31 + y);
    for (let i = 0; i < (w * h) / 40; i++) pc.px(x + 2 + t() * (w - 4), y + 2 + t() * (h - 3), t() < 0.5 ? darken(c, 0.15) : lighten(c, 0.07));
  };
  const win = (x: number, y: number, w: number, h: number, arched: boolean, lit: boolean) => {
    // warm halo bleeding onto the wall around lit windows
    if (lit) {
      pc.rect(x - 3, y - 3, w + 6, h + 6, mix(pal.wall, LIT, 0.12));
      pc.rect(x - 2, y - 2, w + 4, h + 4, mix(pal.wall, LIT, 0.24));
    }
    pc.rect(x - 1, y - 1, w + 2, h + 2, OUT);
    pc.rect(x, y, w, h, lit ? LIT : DARKWIN);
    if (arched) { pc.px(x - 1, y, 0); pc.rect(x, y - 2, w, 2, OUT); pc.rect(x + 1, y - 1, w - 2, 1, lit ? LIT : DARKWIN); }
    if (lit) {
      pc.rect(x, y + h - 1, w, 1, LIT2);
      pc.rect(x, y, 1, 2, LIT2); // glint on the upper-left corner
      if (w >= 4) pc.rect(x + Math.floor(w / 2), y, 1, h, darken(LIT, 0.35));
    } else {
      pc.px(x, y, 0x2c1a18); // faint reflection on dark glass
    }
    pc.rect(x - 1, y + h + 1, w + 2, 1, lighten(pal.trim, 0.1));
  };
  const door = (x: number, y: number, w: number, h: number, lit: boolean) => {
    pc.rect(x - 1, y - 2, w + 2, h + 2, OUT);
    pc.rect(x, y, w, h, lit ? 0x6a3818 : 0x241410);
    pc.rect(x + 1, y - 1, w - 2, 1, lit ? 0x6a3818 : 0x241410);
    if (lit) {
      pc.rect(x + 1, y + 1, w - 2, 1, 0xa05a20);
      pc.rect(x, y, 1, h, 0x8a4a1c); // lit left edge
      pc.px(x + w - 2, y + Math.floor(h / 2), GOLD); // handle
      // hanging lantern beside the door
      pc.rect(x + w + 2, y, 1, 1, OUT);
      pc.rect(x + w + 1, y + 1, 3, 3, mix(pal.wall, LIT, 0.35));
      pc.rect(x + w + 2, y + 2, 1, 1, LIT2);
    }
  };
  const dome = (cx: number, y: number, rad: number, c: number) => {
    pc.disc(cx, y, rad + 1, OUT);
    pc.disc(cx, y, rad, c);
    // shadow side (right) then highlight arc (upper-left)
    for (let a = -0.9; a < 0.9; a += 0.06) pc.px(cx + Math.cos(a) * (rad - 1), y + Math.sin(a) * (rad - 1), darken(c, 0.25));
    for (let a = -2.6; a < -1.4; a += 0.08) pc.px(cx + Math.cos(a) * (rad - 2), y + Math.sin(a) * (rad - 2), lighten(c, 0.3));
    pc.px(cx - rad * 0.5, y - rad * 0.6, lighten(c, 0.55)); // specular dot
    pc.rect(cx, y - rad - 5, 1, 5, GOLD);
    pc.disc(cx, y - rad - 6, 1.4, GOLD);
    pc.px(cx + 1, y - rad - 7, 0);
    pc.px(cx - 1, y - rad - 7, LIT2);
  };
  /** Small golden cross finial: ties the scenery to the game's title. */
  const cross = (cx: number, y: number) => {
    pc.rect(cx - 1, y - 8, 3, 1, OUT); pc.rect(cx - 1, y - 8, 1, 9, OUT); pc.rect(cx + 1, y - 8, 1, 9, OUT);
    pc.rect(cx - 3, y - 6, 7, 3, OUT);
    pc.rect(cx, y - 7, 1, 8, GOLD);
    pc.rect(cx - 2, y - 5, 5, 1, GOLD);
    pc.px(cx, y - 7, HOLY); pc.px(cx - 2, y - 5, HOLY);
  };

  const drawItem = (it: Item, ox: number) => {
    const x = it.x + ox, w = it.w, h = it.h, top = BASE - h;
    const lit = (k: number) => rng(it.x * 13 + k)() < 0.55;
    switch (it.kind) {
      case "house": {
        wall(x, top, w, h, pal.wall);
        // parapet + beam ends
        pc.rect(x - 2, top - 3, w + 4, 3, pal.trim); pc.rect(x - 2, top - 4, w + 4, 1, OUT);
        pc.rect(x - 2, top - 3, w + 4, 1, lighten(pal.trim, 0.2));
        pc.rect(x - 2, top - 1, w + 4, 1, darken(pal.trim, 0.3));
        for (let i = x + 3; i < x + w - 2; i += 6) pc.rect(i, top + 2, 2, 2, 0x1e120c);
        // chimney with a dark smoke-stain
        if (it.v < 0.45) { pc.rect(x + w - 9, top - 9, 4, 6, OUT); pc.rect(x + w - 8, top - 8, 2, 5, darken(pal.wall, 0.1)); pc.rect(x + w - 8, top - 8, 1, 5, pal.trim); }
        const rows = h > 45 ? 2 : 1;
        for (let rI = 0; rI < rows; rI++) for (let c = x + 5; c < x + w - 6; c += 10) win(c, top + 9 + rI * 16, 4, 6, true, lit(c + rI));
        door(x + Math.floor(w / 2) - 3, BASE - 11, 6, 11, lit(99));
        // cloth awning
        if (it.v > 0.5) { const ac = it.v > 0.75 ? 0x6a1e22 : 0x2a4a5a; for (let i = 0; i < 12; i++) pc.rect(x + w / 2 - 6 + i, BASE - 15 + (i % 3 === 0 ? 1 : 0), 1, 3, i % 4 < 2 ? ac : lighten(ac, 0.25)); pc.rect(x + w / 2 - 6, BASE - 12, 12, 1, darken(ac, 0.35)); }
        break;
      }
      case "dome": {
        dome(x + w / 2, top, Math.min(w / 2 - 2, 14), 0x4a3a34);
        wall(x, top, w, h, pal.wall);
        pc.rect(x, top, w, 2, pal.trim);
        pc.rect(x, top + 2, w, 1, darken(pal.trim, 0.35));
        for (let c = x + 4; c < x + w - 5; c += 8) win(c, top + 8, 3, 7, true, lit(c));
        door(x + Math.floor(w / 2) - 4, BASE - 14, 8, 14, true);
        break;
      }
      case "minaret": {
        const mh = h + 40, mt = BASE - mh;
        wall(x + 3, mt, 10, mh, pal.wall);
        pc.rect(x, mt + 10, 16, 3, pal.trim); pc.rect(x, mt + 13, 16, 1, OUT);
        pc.rect(x, mt + 10, 16, 1, lighten(pal.trim, 0.2)); // balcony rim light
        for (let i = 0; i < 16; i += 3) pc.rect(x + i, mt + 7, 1, 3, OUT); // balcony rail
        win(x + 6, mt + 20, 3, 5, true, true);
        win(x + 6, mt + 40, 3, 5, true, lit(5));
        dome(x + 8, mt, 5, 0x4a3a34);
        break;
      }
      case "tower": {
        const th = h + 25, tt = BASE - th;
        wall(x, tt, w, th, pal.wall);
        for (let c = x - 1; c < x + w; c += 6) {
          pc.rect(c, tt - 5, 4, 5, pal.wall); pc.rect(c, tt - 6, 4, 1, OUT);
          pc.rect(c, tt - 5, 1, 5, lighten(pal.wall, 0.14)); pc.rect(c + 3, tt - 5, 1, 5, darken(pal.wall, 0.25));
        }
        // stone courses
        for (let y = tt + 6; y < BASE; y += 6) for (let c = x + ((y / 6) % 2 ? 2 : 6); c < x + w - 2; c += 8) pc.rect(c, y, 4, 1, darken(pal.wall, 0.2));
        for (let y = tt + 10; y < BASE - 14; y += 16) pc.rect(x + w / 2 - 1, y, 2, 7, OUT);
        win(x + 4, tt + 14, 3, 5, true, lit(1));
        door(x + Math.floor(w / 2) - 4, BASE - 14, 8, 14, false);
        break;
      }
      case "keep": {
        // pitched roof (left slope catches light)
        pc.poly([[x - 3, top], [x + w + 3, top], [x + w / 2, top - 18]], OUT);
        pc.poly([[x - 1, top], [x + w + 1, top], [x + w / 2, top - 16]], pal.roof);
        pc.poly([[x + w / 2, top - 16], [x + w + 1, top], [x + w / 2, top]], darken(pal.roof, 0.22));
        for (let i = 2; i < 16; i += 3) pc.rect(x + w / 2 - i, top - 16 + i, i * 2, 1, darken(pal.roof, 0.25));
        pc.line(x - 1, top, x + w / 2, top - 16, 1, lighten(pal.roof, 0.3));
        cross(x + Math.floor(w / 2), top - 17);
        wall(x, top, w, h, pal.wall);
        // gothic rose window with a warm halo
        pc.disc(x + w / 2, top + 12, 7, mix(pal.wall, LIT, 0.14));
        pc.disc(x + w / 2, top + 12, 6, mix(pal.wall, LIT, 0.26));
        pc.disc(x + w / 2, top + 12, 5, OUT); pc.disc(x + w / 2, top + 12, 4, LIT);
        pc.rect(x + w / 2, top + 8, 1, 9, darken(LIT, 0.4)); pc.rect(x + w / 2 - 4, top + 12, 9, 1, darken(LIT, 0.4));
        pc.px(x + w / 2 - 2, top + 10, LIT2); pc.px(x + w / 2 - 3, top + 11, LIT2);
        for (let c = x + 4; c < x + w - 4; c += 9) win(c, top + 24, 3, 9, true, lit(c));
        break;
      }
      case "wall": {
        wall(x, BASE - 26, w, 26, pal.wall);
        for (let c = x; c < x + w; c += 6) {
          pc.rect(c, BASE - 30, 4, 4, pal.wall); pc.rect(c, BASE - 31, 4, 1, OUT);
          pc.rect(c, BASE - 30, 1, 4, lighten(pal.wall, 0.14)); pc.rect(c + 3, BASE - 30, 1, 4, darken(pal.wall, 0.25));
        }
        // arrow slits
        for (let c = x + 8; c < x + w - 4; c += 14) pc.rect(c, BASE - 18, 1, 6, OUT);
        break;
      }
      case "tent": {
        const th = Math.min(h, 40), tc = it.v > 0.5 ? 0x6a5a44 : 0x5a2a24;
        pc.poly([[x - 1, BASE + 1], [x + w + 1, BASE + 1], [x + w / 2, BASE - th - 1]], OUT);
        pc.poly([[x, BASE], [x + w, BASE], [x + w / 2, BASE - th]], tc);
        pc.poly([[x + w / 2, BASE - th], [x + w, BASE], [x + w / 2, BASE]], darken(tc, 0.2)); // shaded right half
        for (let i = 0; i < w; i += 6) pc.line(x + w / 2, BASE - th, x + i, BASE, 1, i % 12 ? lighten(tc, 0.15) : darken(tc, 0.2));
        pc.line(x + 1, BASE - 1, x + w / 2, BASE - th, 1, lighten(tc, 0.3)); // lit edge
        // glowing entrance
        pc.poly([[x + w / 2 - 6, BASE], [x + w / 2 + 6, BASE], [x + w / 2, BASE - 15]], OUT);
        pc.poly([[x + w / 2 - 5, BASE], [x + w / 2 + 5, BASE], [x + w / 2, BASE - 14]], lit(2) ? 0x8a4a1a : DARKWIN);
        if (lit(2)) pc.poly([[x + w / 2 - 2, BASE], [x + w / 2 + 2, BASE], [x + w / 2, BASE - 8]], LIT);
        pc.rect(x + w / 2, BASE - th - 8, 1, 8, 0x3a2a1a);
        pc.rect(x + w / 2 + 1, BASE - th - 8, 4, 3, it.v > 0.5 ? 0xb01e22 : GOLD); // pennant
        break;
      }
      case "palisade": {
        for (let c = x; c < x + w; c += 5) {
          const sh = 20 + ((c * 7) % 6);
          pc.rect(c, BASE - sh, 4, sh, pal.wall);
          pc.rect(c, BASE - sh, 1, sh, lighten(pal.wall, 0.14));
          pc.rect(c + 3, BASE - sh, 1, sh, darken(pal.wall, 0.3));
          pc.poly([[c, BASE - sh], [c + 4, BASE - sh], [c + 2, BASE - sh - 4]], pal.wall);
          pc.px(c + 1, BASE - sh - 2, lighten(pal.wall, 0.2));
        }
        pc.rect(x, BASE - 12, w, 2, darken(pal.wall, 0.35));
        pc.rect(x, BASE - 12, w, 1, pal.trim);
        break;
      }
      case "siege": {
        const sh = h + 30, st = BASE - sh;
        pc.rect(x, st, 3, sh, pal.trim); pc.rect(x + w - 3, st, 3, sh, pal.trim);
        pc.rect(x, st, 1, sh, lighten(pal.trim, 0.18));
        for (let y = st; y < BASE; y += 12) { pc.rect(x, y, w, 2, pal.trim); pc.line(x, y, x + w, y + 12, 1, darken(pal.trim, 0.2)); }
        pc.rect(x - 2, st - 4, w + 4, 4, pal.wall);
        pc.rect(x - 2, st - 4, w + 4, 1, lighten(pal.wall, 0.2));
        break;
      }
      case "warehouse": {
        pc.poly([[x - 3, top], [x + w + 3, top], [x + w / 2, top - 12]], OUT);
        pc.poly([[x - 1, top], [x + w + 1, top], [x + w / 2, top - 10]], pal.roof);
        pc.poly([[x + w / 2, top - 10], [x + w + 1, top], [x + w / 2, top]], darken(pal.roof, 0.22));
        pc.line(x - 1, top, x + w / 2, top - 10, 1, lighten(pal.roof, 0.3));
        wall(x, top, w, h, pal.wall);
        for (let y = top + 4; y < BASE; y += 5) pc.rect(x + 1, y, w - 3, 1, darken(pal.wall, 0.18));
        door(x + Math.floor(w / 2) - 6, BASE - 18, 12, 18, lit(3));
        win(x + 4, top + 6, 4, 4, false, lit(4));
        // crates stacked beside the door
        pc.rect(x + 2, BASE - 6, 6, 6, OUT); pc.rect(x + 3, BASE - 5, 4, 4, 0x5a3a20); pc.rect(x + 3, BASE - 5, 4, 1, 0x7a5230);
        break;
      }
      case "mast": {
        const mh = h + 60, mt = BASE - mh;
        pc.rect(x + 7, mt, 2, mh, 0x2a1c14);
        pc.rect(x + 7, mt, 1, mh, 0x4a3224);
        pc.rect(x - 8, mt + 12, 32, 2, 0x2a1c14); pc.rect(x - 4, mt + 34, 24, 2, 0x2a1c14);
        pc.rect(x - 8, mt + 12, 32, 1, 0x4a3224);
        pc.line(x + 8, mt, x - 8, BASE - 10, 1, 0x1a1210); pc.line(x + 8, mt, x + 24, BASE - 10, 1, 0x1a1210);
        pc.poly([[x - 14, BASE - 12], [x + 30, BASE - 12], [x + 24, BASE], [x - 8, BASE]], 0x2a1c16);
        pc.rect(x - 14, BASE - 12, 44, 1, 0x4a3224); // gunwale highlight
        pc.px(x + 8, mt - 1, LIT2); // masthead lantern
        break;
      }
      case "crane": {
        pc.rect(x + 4, top - 10, 4, h + 10, pal.trim);
        pc.rect(x + 4, top - 10, 1, h + 10, lighten(pal.trim, 0.18));
        pc.rect(x + 4, top - 10, w, 3, pal.trim);
        pc.rect(x + 4, top - 10, w, 1, lighten(pal.trim, 0.2));
        pc.line(x + w, top - 7, x + w, top + 20, 1, 0x8a7a5a);
        pc.rect(x + w - 3, top + 20, 6, 5, 0x5a3a20);
        pc.rect(x + w - 3, top + 20, 6, 1, 0x7a5230);
        break;
      }
    }
  };
  for (const ox of [0, -W]) for (const it of items) drawItem(it, ox);

  // cobbled ground with warm bounce-light near the base of the buildings
  pc.rect(0, BASE, W, H - BASE, 0x140c0c);
  pc.rect(0, BASE, W, 1, 0x241612);
  pc.rect(0, BASE + 1, W, 1, 0x1c1210);
  const g = rng(theme.length * 131 + 7);
  for (let i = 0; i < W * 0.6; i++) {
    const gx = Math.floor(g() * W), gy = BASE + 2 + Math.floor(g() * Math.max(1, H - BASE - 2));
    pc.rect(gx, gy, 2 + Math.floor(g() * 3), 1, g() < 0.5 ? 0x1c1212 : 0x0e0808);
  }

  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  pc.blitTo(c.getContext("2d")!, 0, 0);
  return c;
}

export const MERCH_W = 48, MERCH_H = 64, MERCH_FRAMES = 4;

/** Animated merchant behind his rug stall: idle breathing, coin-counting gesture, open-arms greeting. */
export function bakeMerchant(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = MERCH_W * MERCH_FRAMES; c.height = MERCH_H;
  const ctx = c.getContext("2d")!;
  const ROBE = 0x2a5a6a, ROBE_D = 0x1d4048, ROBE_L = 0x3c7a8a, TURB = 0xe8e0d0, SKIN = 0xc89060, GOLD = 0xe2b444, RUG = 0x7a1e26;
  for (let f = 0; f < MERCH_FRAMES; f++) {
    const pc = new PixelCanvas(MERCH_W, MERCH_H);
    const breathe = f === 1 ? 1 : 0;
    const greet = f === 3;
    const blink = f === 1;

    // rug with woven pattern, fringe and goods
    pc.rect(2, 56, 44, 6, RUG);
    pc.rect(2, 56, 44, 1, GOLD);
    pc.rect(4, 58, 40, 1, darken(RUG, 0.3));
    pc.rect(2, 61, 44, 1, darken(RUG, 0.45));
    for (let i = 5; i < 44; i += 6) { pc.px(i, 59, GOLD); pc.px(i + 1, 60, lighten(RUG, 0.3)); pc.px(i - 1, 60, lighten(RUG, 0.3)); }
    for (let i = 3; i < 46; i += 2) pc.px(i, 62, GOLD); // fringe
    pc.disc(9, 54, 3, 0xd02a2a); pc.px(8, 52, 0xff8a8a); pc.px(11, 55, 0x8a1818); pc.px(9, 50, 0x3a6a2a); // apples
    pc.rect(15, 51, 4, 5, GOLD); pc.rect(16, 50, 2, 1, 0xfff2a0); pc.px(15, 51, 0xfff2a0); pc.px(18, 54, darken(GOLD, 0.35)); // lamp
    if (f % 2 === 0) pc.px(17, 49, LIT_FLAME); // lamp flame flickers
    pc.disc(38, 53, 3, 0x3a6a8a); pc.px(37, 51, 0x8ac0e0); pc.px(40, 55, 0x24445a); // vase
    pc.rect(28, 52, 5, 4, 0x8a4ad0); pc.rect(29, 53, 3, 1, 0xc09af0); pc.rect(32, 52, 1, 4, 0x5a2a90); // spice box

    // body: seated robe with light on the left, shadow on the right
    pc.poly([[16, 58], [34, 58], [32, 34 - breathe], [19, 34 - breathe]], ROBE);
    pc.poly([[28, 58], [34, 58], [32, 34 - breathe], [29, 34 - breathe]], ROBE_D); // shadow side
    pc.poly([[19, 58], [25, 58], [24, 36], [20, 36]], ROBE_D); // fold
    pc.line(20, 37 - breathe, 17, 57, 1, ROBE_L); // rim light on the left
    pc.line(26, 38, 27, 56, 1, ROBE_L); // second fold highlight
    pc.rect(19, 45, 13, 2, GOLD); // sash
    pc.rect(19, 45, 13, 1, lighten(GOLD, 0.3));
    pc.rect(24, 45, 3, 3, darken(GOLD, 0.15)); pc.px(25, 46, 0xfff2a0); // buckle
    pc.rect(23, 34 - breathe, 5, 2, ROBE_D); // collar

    // head + turban
    pc.disc(25, 28 - breathe, 5, SKIN);
    pc.rect(28, 26 - breathe, 2, 5, darken(SKIN, 0.18)); // shadowed cheek
    pc.px(21, 27 - breathe, lighten(SKIN, 0.18)); pc.px(22, 26 - breathe, lighten(SKIN, 0.18)); // forehead light
    pc.px(25, 29 - breathe, darken(SKIN, 0.2)); // nose shade
    pc.rect(21, 30 - breathe, 8, 3, 0x3a2418); // beard
    pc.rect(23, 33 - breathe, 4, 1, 0x3a2418); // beard tip
    pc.rect(22, 30 - breathe, 6, 1, 0x5a3a28); // mustache highlight
    if (blink) {
      pc.rect(22, 28 - breathe, 2, 1, 0x120c10); pc.rect(26, 28 - breathe, 2, 1, 0x120c10);
    } else {
      pc.rect(22, 28 - breathe, 2, 1, 0xf0e8d8); pc.rect(26, 28 - breathe, 2, 1, 0xf0e8d8);
      pc.rect(greet ? 22 : 23, 28 - breathe, 1, 1, 0x120c10); pc.rect(greet ? 26 : 27, 28 - breathe, 1, 1, 0x120c10);
    }
    pc.rect(22, 27 - breathe, 2, 1, 0x2a1810); pc.rect(26, 27 - breathe, 2, 1, 0x2a1810); // brows
    pc.ellipse(25, 23 - breathe, 6, 4, TURB);
    pc.ellipse(27, 24 - breathe, 3, 2, darken(TURB, 0.1)); // shadow fold
    pc.rect(19, 24 - breathe, 12, 2, darken(TURB, 0.15));
    pc.line(21, 21 - breathe, 28, 25 - breathe, 1, darken(TURB, 0.22)); // wrap cloth line
    pc.px(21, 21 - breathe, 0xffffff); pc.px(22, 20 - breathe, 0xffffff); // turban highlight
    pc.disc(29, 21 - breathe, 1.4, GOLD); // turban jewel
    pc.px(28, 20 - breathe, 0xfff2a0);

    // arms
    if (greet) {
      pc.line(19, 38, 8, 28, 3, ROBE); pc.disc(7, 27, 2, SKIN); pc.line(19, 37, 9, 27, 1, ROBE_L);
      pc.line(32, 38, 42, 28, 3, ROBE_D); pc.disc(43, 27, 2, darken(SKIN, 0.1));
      pc.rect(9, 29, 2, 2, GOLD); pc.rect(40, 29, 2, 2, GOLD); // cuffs
    } else if (f === 2) {
      // counting coins: right hand raised with a gold coin
      pc.line(19, 38, 14, 44, 3, ROBE); pc.disc(13, 45, 2, SKIN); pc.line(19, 38, 14, 43, 1, ROBE_L);
      pc.line(32, 38, 38, 30, 3, ROBE_D); pc.disc(39, 29, 2, darken(SKIN, 0.1));
      pc.disc(40, 26, 1.6, GOLD); pc.px(40, 25, 0xfff2a0); pc.px(42, 24, 0xffffff); // coin + sparkle
      pc.rect(37, 31, 2, 2, GOLD); // cuff
    } else {
      pc.line(19, 38, 14, 46, 3, ROBE); pc.disc(13, 47, 2, SKIN); pc.line(19, 38, 14, 45, 1, ROBE_L);
      pc.line(32, 38, 37, 46, 3, ROBE_D); pc.disc(38, 47, 2, darken(SKIN, 0.1));
      pc.rect(13, 44, 2, 2, GOLD); pc.rect(36, 44, 2, 2, GOLD); // cuffs
    }
    pc.outline(OUT);
    pc.blitTo(ctx, f * MERCH_W, 0);
  }
  return c;
}
const LIT_FLAME = 0xffd060;

export const FLAG_W = 30, FLAG_H = 76, FLAG_FRAMES = 6;

/** Banner on a tall pole, cloth rippling over FLAG_FRAMES frames. */
export function bakeFlags(style: "saracen" | "crusader"): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = FLAG_W * FLAG_FRAMES; c.height = FLAG_H;
  const ctx = c.getContext("2d")!;
  const cloth = style === "saracen" ? 0x2a6a3a : 0xe4dcc6;
  const mark = style === "saracen" ? 0xe2b444 : 0xb01e22;
  const trim = style === "saracen" ? 0xe2b444 : 0xc89a3a;
  const CW = 22, CH = 14;
  for (let f = 0; f < FLAG_FRAMES; f++) {
    const pc = new PixelCanvas(FLAG_W, FLAG_H);
    // pole: lit left, shaded right, with a golden finial and a ring
    pc.rect(2, 4, 2, FLAG_H - 4, 0x3a2416); pc.rect(2, 4, 1, FLAG_H - 4, 0x5a3a22);
    pc.rect(3, 4, 1, FLAG_H - 4, 0x24150c);
    pc.rect(1, 20, 4, 1, GOLD); // cloth ring on the pole
    pc.disc(3, 3, 2, GOLD); pc.px(2, 2, 0xfff2a0);
    const ph = (f / FLAG_FRAMES) * Math.PI * 2;
    const off = (i: number) => Math.round(Math.sin(i * 0.42 - ph) * 2 * (i / CW));
    for (let i = 0; i < CW; i++) {
      const dy = off(i);
      const slope = off(i + 1) - dy;
      const col = slope > 0 ? darken(cloth, 0.22) : slope < 0 ? lighten(cloth, 0.12) : cloth;
      const len = CH - (i > CW - 4 && i % 2 ? 2 : 0); // ragged tail
      pc.rect(4 + i, 6 + dy, 1, len, col);
      // emblem
      if (style === "crusader") {
        if (i >= 8 && i <= 10) pc.rect(4 + i, 8 + dy, 1, CH - 4, slope > 0 ? darken(mark, 0.2) : mark);
        if (i >= 4 && i <= 14) pc.rect(4 + i, 11 + dy, 1, 3, slope > 0 ? darken(mark, 0.2) : mark);
      } else {
        const dx = i - 10;
        for (let j = 0; j < CH; j++) {
          const dyy = j - 7;
          const d1 = dx * dx + dyy * dyy, d2 = (dx - 2) * (dx - 2) + dyy * dyy;
          if (d1 <= 20 && d2 > 14) pc.px(4 + i, 6 + dy + j, slope > 0 ? darken(mark, 0.2) : mark);
        }
        if (i === 15) pc.rect(4 + i, 12 + dy, 1, 3, mark);
      }
      // gold-trimmed top edge catches the light, bottom hem falls into shadow
      pc.px(4 + i, 6 + dy, slope < 0 ? lighten(trim, 0.25) : trim);
      pc.px(4 + i, 6 + dy + len - 1, darken(cloth, 0.3));
      pc.px(4 + i, 6 + dy + len, darken(cloth, 0.45));
    }
    // small tassel where the cloth meets the pole
    pc.px(4, 6 + CH, GOLD); pc.px(4, 7 + CH, darken(GOLD, 0.3));
    pc.outline(OUT);
    pc.blitTo(ctx, f * FLAG_W, 0);
  }
  return c;
}
