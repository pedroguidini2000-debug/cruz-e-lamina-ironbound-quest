import { PixelCanvas, darken, lighten } from "./PixelCanvas";
import { drawHuman } from "./rig";
import { pose } from "./rig";

export const ANGEL_W = 88, ANGEL_H = 66, ANGEL_FRAMES = 6;

/** Layered flight feathers behind a white-armoured medieval celestial soldier. */
export function bakeAngel() {
  const canvas = document.createElement("canvas");
  canvas.width = ANGEL_W * ANGEL_FRAMES; canvas.height = ANGEL_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  for (let f = 0; f < ANGEL_FRAMES; f++) {
    const pc = new PixelCanvas(ANGEL_W, ANGEL_H);
    const lift = Math.sin(f / ANGEL_FRAMES * Math.PI * 2) * 9;
    for (const side of [-1, 1]) {
      for (let feather = 0; feather < 10; feather++) {
        const rootX = 44 + side * 4, rootY = 28 + feather * 0.8;
        const tipX = 44 + side * (37 - feather * 1.7);
        const tipY = 10 + feather * 3.5 + lift;
        pc.poly([[rootX, rootY], [tipX, tipY], [tipX - side * 2, tipY + 8], [rootX, rootY + 6]], 0x787b87);
        pc.line(rootX, rootY + 2, tipX - side, tipY + 2, 3, feather % 2 ? 0xe4e8ed : 0xfff8df);
        pc.line(rootX, rootY + 3, tipX - side * 2, tipY + 6, 1, 0xb6c0ce);
      }
    }
    pc.ellipse(45, 9, 8, 2, 0xc89a3a);
    pc.line(39, 8, 49, 8, 1, 0xffed9a);
    drawHuman(pc, {
      skin: 0xd8b090, hair: 0xe4dcc6, tunic: 0xf1efe6, pants: 0xd6dbe0, boots: 0x909cad,
      metal: 0xe4e8ed, accent: 0xe2b444, cape: 0xe4dcc6, head: "greathelm", headColor: 0xe4e8ed,
      weapon: "sword", plate: true, tabard: true, tabardColor: 0xf1efe6, crossColor: 0xe2b444, bulk: 4,
    }, pose({ lean: 0.05, legF: [0.1, -0.2], legB: [-0.35, -0.55], armF: [0.9, 1.3], armB: [-0.9, -0.5], wpn: 1.2, cape: 0.7, air: Math.sin(f / 6 * Math.PI * 2) }), 1.1, 44, 57);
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