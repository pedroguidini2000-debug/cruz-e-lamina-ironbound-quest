import { PixelCanvas, darken, lighten, rng } from "./PixelCanvas";

export const GROUND_TILE_W = 512;
/** Rows drawn ABOVE the walking line (pebbles, bones, tufts): they sit behind the characters. */
export const GROUND_TOP = 10;
/** 10 rows above + the 34 rows between the walking line and the bottom of the screen. */
export const GROUND_TILE_H = 44;
export type GroundTheme = "city" | "camp" | "fortress" | "harbor";

const OUT = 0x0c0707;
const mix = (a: number, b: number, t: number): number => {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
};

/** Paints a horizontally seamless strip of ground for one level (stones, dirt or planks + clutter + puddles). */
export function paintGround(pc: PixelCanvas, theme: GroundTheme, tint: number, id: number) {
  const W = GROUND_TILE_W, GL = GROUND_TOP, H = GROUND_TILE_H;
  const r = rng(id * 7919 + 101);
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const wx = (x: number) => ((Math.round(x) % W) + W) % W;
  const px = (x: number, y: number, c: number) => pc.px(wx(x), y, c);
  const rect = (x: number, y: number, w: number, h: number, c: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
  const line = (x0: number, y0: number, x1: number, y1: number, c: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) px(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
  };
  const disc = (cx: number, cy: number, rad: number, c: number) => {
    for (let j = -Math.ceil(rad); j <= rad; j++) for (let i = -Math.ceil(rad); i <= rad; i++) if (i * i + j * j <= rad * rad + 0.4) px(cx + i, cy + j, c);
  };

  const base = theme === "harbor" ? mix(tint, 0x6a4a30, 0.55)
    : theme === "fortress" ? mix(tint, 0x4a5262, 0.4)
    : theme === "camp" ? mix(tint, 0x7a5a36, 0.45)
    : mix(tint, 0x6a5648, 0.4);
  const mortar = darken(base, 0.62);
  const surfaceH = H - GL;

  // ------------------------------------------------------------ surface
  for (let y = GL; y < H; y++) for (let x = 0; x < W; x++) px(x, y, base);

  const rowsOf = (heights: number[], minW: number, maxW: number, draw: (x: number, y: number, w: number, h: number, row: number) => void) => {
    let y = GL;
    heights.forEach((h, row) => {
      const widths: number[] = [];
      let rem = W;
      while (rem > 0) {
        let w = Math.min(rem, ri(minW, maxW));
        if (rem - w < minW) w = rem;
        widths.push(w); rem -= w;
      }
      let x = ri(0, W - 1);
      for (const w of widths) { draw(x, y, w, h, row); x += w; }
      y += h;
    });
  };

  if (theme === "city" || theme === "fortress") {
    const big = theme === "fortress";
    rowsOf(big ? [6, 7, 9, 12] : [5, 6, 7, 8, 8], big ? 26 : 12, big ? 46 : 24, (x, y, w, h, row) => {
      const v = (r() - 0.5) * 0.28;
      const col = v > 0 ? lighten(base, v) : darken(base, -v);
      const tinted = theme === "city" ? mix(col, 0x5a4636, r() * 0.25) : mix(col, 0x3a4658, r() * 0.25);
      rect(x + 1, y + 1, w - 1, h - 1, tinted);
      rect(x + 1, y, w - 1, 1, mortar);               // joint above
      rect(x, y, 1, h, mortar);                      // joint left
      rect(x + 1, y + 1, w - 2, 1, lighten(tinted, 0.2));   // lit top edge
      rect(x + 1, y + 1, 1, h - 2, lighten(tinted, 0.1));   // lit left edge
      rect(x + 2, y + h - 1, w - 2, 1, darken(tinted, 0.22)); // shaded bottom
      rect(x + w - 1, y + 2, 1, h - 3, darken(tinted, 0.16));
      for (let i = 0; i < (w * h) / 22; i++) px(x + 2 + r() * (w - 4), y + 2 + r() * (h - 3), r() < 0.5 ? darken(tinted, 0.14) : lighten(tinted, 0.08));
      if (row === 0 && r() < 0.5) { // stones that poke above the walking line
        const bump = ri(1, 2);
        rect(x + 2, y - bump, w - 3, bump, tinted); rect(x + 2, y - bump, w - 3, 1, lighten(tinted, 0.22));
        rect(x + 1, y - bump, 1, bump, mortar);
      }
    });
  } else if (theme === "harbor") {
    const heights = [6, 6, 7, 7, 8];
    let y = GL;
    for (const h of heights) {
      let x = ri(0, W - 1), rem = W;
      while (rem > 0) {
        const w = Math.min(rem, ri(60, 130)); rem -= w;
        const wet = r() < 0.35;
        const col = mix(base, wet ? 0x2a1c16 : 0x7a5a3a, 0.25 + r() * 0.2);
        rect(x + 1, y + 1, w - 1, h - 1, col);
        rect(x, y, w, 1, mortar);                       // gap between rows
        rect(x, y, 1, h, mortar);                       // butt joint
        rect(x + 1, y + 1, w - 1, 1, lighten(col, 0.18));
        rect(x + 1, y + h - 1, w - 1, 1, darken(col, 0.25));
        for (let k = 0; k < w / 9; k++) rect(x + 2 + r() * (w - 6), y + 2 + r() * (h - 3), ri(4, 9), 1, darken(col, 0.16)); // wood grain
        for (const nx of [x + 3, x + w - 4]) { px(nx, y + 2, 0x1a1210); px(nx, y + 3, 0x6a5a4a); } // nails
        x += w;
      }
      y += h;
    }
  } else { // camp: trampled earth
    for (let i = 0; i < W * surfaceH * 0.07; i++) px(r() * W, GL + 2 + r() * (surfaceH - 2), r() < 0.55 ? darken(base, 0.18 + r() * 0.12) : lighten(base, 0.08 + r() * 0.1));
    for (let i = 0; i < 70; i++) { // clods
      const cx = r() * W, cy = GL + 3 + r() * (surfaceH - 6), cw = ri(3, 7);
      rect(cx, cy, cw, 1, lighten(base, 0.14)); rect(cx + 1, cy + 1, cw - 1, 1, darken(base, 0.24));
    }
    for (let i = 0; i < 9; i++) { // darker mud patches with a wet sheen
      const mx = r() * W, my = GL + 6 + r() * (surfaceH - 16), mw = ri(14, 30), mh = ri(3, 5);
      for (let j = 0; j < mh; j++) { const span = Math.round(mw * Math.sqrt(1 - Math.pow((j - mh / 2 + 0.5) / (mh / 2), 2))); rect(mx - span / 2, my + j, span, 1, j === 0 ? mix(darken(base, 0.35), 0x8a4a34, 0.3) : darken(base, 0.3 + 0.04 * j)); }
    }
    for (let i = 0; i < 12; i++) { const hx = r() * W, hy = GL + 5 + r() * (surfaceH - 14); px(hx, hy, darken(base, 0.5)); px(hx + 1, hy + 1, darken(base, 0.5)); px(hx + 2, hy, darken(base, 0.5)); px(hx, hy + 1, lighten(base, 0.12)); } // hoof prints
    for (const ry of [GL + 12, GL + 21]) { // wheel ruts
      for (let x = 0; x < W; x++) { const wob = Math.round(Math.sin(x / 23 + ry) * 1); px(x, ry + wob, darken(base, 0.36)); if ((x + ry) % 3) px(x, ry + wob + 1, lighten(base, 0.1)); }
    }
    for (let i = 0; i < 40; i++) { const sx = r() * W, sy = GL + 3 + r() * (surfaceH - 5); line(sx, sy, sx + ri(2, 5), sy + ri(-1, 1), r() < 0.5 ? 0xb89a4a : 0x8a7236); } // straw
    for (let i = 0; i < 22; i++) { const sx = r() * W, sy = GL + 4 + r() * (surfaceH - 8), c = mix(base, 0x7a7a80, 0.4); rect(sx, sy, 3, 2, c); rect(sx, sy, 3, 1, lighten(c, 0.2)); rect(sx + 1, sy + 2, 2, 1, darken(c, 0.3)); }
  }

  // ------------------------------------------------------------ wear: cracks, moss, blood, puddles
  if (theme !== "camp") {
    for (let i = 0; i < 14; i++) {
      let cx = r() * W, cy = GL + 2 + r() * 8;
      for (let k = 0; k < ri(8, 20); k++) { px(cx, cy, darken(base, 0.7)); cx += ri(-1, 1); cy += r() < 0.7 ? 1 : 0; if (cy >= H - 1) break; }
    }
  }
  if (theme === "fortress") for (let i = 0; i < 30; i++) { const mx = r() * W, my = GL + 1 + r() * 12; rect(mx, my, ri(3, 8), 1, 0x3a4a30); px(mx + 1, my - 1, 0x4a5a3a); }
  for (let i = 0; i < 9; i++) { // old blood
    const bx = r() * W, by = GL + 2 + r() * 14;
    for (let k = 0; k < 14; k++) px(bx + ri(-4, 4), by + ri(-1, 2), r() < 0.5 ? 0x5a0a10 : 0x3a060a);
  }
  const puddles = theme === "harbor" ? 5 : theme === "camp" ? 4 : 3;
  for (let i = 0; i < puddles; i++) { // puddles that reflect the red sky
    const pxc = Math.round(r() * W), pw = ri(14, 30), py = GL + ri(11, 24);
    for (let x = -pw; x <= pw; x++) {
      const k = 1 - Math.abs(x) / pw;
      px(pxc + x, py, mix(darken(base, 0.5), 0x8a3030, 0.5 * k));
      if (k > 0.3) px(pxc + x, py + 1, mix(darken(base, 0.6), 0x6a2428, 0.5 * k));
      if (k > 0.55) px(pxc + x, py - 1, mix(darken(base, 0.45), 0xb04a3a, 0.4 * k));
    }
    px(pxc - pw / 3, py - 1, 0xffb08a); px(pxc + pw / 4, py, 0xff9a6a);
  }
  for (let i = 0; i < 26; i++) px(r() * W, GL + 1 + r() * (surfaceH - 4), r() < 0.5 ? 0xff8a2a : 0xffc04a); // glowing embers

  // ------------------------------------------------------------ clutter above the walking line
  const pebble = (x: number, h: number) => { const c = mix(base, 0x8a8a90, 0.35); rect(x, GL - h, h + 2, h, c); rect(x, GL - h, h + 2, 1, lighten(c, 0.28)); rect(x + h + 1, GL - h + 1, 1, h - 1, darken(c, 0.3)); };
  for (let i = 0; i < 26; i++) pebble(r() * W, ri(1, 3));
  const tuft = (x: number) => { for (let k = 0; k < ri(3, 5); k++) line(x + k, GL, x + k + ri(-2, 2), GL - ri(3, 7), r() < 0.5 ? mix(base, 0x5a5a2a, 0.6) : 0x3a3420); };
  for (let i = 0; i < (theme === "harbor" ? 2 : 16); i++) tuft(r() * W);
  const bone = (x: number) => { rect(x, GL - 2, 7, 1, 0xd8ccb0); disc(x, GL - 2, 1, 0xd8ccb0); disc(x + 7, GL - 3, 1, 0xd8ccb0); px(x + 3, GL - 3, 0xb8ac90); };
  const skull = (x: number) => { disc(x + 2, GL - 3, 2.2, 0xd8ccb0); rect(x + 1, GL - 1, 3, 1, 0xb8ac90); px(x + 1, GL - 4, 0x1a1210); px(x + 3, GL - 4, 0x1a1210); px(x + 2, GL - 2, 0x1a1210); };
  for (let i = 0; i < (theme === "harbor" ? 2 : 7); i++) bone(r() * W);
  for (let i = 0; i < (id === 3 ? 7 : 3); i++) skull(r() * W);
  for (let i = 0; i < 5; i++) { // broken arrows and spent shafts
    const ax = r() * W; line(ax, GL - 1, ax + ri(6, 10), GL - ri(1, 3), 0x7a5a3a); px(ax, GL - 2, 0xd8d0c0); px(ax + 1, GL - 3, 0xd8d0c0);
  }
  if (id === 3) { // the Valley of the Dead: grave crosses and swords planted in the earth
    for (let i = 0; i < 5; i++) {
      const gx = Math.round((i + 0.3 + r() * 0.5) * (W / 5)), lean = ri(-1, 1), hgt = ri(9, 12);
      for (let k = 0; k < hgt; k++) { px(gx + Math.round((lean * k) / hgt * 2), GL - k, 0x4a3224); px(gx + 1 + Math.round((lean * k) / hgt * 2), GL - k, 0x6a4a34); }
      rect(gx - 3 + lean, GL - hgt + 4, 8, 2, 0x4a3224); rect(gx - 3 + lean, GL - hgt + 4, 8, 1, 0x6a4a34);
      rect(gx + 3 + lean, GL - hgt + 6, 1, 4, 0x8a1c24); // faded cloth strip
    }
    for (let i = 0; i < 3; i++) { const sx = r() * W; rect(sx, GL - 10, 1, 10, 0x9aa0a8); px(sx, GL - 10, 0xe0e4e8); rect(sx - 2, GL - 7, 5, 1, 0x6a5a3a); px(sx, GL - 11, 0x6a5a3a); }
  }
  if (theme === "harbor") { // coiled rope and a net on the planks
    for (const ox of [Math.round(r() * W), Math.round(r() * W)]) { for (let k = 0; k < 3; k++) { rect(ox - 4 + k, GL - 3 + k, 9 - 2 * k, 1, k % 2 ? 0x6a5a3a : 0x9a8a5a); } rect(ox - 4, GL - 1, 9, 1, 0x3a2a1a); }
  }
  if (theme === "fortress") for (let i = 0; i < 6; i++) { const sx = r() * W, sh = ri(3, 6); rect(sx, GL - sh, sh + 3, sh, mix(base, 0x606878, 0.3)); rect(sx, GL - sh, sh + 3, 1, lighten(base, 0.3)); px(sx + sh, GL - 1, darken(base, 0.4)); }

  // ------------------------------------------------------------ outline above the surface + fade into darkness at the bottom
  const fadeFrom = GL + 16;
  for (let y = fadeFrom; y < H; y++) {
    const t = (y - fadeFrom) / (H - 1 - fadeFrom);
    for (let x = 0; x < W; x++) {
      const v = pc.get(x, y); if (!v) continue;
      const c = v & 0xffffff;
      const dither = ((x + y) & 1) === 0;
      pc.px(x, y, mix(c, 0x0a0606, Math.min(0.88, t * (dither ? 0.85 : 0.55))));
    }
  }
  for (let x = 0; x < W; x++) { // single dark line right on top of the walking surface
    for (let y = 0; y < GL; y++) if (pc.get(x, y) === 0 && pc.get(x, y + 1)) { pc.px(x, y, OUT); }
  }
}

export function bakeGround(theme: GroundTheme, tint: number, id: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = GROUND_TILE_W; canvas.height = GROUND_TILE_H;
  const pc = new PixelCanvas(GROUND_TILE_W, GROUND_TILE_H);
  paintGround(pc, theme, tint, id);
  pc.blitTo(canvas.getContext("2d")!, 0, 0);
  return canvas;
}
