import { PixelCanvas } from "./PixelCanvas";

/** Visual imponente do Conselheiro: mais alto, coroa de ferro, ombreiras e olhos acesos. */
export const COUNSELLOR_W = 88, COUNSELLOR_H = 96, COUNSELLOR_FRAMES = 12;
const OUT = 0x0d0a13, IVORY = 0xd9d4c6, SHADE = 0x928e99, LIGHT = 0xf3eedc, RED = 0x7d1a2c, DEEP = 0x3f0c19, GOLD = 0xc29e52, IRON = 0x474857, STEEL = 0x9d9ba8;

export function paintCounsellor(frame: number) {
  const pc = new PixelCanvas(COUNSELLOR_W, COUNSELLOR_H);
  if (frame >= 10) {
    pc.poly([[10, 92], [24, 74], [50, 78], [72, 94], [10, 94]], DEEP);
    pc.poly([[16, 92], [28, 78], [48, 82], [64, 93], [16, 93]], IVORY);
    pc.line(14, 94, 70, 94, 2, RED);
    pc.disc(62, 86, 5, 0xc29a72); pc.line(18, 72, 76, 90, 3, GOLD);
    pc.outline(OUT); return pc;
  }
  const casting = frame >= 4 && frame <= 7, hurt = frame >= 8;
  const dy = hurt ? 5 : [0, 1, 2, 1][frame % 4]!;
  const sway = [0, 1, 0, -1][frame % 4]!;
  const hy = 24 + dy;
  // coroa de ferro: a argola santa com pontas
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.9 + i * 0.15), long = i % 2 ? 21 : 23;
    pc.line(44 + Math.cos(a) * 15, hy + Math.sin(a) * 15, 44 + Math.cos(a) * long, hy + Math.sin(a) * long, 2, STEEL);
  }
  pc.disc(44, hy, 18, OUT); pc.disc(44, hy, 17, IRON); pc.disc(44, hy, 14, STEEL); pc.disc(44, hy, 13, 0x1c0d17);
  for (let i = 0; i < 10; i++) pc.px(44 + Math.cos(i * 0.628) * 15.5, hy + Math.sin(i * 0.628) * 15.5, 0xe6d6a8);
  // manto pesado, forro vermelho e barra rasgada
  pc.poly([[30, 36 + dy], [58, 36 + dy], [68, 60], [76 + sway, 90], [10 - sway, 90], [20, 60]], DEEP);
  for (let x = 10; x < 74; x += 8) pc.poly([[x, 89], [x + 8, 89], [x + 4, 93 + (x % 3)]], DEEP);
  pc.poly([[33, 37 + dy], [55, 37 + dy], [61, 62], [65 + sway, 89], [23 - sway, 89], [27, 62]], IVORY);
  pc.poly([[30, 37 + dy], [22, 46], [12 - sway, 88], [21, 89], [33, 54]], SHADE);
  pc.poly([[58, 37 + dy], [66, 46], [74 + sway, 88], [65, 89], [55, 54]], SHADE);
  for (const [x, end] of [[35, 28], [39, 35], [50, 53], [54, 60]]) {
    pc.line(x!, 60, end! + sway, 88, 1, SHADE); pc.line(x! + 1, 60, end! + 2 + sway, 88, 1, LIGHT);
  }
  pc.line(33, 55, 21 - sway, 89, 2, RED); pc.line(55, 55, 67 + sway, 89, 2, RED);
  pc.line(23 - sway, 89, 65 + sway, 89, 2, GOLD);
  // gola alta
  pc.poly([[31, 38 + dy], [31, 24 + dy], [40, 37 + dy]], LIGHT);
  pc.poly([[57, 38 + dy], [57, 24 + dy], [48, 37 + dy]], LIGHT);
  // cabelo loiro longo, rosto na sombra, olhos azuis acesos
  pc.poly([[38, 14 + dy], [50, 14 + dy], [54, 24 + dy], [54, 40 + dy], [48, 36 + dy], [40, 36 + dy], [34, 40 + dy], [34, 24 + dy]], 0xab7f3e);
  pc.poly([[39, 18 + dy], [50, 18 + dy], [50, 28 + dy], [46, 35 + dy], [43, 35 + dy], [39, 28 + dy]], 0xcf9f84);
  pc.rect(39, 18 + dy, 12, 7, 0x60404c);
  pc.rect(38, 14 + dy, 13, 4, 0xd9b162); pc.rect(40, 14 + dy, 8, 1, 0xf7da90);
  pc.line(40, 21 + dy, 43, 23 + dy, 1, OUT); pc.line(46, 23 + dy, 49, 21 + dy, 1, OUT);
  pc.rect(41, 24 + dy, 2, 2, 0x6fc4ff); pc.rect(47, 24 + dy, 2, 2, 0x6fc4ff);
  pc.px(42, 24 + dy, 0xffffff); pc.px(47, 24 + dy, 0xffffff);
  pc.line(43, 31 + dy, 47, 31 + dy, 1, 0x6b3f44);
  // faixa vermelha com a cruz e cinto
  pc.poly([[39, 36 + dy], [50, 36 + dy], [50, 80], [44, 86], [39, 80]], RED);
  pc.line(39, 38 + dy, 39, 79, 1, GOLD); pc.line(50, 38 + dy, 50, 79, 1, GOLD);
  pc.rect(43, 43 + dy, 3, 18, GOLD); pc.rect(40, 48 + dy, 9, 3, GOLD);
  pc.rect(31, 63, 27, 3, GOLD); pc.disc(44, 64, 3, DEEP);
  // ombreiras largas com espinhos
  for (const m of [-1, 1]) {
    const x = (d: number) => 44 + m * d;
    pc.poly([[x(22), 37 + dy], [x(27), 25 + dy], [x(16), 35 + dy]], STEEL);
    pc.poly([[x(8), 34 + dy], [x(23), 37 + dy], [x(21), 48 + dy], [x(9), 43 + dy]], IRON);
    pc.line(x(8), 34 + dy, x(23), 37 + dy, 2, GOLD);
    pc.disc(x(16), 40 + dy, 2, RED);
  }
  // braço e cetro
  const handY = casting ? 36 - (frame - 4) * 3 : 54 + dy;
  const top = casting ? 4 : 14 + dy;
  pc.poly([[57, 43 + dy], [63, 44 + dy], [68, handY], [69, handY + 8], [60, 62], [55, 55]], IVORY);
  pc.rect(66, handY, 5, 7, RED);
  pc.rect(69, top + 10, 3, 84 - top, 0x6d5028); pc.rect(69, top + 10, 1, 84 - top, 0xe8d08a);
  pc.rect(68, top, 5, 22, GOLD); pc.rect(61, top + 5, 19, 5, GOLD);
  pc.disc(70, top + 8, 5, IRON); pc.disc(70, top + 8, 3, casting ? 0xfff7d6 : 0xb02f48);
  pc.rect(68, handY + 1, 5, 5, 0xd6a386);
  pc.outline(OUT); pc.shade(OUT);
  return pc;
}
