import type Phaser from "phaser";
import { PixelCanvas, darken, lighten } from "./PixelCanvas";
import { MALIK_LOOK } from "./characters";

/** Malik subindo a escada de costas: 12 quadros pintados por cima dos quadros "climb" de perfil. */
const FRAMES = 12, SIZE = 96, LEATHER = 0x503323, BRASS = 0xb98a3d, GOLD = 0xe2b444;

function paintClimb(pc: PixelCanvas, ph: number) {
  const L = MALIK_LOOK, cape = L.cape!;
  const s = Math.sin(ph), cx = 48, ground = 93;
  const x = cx + Math.round(s); // o quadril acompanha a mao que sobe
  const hip = ground - 15 - Math.round(Math.abs(Math.cos(ph)));
  const sh = hip - 12, head = sh - 5, sway = -Math.round(s * 1.5);

  // pernas: o joelho abre para fora quando o pe sobe (pe direito junto com a mao esquerda)
  for (const side of [-1, 1]) {
    const lift = Math.round(2.5 * (1 + side * s));
    const foot = ground - 1 - lift, fx = cx + side * 4;
    const kx = x + side * Math.round(4 + lift * 0.6), ky = Math.round((hip + foot) / 2);
    const pants = side < 0 ? L.pants : darken(L.pants, 0.2);
    pc.line(x + side * 3, hip, kx, ky, 4, pants);
    pc.line(kx, ky, fx, foot - 1, 3, pants);
    pc.rect(fx - 2, foot - 2, 5, 3, L.boots);
    pc.rect(fx - 2, foot - 2, 5, 1, lighten(L.boots, 0.25));
  }

  // bracos alternados segurando as laterais da escada
  for (const side of [-1, 1]) {
    const hy = sh - 6 + Math.round(side * 4 * s), hx = cx + side * 7;
    const ex = x + side * 11, ey = Math.round((sh + 1 + hy) / 2) + 2;
    const sleeve = side < 0 ? L.tunic : darken(L.tunic, 0.18);
    pc.line(x + side * 5, sh + 1, ex, ey, 4, sleeve);
    pc.line(ex, ey, hx, hy, 3, sleeve);
    pc.line(Math.round((ex + hx) / 2), Math.round((ey + hy) / 2), hx, hy + 1, 3, LEATHER);
    pc.disc(hx, hy, 1.7, L.skin);
  }

  pc.poly([[x - 6, sh], [x + 6, sh], [x + 4, hip + 1], [x - 4, hip + 1]], L.tunic);
  // capa vermelha balancando ao contrario do corpo
  pc.poly([[x - 6, sh], [x + 6, sh], [x + 7 + sway, hip + 5], [x + 3 + sway, hip + 3], [x + sway, hip + 7], [x - 3 + sway, hip + 3], [x - 7 + sway, hip + 5]], cape);
  pc.line(x - 2, sh + 3, x - 3 + sway, hip + 3, 1, darken(cape, 0.35));
  pc.line(x + 3, sh + 4, x + 4 + sway, hip + 3, 1, darken(cape, 0.35));
  pc.line(x - 5, sh + 1, x - 6 + sway, hip + 3, 1, lighten(cape, 0.2));
  pc.line(x - 5, sh, x + 5, sh, 1, L.accent);

  // cimitarra presa na diagonal das costas
  pc.line(x - 7, hip + 3, x + 3, sh + 4, 3, LEATHER);
  pc.line(x - 6, hip + 1, x + 2, sh + 4, 1, lighten(LEATHER, 0.3));
  pc.disc(x - 7, hip + 3, 1.3, BRASS);
  pc.line(x + 1, sh + 1, x + 5, sh + 5, 2, BRASS);
  pc.line(x + 4, sh + 2, x + 7, sh - 1, 2, darken(LEATHER, 0.2));
  pc.disc(x + 7, sh - 1, 1.2, GOLD);

  // cabeca de costas: nuca, cabelo, turbante enrolado e a ponta solta
  pc.rect(x - 2, head + 3, 5, 3, L.skin);
  pc.rect(x - 3, head + 2, 7, 2, L.hair);
  pc.disc(x, head, 4.2, L.headColor);
  pc.line(x - 3, head - 3, x + 4, head, 1, lighten(L.headColor, 0.18));
  pc.line(x - 4, head - 1, x + 3, head + 2, 1, lighten(L.headColor, 0.28));
  pc.line(x - 4, head + 1, x + 1, head + 3, 1, darken(L.headColor, 0.3));
  pc.poly([[x + 1, head + 3], [x + 4, head + 3], [x + 4 + sway, sh + 7], [x + 1 + sway, sh + 6]], darken(L.headColor, 0.1));
  pc.line(x + 1 + sway, sh + 6, x + 4 + sway, sh + 7, 1, L.accent);
  pc.outline(0x120c10);
}

export function installMalikClimb(scene: Phaser.Scene) {
  if (!scene.textures.exists("malik")) return;
  const tex = scene.textures.get("malik") as Phaser.Textures.CanvasTexture;
  for (let i = 0; i < FRAMES; i++) {
    if (!tex.has(`climb_${i}`)) continue;
    const frame = tex.get(`climb_${i}`);
    const pc = new PixelCanvas(SIZE, SIZE);
    paintClimb(pc, (i / FRAMES) * Math.PI * 2);
    tex.context.clearRect(frame.cutX, frame.cutY, SIZE, SIZE);
    pc.blitTo(tex.context, frame.cutX, frame.cutY);
  }
  tex.refresh();
}
