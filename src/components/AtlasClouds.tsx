import { useEffect, useRef } from "react";
import { REGIONS } from "@/game/world";

// Nuvens em pixel art: desenhadas em 1/4 da resolução do mapa e ampliadas sem suavização.
const W = 341, H = 192;
const TONES = [[104, 100, 122], [140, 134, 150], [178, 170, 172], [211, 201, 189], [238, 229, 209]] as const;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

function bake() {
  const owner = new Uint8Array(W * H), tone = new Uint8Array(W * H), dist = new Float32Array(W * H);
  const far: number[] = REGIONS.map(() => 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    // fronteiras onduladas entre os territórios
    const wx = x + Math.sin(y / 9) * 5 + Math.sin(y / 23 + x / 31) * 7, wy = y + Math.sin(x / 11) * 5;
    let best = 0, d = Infinity;
    REGIONS.forEach((r, i) => { const v = Math.hypot(wx - (r.x * W) / 100, wy - (r.y * H) / 100); if (v < d) { d = v; best = i; } });
    owner[k] = best; dist[k] = d; far[best] = Math.max(far[best]!, d);
    // volume: montes sobrepostos, iluminados pelo alto à esquerda
    let light = -0.25;
    const cx = Math.floor(x / 18), cy = Math.floor(y / 12);
    for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 2; i <= cx + 1; i++) {
      const dx = x - (i + hash(i, j)) * 18, dy = (y - (j + hash(j, i)) * 12) * 1.3, rad = 9 + hash(i + 7, j + 3) * 9;
      if (dx * dx + dy * dy < rad * rad) light = -(dx * 0.45 + dy) / rad;
    }
    const dither = BAYER[(y % 4) * 4 + (x % 4)]! / 16 - 0.5;
    tone[k] = Math.max(0, Math.min(4, Math.round(2.2 + light * 2.1 + dither * 0.9)));
  }
  return { owner, tone, dist, far };
}
let cache: ReturnType<typeof bake> | undefined;

export function AtlasClouds({ hidden, opening }: { hidden: number[]; opening: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { owner, tone, dist, far } = (cache ??= bake());
    const img = ctx.createImageData(W, H), mask = new Uint8Array(W * H);
    const draw = (p: number) => {
      for (let k = 0; k < W * H; k++) {
        const o = owner[k]!;
        const gone = opening.includes(o) && dist[k]! / far[o]! < p * 1.2 - (BAYER[(Math.floor(k / W) % 4) * 4 + (k % 4)]! / 16) * 0.18;
        mask[k] = hidden.includes(o) && !gone ? 1 : 0;
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x, i = k * 4;
        let r = 0, g = 0, b = 0, a = 0;
        if (mask[k]) {
          const edge = (x > 0 && !mask[k - 1]) || (x < W - 1 && !mask[k + 1]) || (y > 0 && !mask[k - W]) || (y < H - 1 && !mask[k + W]);
          [r, g, b] = edge ? [56, 47, 68] : TONES[tone[k]!]!;
          a = 255;
        } else if (y >= 5 && mask[k - 5 * W]) { r = 20; g = 14; b = 30; a = 105; } // sombra sobre o terreno
        img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
      }
      ctx.putImageData(img, 0, 0);
    };
    draw(0);
    if (!opening.length) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = still ? 1 : Math.max(0, Math.min(1, (now - start - 300) / 1900));
      draw(t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [hidden, opening]);
  return <canvas ref={ref} width={W} height={H} className="atlas-clouds" aria-hidden="true" />;
}
