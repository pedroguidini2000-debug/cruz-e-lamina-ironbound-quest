import { useEffect, useRef } from "react";
import map from "@/assets/world-map.png.asset.json";
import { REGIONS } from "@/game/world";

// Territórios desconhecidos são pergaminho em branco; ao descobrir, um pedaço rasgado chega e completa o mapa.
const W = 341, H = 192, S = 4;
const PAPER = [[92, 64, 40], [145, 112, 72], [183, 151, 103], [207, 179, 126], [223, 199, 148]] as const;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
/** Ruído suave, para as manchas do papel. */
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u, b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return a + (b - a) * v;
};

function bake() {
  const owner = new Uint8Array(W * H), tone = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, rag = (hash(x >> 1, y >> 1) - 0.5) * 3;
    const wx = x + Math.sin(y / 9) * 5 + Math.sin(y / 23 + x / 31) * 7 + rag, wy = y + Math.sin(x / 11) * 5 + rag;
    let best = 0, d = Infinity;
    REGIONS.forEach((r, i) => { const v = Math.hypot(wx - (r.x * W) / 100, wy - (r.y * H) / 100); if (v < d) { d = v; best = i; } });
    owner[k] = best;
    let t = 3 + (noise(x / 28, y / 28) - 0.5) * 2.2 + (noise(x / 7, y / 7) - 0.5) * 0.9;
    t -= Math.max(0, 14 - Math.min(x, y, W - 1 - x, H - 1 - y)) / 6; // bordas envelhecidas
    for (const fold of [x - 114, x - 228, y - 96]) { if (fold === 0) t -= 0.9; if (fold === 1) t += 0.8; } // dobras
    t += BAYER[(y % 4) * 4 + (x % 4)]! / 16 - 0.5;
    tone[k] = Math.max(1, Math.min(4, Math.round(t)));
  }
  return { owner, tone };
}
let cache: ReturnType<typeof bake> | undefined;

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/** Pinta em baixa resolução, um pixel por vez. */
function paint(target: HTMLCanvasElement, color: (k: number, x: number, y: number) => readonly number[] | null) {
  const ctx = target.getContext("2d")!, img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, c = color(k, x, y);
    if (c) img.data.set([c[0]!, c[1]!, c[2]!, c[3] ?? 255], k * 4);
  }
  ctx.putImageData(img, 0, 0);
}

function isEdge(inside: (k: number) => boolean, k: number, x: number, y: number) {
  return (x > 0 && !inside(k - 1)) || (x < W - 1 && !inside(k + 1)) || (y > 0 && !inside(k - W)) || (y < H - 1 && !inside(k + W));
}

export function AtlasClouds({ hidden, opening }: { hidden: number[]; opening: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { owner, tone } = (cache ??= bake());
    const paper = canvas(W, H);
    const paintPaper = (covered: number[]) => {
      const inside = (k: number) => covered.includes(owner[k]!);
      paint(paper, (k, x, y) => {
        if (!inside(k)) return y >= 3 && inside(k - 3 * W) ? [30, 18, 8, 100] : null; // sombra do papel
        if (isEdge(inside, k, x, y)) return PAPER[0];
        const seam = (x < W - 1 && owner[k + 1] !== owner[k]) || (y < H - 1 && owner[k + W] !== owner[k]);
        return PAPER[seam ? 1 : tone[k]!]!;
      });
    };
    const clear = () => { ctx.clearRect(0, 0, W * S, H * S); ctx.imageSmoothingEnabled = false; ctx.drawImage(paper, 0, 0, W * S, H * S); };
    paintPaper(hidden);
    clear();
    if (!opening.length) return;

    const done = hidden.filter(i => !opening.includes(i));
    const image = new Image();
    let frame = 0, cancelled = false;
    image.onload = () => {
      if (cancelled) return;
      const pieces = opening.map(id => {
        const inside = (k: number) => owner[k] === id;
        const shape = canvas(W, H), rim = canvas(W, H), piece = canvas(W * S, H * S);
        paint(shape, k => (inside(k) ? PAPER[4] : null));
        paint(rim, (k, x, y) => (inside(k) && isEdge(inside, k, x, y) ? [244, 228, 184] : null));
        const p = piece.getContext("2d")!;
        p.imageSmoothingEnabled = false;
        p.drawImage(shape, 0, 0, W * S, H * S);
        p.globalCompositeOperation = "source-in";
        p.drawImage(image, 0, 0, W * S, H * S);
        return { piece, rim, cx: (REGIONS[id]!.x / 100) * W * S, cy: (REGIONS[id]!.y / 100) * H * S };
      });
      const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      let start = 0, landed = false;
      const tick = (now: number) => {
        start ||= now;
        const time = still ? 5000 : now - start - 300;
        const fly = Math.max(0, Math.min(1, time / 1400)), settle = Math.max(0, Math.min(1, (time - 1400) / 500));
        const left = (1 - fly) ** 3;
        if (fly === 1 && !landed) { landed = true; paintPaper(done); }
        clear();
        for (const { piece, rim, cx, cy } of pieces) {
          ctx.save();
          ctx.translate(cx + left * 160, cy - left * 420);
          ctx.rotate(left * 0.22);
          ctx.scale(1 + left * 0.22, 1 + left * 0.22);
          ctx.translate(-cx, -cy);
          ctx.globalAlpha = Math.min(1, fly * 5);
          if (!landed) {
            ctx.shadowColor = "rgba(20,10,4,.6)";
            ctx.shadowOffsetX = ctx.shadowOffsetY = 6 + left * 40;
            ctx.drawImage(piece, 0, 0);
            ctx.shadowColor = "transparent";
          }
          ctx.globalAlpha *= 1 - settle; // o rasgo some depois que a peça encaixa
          ctx.drawImage(rim, 0, 0, W * S, H * S);
          ctx.restore();
        }
        if (settle < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    image.onerror = () => { paintPaper(done); clear(); };
    image.src = map.url;
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [hidden, opening]);
  return <canvas ref={ref} width={W * S} height={H * S} className="atlas-clouds" aria-hidden="true" />;
}
