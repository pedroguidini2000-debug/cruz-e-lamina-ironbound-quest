/** Tiny pixel-buffer painter used to author all procedural pixel art. */
export class PixelCanvas {
  readonly w: number;
  readonly h: number;
  readonly data: Uint32Array; // 0 = transparent, otherwise 0xRRGGBB + 1<<24 flag

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint32Array(w * h);
  }

  px(x: number, y: number, c: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = (c & 0xffffff) | 0x1000000;
  }

  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.data[y * this.w + x];
  }

  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }

  /** Thick line (round-ish brush). */
  line(x0: number, y0: number, x1: number, y1: number, t: number, c: number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
    const r = (t - 1) / 2;
    for (let s = 0; s <= steps; s++) {
      const x = x0 + (dx * s) / steps;
      const y = y0 + (dy * s) / steps;
      if (t <= 1) this.px(x, y, c);
      else this.disc(x, y, r, c);
    }
  }

  disc(cx: number, cy: number, r: number, c: number) {
    const R = Math.ceil(r);
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) if (i * i + j * j <= r * r + r * 0.8) this.px(cx + i, cy + j, c);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let j = -Math.ceil(ry); j <= ry; j++)
      for (let i = -Math.ceil(rx); i <= rx; i++)
        if ((i * i) / (rx * rx + 0.01) + (j * j) / (ry * ry + 0.01) <= 1) this.px(cx + i, cy + j, c);
  }

  /** Polygon fill (convex or concave, even-odd). */
  poly(pts: [number, number][], c: number) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
        if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) {
          xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]!); x < Math.round(xs[k + 1]!); x++) this.px(x, y, c);
    }
  }

  /** Adds a 1px dark outline around every filled pixel. */
  outline(c: number) {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1)) add.push(x, y);
      }
    for (let i = 0; i < add.length; i += 2) this.px(add[i]!, add[i + 1]!, c);
  }

  /** Rim light on top-left edges, shadow on bottom-right edges (only on non-outline colors). */
  shade(outline: number) {
    const o = (outline & 0xffffff) | 0x1000000;
    const copy = this.data.slice();
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : copy[y * this.w + x]);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const v = at(x, y);
        if (!v || v === o) continue;
        const up = at(x, y - 1);
        const dn = at(x + 1, y + 1);
        if (up === o || up === 0) this.data[y * this.w + x] = (lighten(v & 0xffffff, 0.18)) | 0x1000000;
        else if (dn === o || dn === 0) this.data[y * this.w + x] = (darken(v & 0xffffff, 0.22)) | 0x1000000;
      }
  }

  blitTo(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.data.length; i++) {
      const v = this.data[i]!;
      if (!v) continue;
      img.data[i * 4] = (v >> 16) & 255;
      img.data[i * 4 + 1] = (v >> 8) & 255;
      img.data[i * 4 + 2] = v & 255;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, ox, oy);
  }
}

export function lighten(c: number, a: number) {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return (Math.min(255, r + (255 - r) * a) << 16) | (Math.min(255, g + (255 - g) * a) << 8) | Math.min(255, b + (255 - b) * a);
}
export function darken(c: number, a: number) {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return (Math.round(r * (1 - a)) << 16) | (Math.round(g * (1 - a)) << 8) | Math.round(b * (1 - a));
}

/** Deterministic PRNG so art is identical every run. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
