import { PixelCanvas, darken, lighten } from "./PixelCanvas";

/** Skeletal pose for the procedural pixel-art human rig. Angles are radians. */
export interface Pose {
  lean: number;
  legF: [number, number];
  legB: [number, number];
  armF: [number, number];
  armB: [number, number];
  wpn: number;
  air: number;
  rot: number;
  dx: number;
  head: number;
  cape: number;
  shieldUp?: boolean | undefined;
  bow?: number;
  glow?: boolean;
  bell?: boolean;
  /** Squash & stretch around the feet (1 = none). Skul-style juice for jumps, landings and lunges. */
  sx?: number;
  sy?: number;
  /** Motion smear: signed sweep (radians) the weapon just travelled to reach `wpn`. Drawn as a pale crescent behind the blade. */
  trail?: number;
}

export const basePose = (): Pose => ({
  lean: 0.05,
  legF: [0.15, 0.05],
  legB: [-0.15, -0.1],
  armF: [0.5, 1.2],
  armB: [-0.2, 0.2],
  wpn: 0.7,
  air: 0,
  rot: 0,
  dx: 0,
  head: 0,
  cape: 0.2,
});

export const pose = (p: Partial<Pose>): Pose => ({ ...basePose(), ...p });

export type HeadGear = "turban" | "helm" | "greathelm" | "crown" | "coif" | "hood" | "mitre" | "angel";
export type Weapon = "scimitar" | "sword" | "greatsword" | "hammer" | "bow" | "mace" | "royal" | "staff";

export interface Look {
  skin: number;
  hair: number;
  tunic: number;
  pants: number;
  boots: number;
  metal: number;
  accent: number;
  cape?: number;
  head: HeadGear;
  headColor: number;
  weapon: Weapon;
  shield?: number;
  tabard?: boolean;
  tabardColor?: number;
  crossColor?: number;
  bulk: number;
  beard?: boolean;
  plate?: boolean;
  damaged?: number;
}

const OUT = 0x120c10;
const GOLD = 0xe2b444;
const BRASS = 0xb98a3d;
const IVORY = 0xe8dfc8;
const LEATHER = 0x503323;
const CRIMSON = 0x8f2630;
const STEEL_LIGHT = 0xd5d9dc;
const STEEL_DARK = 0x343941;
const PI_ = Math.PI;

/** Render the shared articulated character and add hand-authored heraldry for named bosses. */
export function drawHuman(pc: PixelCanvas, look: Look, p: Pose, s: number, cx: number, ground: number): () => void {
  const L = { thigh: 8 * s, shin: 8 * s, torso: 12 * s, up: 6.5 * s, fore: 6 * s };
  const v = (a: number, len: number): [number, number] => [Math.sin(a) * len, Math.cos(a) * len];
  const legY = (l: [number, number]) => Math.cos(l[0]) * L.thigh + Math.cos(l[1]) * L.shin;
  const hipH = Math.max(legY(p.legF), legY(p.legB));
  const hip: [number, number] = [cx + p.dx * s, ground - hipH - p.air * s];
  const pivot: [number, number] = [cx, ground];
  const cr = Math.cos(p.rot), sr = Math.sin(p.rot);
  const sqx = p.sx ?? 1, sqy = p.sy ?? 1;
  const T = (q: [number, number]): [number, number] => {
    const x = (q[0] - pivot[0]) * sqx, y = (q[1] - pivot[1]) * sqy;
    return [pivot[0] + x * cr - y * sr, pivot[1] + x * sr + y * cr];
  };
  const add = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];
  const shoulder = add(hip, [Math.sin(p.lean) * L.torso, -Math.cos(p.lean) * L.torso]);
  const head = add(shoulder, [Math.sin(p.lean + p.head) * 5 * s, -Math.cos(p.lean + p.head) * 5 * s]);
  const armV = (a: number, len: number): [number, number] => [Math.sin(a) * len, Math.cos(a) * len];
  const limb = (start: [number, number], angles: [number, number], len1: number, len2: number, arm = false) => {
    const joint = add(start, (arm ? armV : v)(angles[0], len1));
    return [start, joint, add(joint, (arm ? armV : v)(angles[1], len2))] as const;
  };
  const line = (a: [number, number], b: [number, number], width: number, color: number) => {
    const A = T(a), B = T(b);
    pc.line(A[0], A[1], B[0], B[1], width, color);
  };
  const poly = (pts: [number, number][], color: number) => pc.poly(pts.map(T), color);
  const disc = (at: [number, number], radius: number, color: number) => {
    const q = T(at);
    pc.disc(q[0], q[1], radius, color);
  };
  const shB = add(shoulder, [-1.5 * s, 0.5 * s]);
  const shF = add(shoulder, [1 * s, 0.5 * s]);
  const armB = limb(shB, p.armB, L.up, L.fore, true);
  const armF = limb(shF, p.armF, L.up, L.fore, true);
  const legB = limb(hip, p.legB, L.thigh, L.shin);
  const legF = limb(hip, p.legF, L.thigh, L.shin);
  const limbT = Math.max(2, Math.round(3 * s));
  const legCol = look.plate ? look.metal : look.pants;
  const armCol = look.plate ? look.metal : look.tunic;
  const carrasco = look.weapon === "hammer" && look.bulk >= 5;
  const grandmaster = look.head === "crown" && look.weapon === "greatsword";
  // Soldiers, templars, heavies, knights and paladins wear fully closed medieval helms (the bosses keep their own masks).
  const closedHelmed = look.head === "helm" || (look.head === "greathelm" && !carrasco);

  // Boss silhouettes get distinct shapes before the shared limbs and torso are drawn.
  if (look.cape !== undefined) {
    const flutter = p.cape;
    const left = add(shoulder, [-2 * s, 0]);
    const tail = add(hip, [(-7 - flutter * 8) * s, (8 - flutter * 5) * s]);
    const tail2 = add(hip, [(-2 - flutter * 5) * s, 11 * s]);
    if (carrasco) {
      // Tattered crimson mantle: dark lining, bright outer layer and a shredded, jagged hem.
      const a = add(left, [2 * s, -s]), b = add(left, [-3 * s, 0]), c = add(tail, [-2 * s, 2 * s]), d = add(tail2, [2 * s, 0]);
      poly([a, b, c, d], darken(look.cape, 0.55));
      poly([add(a, [0, 1.2 * s]), add(b, [0.8 * s, s]), add(c, [0.6 * s, -0.8 * s]), add(d, [-0.8 * s, -0.8 * s])], look.cape);
      line(add(left, [-s, 2 * s]), add(tail, [0.4 * s, 0]), Math.max(1, s), lighten(look.cape, 0.14));
      for (let i = 0; i < 6; i++) {
        const pt = (t: number): [number, number] => [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t];
        poly([pt(i / 6), pt((i + 1) / 6), add(pt((i + 0.5) / 6), [-(1.2 + (i % 3) * 0.9) * s, (2.4 + ((i * 5) % 3) * 1.1) * s])], i % 2 ? darken(look.cape, 0.25) : look.cape);
      }
      for (let i = 0; i < 5; i++) disc(add(left, [-(1 + i * 0.9) * s, (3 + ((i * 7) % 5) * 1.6) * s]), Math.max(0.6, 0.6 * s), 0x3a040a);
    } else if (grandmaster) {
      poly([add(left, [2 * s, -s]), add(left, [-2.5 * s, 0]), add(tail, [-s, 2 * s]), add(tail2, [2 * s, 0])], darken(look.cape, 0.08));
      line(add(left, [-2 * s, 0]), add(tail, [-s, 2 * s]), Math.max(1, s), GOLD);
    } else {
      poly([add(left, [2 * s, -s]), add(left, [-2 * s, 0]), tail, tail2], darken(look.cape, 0.15));
      // Subtle woven border and folds keep the cloth readable at small scale.
      line(add(left, [0, 1.5 * s]), add(tail, [0, 1.5 * s]), Math.max(1, s), darken(look.cape, 0.38));
      line(add(left, [1.5 * s, 1.5 * s]), add(hip, [-1.5 * s, 7 * s]), Math.max(1, s), lighten(look.cape, 0.16));
    }
  }

  const shade = (color: number) => darken(color, 0.35);
  /** Tapered armour plate between two joints: lit upper edge, shaded lower edge, riveted bands. (Carrasco only.) */
  const plateLimb = (a: [number, number], b: [number, number], wa: number, wb: number, base: number, bands = 3) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const up = ny < 0 ? 1 : -1;
    const P = (t: number, k: number): [number, number] => {
      const w = wa + (wb - wa) * t;
      return [a[0] + dx * t + nx * k * w, a[1] + dy * t + ny * k * w];
    };
    poly([P(0, -1), P(1, -1), P(1, 1), P(0, 1)], base);
    line(P(0, 0.72 * up), P(1, 0.72 * up), Math.max(1, 0.9 * s), lighten(base, 0.5));
    line(P(0, -0.8 * up), P(1, -0.8 * up), Math.max(1, 0.9 * s), darken(base, 0.4));
    for (let i = 1; i <= bands; i++) {
      const t = i / (bands + 1);
      line(P(t, -1), P(t, 1), Math.max(1, 0.9 * s), darken(base, 0.45));
      line(P(t + 0.05, -0.85), P(t + 0.05, 0.85), Math.max(1, 0.5 * s), lighten(base, 0.22));
      disc(P(t, 0.6 * up), Math.max(0.5, 0.35 * s), GOLD);
    }
  };
  const bronze = look.metal;
  const plateArm = (arm: readonly [[number, number], [number, number], [number, number]], back: boolean) => {
    const base = back ? darken(bronze, 0.3) : bronze;
    plateLimb(arm[0], arm[1], 2.7 * s, 2.3 * s, base, 3);
    // spiked elbow cop
    disc(arm[1], 2.6 * s, lighten(base, 0.38));
    disc(arm[1], 2.1 * s, darken(base, 0.1));
    disc(add(arm[1], [-0.5 * s, -0.6 * s]), 1.1 * s, lighten(base, 0.5));
    disc(arm[1], 0.7 * s, GOLD);
    const dx = arm[1][0] - arm[0][0], dy = arm[1][1] - arm[0][1], l = Math.hypot(dx, dy) || 1;
    line(arm[1], add(arm[1], [(dy / l) * 3.4 * s, (-dx / l) * 3.4 * s]), Math.max(2, 1.6 * s), lighten(base, 0.2));
    // vambrace with a flared cuff and a heavy gauntlet
    plateLimb(arm[1], arm[2], 2.2 * s, 1.8 * s, base, 2);
    const cx = arm[1][0] + (arm[2][0] - arm[1][0]) * 0.74, cy = arm[1][1] + (arm[2][1] - arm[1][1]) * 0.74;
    plateLimb([cx, cy], arm[2], 2.9 * s, 2.5 * s, darken(base, 0.08), 0);
    line(add([cx, cy], [0, 0]), add(arm[2], [0, 0]), Math.max(1, 0.9 * s), GOLD);
    disc(arm[2], 2.4 * s, darken(base, 0.25));
    disc(add(arm[2], [-0.5 * s, -0.6 * s]), 1.3 * s, lighten(base, 0.35));
    line(add(arm[2], [-1.2 * s, 0.4 * s]), add(arm[2], [1.2 * s, 0.4 * s]), Math.max(1, 0.6 * s), darken(base, 0.5));
  };
  const plateLeg = (leg: readonly [[number, number], [number, number], [number, number]], back: boolean) => {
    const base = back ? darken(bronze, 0.3) : bronze;
    plateLimb(leg[0], leg[1], 3.0 * s, 2.5 * s, base, 3);
    // spiked knee cop
    disc(leg[1], 2.9 * s, lighten(base, 0.38));
    disc(leg[1], 2.4 * s, darken(base, 0.08));
    disc(add(leg[1], [-0.6 * s, -0.7 * s]), 1.2 * s, lighten(base, 0.5));
    disc(leg[1], 0.8 * s, GOLD);
    line(leg[1], add(leg[1], [2.6 * s, -0.6 * s]), Math.max(2, 1.6 * s), lighten(base, 0.2));
    plateLimb(leg[1], leg[2], 2.5 * s, 2.0 * s, base, 3);
    // armoured boot with a pointed toe
    const f = leg[2];
    poly([add(f, [-2 * s, -2 * s]), add(f, [2 * s, -2 * s]), add(f, [4.6 * s, 0.6 * s]), add(f, [4.4 * s, 1.6 * s]), add(f, [-2.2 * s, 1.6 * s])], darken(base, back ? 0.25 : 0.1));
    line(add(f, [-2 * s, -0.4 * s]), add(f, [4 * s, -0.2 * s]), Math.max(1, 0.8 * s), lighten(base, 0.25));
    disc(add(f, [3.8 * s, 0.4 * s]), 0.7 * s, GOLD);
  };
  if (carrasco) plateArm(armB, true);
  else {
    line(armB[0], armB[1], limbT, shade(armCol));
    line(armB[1], armB[2], limbT, shade(armCol));
    disc(armB[2], 1.2 * s, shade(look.plate ? look.metal : look.skin));
  }
  if (carrasco) {
    // Heavy cross-tipped chains trail from the off hand and sway with the body.
    const h0 = armB[2];
    const sway = (p.cape - 0.5) * 5;
    let prev: [number, number] = h0;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const q: [number, number] = [h0[0] + (-2 + sway * t + Math.sin(t * 4 + p.cape * 3) * 0.8) * s, h0[1] + t * 15 * s];
      line(prev, q, Math.max(1, 0.9 * s), i % 2 ? BRASS : darken(BRASS, 0.4));
      if (i % 2 === 0) disc(q, Math.max(0.7, 0.7 * s), darken(BRASS, 0.2));
      prev = q;
    }
    line(prev, add(prev, [0, 3.2 * s]), Math.max(1, 0.9 * s), GOLD);
    line(add(prev, [-1.3 * s, 1.2 * s]), add(prev, [1.3 * s, 1.2 * s]), Math.max(1, 0.9 * s), GOLD);
  }
  if (carrasco) plateLeg(legB, true);
  else {
    line(legB[0], legB[1], limbT + 1, shade(legCol));
    line(legB[1], legB[2], limbT, shade(legCol));
    drawFoot(legB[2], shade(look.boots));
  }

  const bw = look.bulk * s;
  const perp: [number, number] = [Math.cos(p.lean), Math.sin(p.lean)];
  const torso: [number, number][] = [
    add(hip, [-perp[0] * bw * 0.9, -perp[1] * bw * 0.9]),
    add(hip, [perp[0] * bw * 0.9, perp[1] * bw * 0.9]),
    add(shoulder, [perp[0] * bw, perp[1] * bw]),
    add(shoulder, [-perp[0] * bw * 1.1, -perp[1] * bw * 1.1]),
  ];
  poly(torso, look.tunic);
  // A narrow lit edge and a deep side shadow give the tunic a tailored, layered silhouette.
  line(add(shoulder, [-perp[0] * bw * 0.78, -perp[1] * bw * 0.78]), add(hip, [-perp[0] * bw * 0.72, -perp[1] * bw * 0.72]), Math.max(1, s), lighten(look.tunic, 0.2));
  line(add(shoulder, [perp[0] * bw * 0.88, perp[1] * bw * 0.88]), add(hip, [perp[0] * bw * 0.82, perp[1] * bw * 0.82]), Math.max(1, s), darken(look.tunic, 0.38));
  const mid = add(hip, [Math.sin(p.lean) * L.torso * 0.55, -Math.cos(p.lean) * L.torso * 0.55]);
  if (look.plate || look.tabard) {
    poly([
      add(mid, [-perp[0] * bw * 0.85, -perp[1] * bw * 0.85]),
      add(mid, [perp[0] * bw * 0.85, perp[1] * bw * 0.85]),
      add(shoulder, [perp[0] * bw * 0.9, perp[1] * bw * 0.9]),
      add(shoulder, [-perp[0] * bw, -perp[1] * bw]),
    ], look.metal);
    // Forged breastplate: central ridge, overlapping lower lame and restrained rivets.
    line(add(shoulder, [0, 1.2 * s]), add(mid, [0, 1.5 * s]), Math.max(1, s), lighten(look.metal, 0.32));
    line(add(mid, [-bw * 0.72, 2 * s]), add(mid, [bw * 0.72, 2 * s]), Math.max(1, s), darken(look.metal, 0.32));
    for (const side of [-1, 1]) {
      disc(add(shoulder, [side * bw * 0.72, 2.2 * s]), Math.max(0.7, 0.8 * s), BRASS);
      disc(add(mid, [side * bw * 0.66, 3.1 * s]), Math.max(0.6, 0.65 * s), STEEL_LIGHT);
    }
  } else {
    poly([
      add(mid, [-perp[0] * bw * 0.7, -perp[1] * bw * 0.7]),
      add(mid, [perp[0] * bw * 0.8, perp[1] * bw * 0.8]),
      add(shoulder, [perp[0] * bw * 0.8, perp[1] * bw * 0.8]),
      add(shoulder, [-perp[0] * bw * 0.6, -perp[1] * bw * 0.6]),
    ], darken(look.tunic, 0.25));
    // Padded gambeson seams and fabric creases.
    line(add(mid, [-bw * 0.55, 1.8 * s]), add(shoulder, [-bw * 0.25, 2.5 * s]), Math.max(1, s), lighten(look.tunic, 0.12));
    line(add(mid, [bw * 0.42, 2.4 * s]), add(hip, [bw * 0.25, 5 * s]), Math.max(1, s), darken(look.tunic, 0.38));
  }
  if (carrasco) {
    // long tabard, mantle and relics are painted after the legs
  } else if (look.tabard) {
    const low = add(hip, [Math.sin(p.legF[0]) * 3 * s, 7 * s]);
    poly([
      add(shoulder, [-perp[0] * bw * 0.6, -perp[1] * bw * 0.6 + s]),
      add(shoulder, [perp[0] * bw * 0.6, perp[1] * bw * 0.6 + s]),
      add(low, [bw * 0.75, 0]),
      add(low, [-bw * 0.75, 0]),
    ], look.tabardColor ?? 0xe8e0cc);
    const emblem = add(mid, [0, -s]);
    line(add(emblem, [0, -3.5 * s]), add(emblem, [0, 4 * s]), Math.max(1, Math.round(1.6 * s)), look.crossColor ?? 0xb3202a);
    line(add(emblem, [-2.5 * s, -s]), add(emblem, [2.5 * s, -s]), Math.max(1, Math.round(1.6 * s)), look.crossColor ?? CRIMSON);
    // Stitched tabard edging, intentionally muted rather than ornamental fantasy trim.
    line(add(shoulder, [-bw * 0.56, 1.5 * s]), add(low, [-bw * 0.68, -0.5 * s]), Math.max(1, s), BRASS);
    line(add(shoulder, [bw * 0.56, 1.5 * s]), add(low, [bw * 0.68, -0.5 * s]), Math.max(1, s), BRASS);
  } else {
    const low = add(hip, [Math.sin(p.legF[0]) * 2 * s, 5 * s]);
    poly([add(hip, [-bw * 0.9, -s]), add(hip, [bw * 0.9, -s]), add(low, [bw, 0]), add(low, [-bw * 1.1, 0])], look.tunic);
  }
  line(add(hip, [-perp[0] * bw, -perp[1] * bw - s]), add(hip, [perp[0] * bw, perp[1] * bw - s]), Math.max(1, Math.round(1.5 * s)), look.accent);
  // Leather belt, buckle and small fastening studs.
  line(add(hip, [-bw * 0.82, -1.8 * s]), add(hip, [bw * 0.82, -1.8 * s]), Math.max(1, 1.7 * s), LEATHER);
  line(add(hip, [-1.4 * s, -2.4 * s]), add(hip, [1.4 * s, -2.4 * s]), Math.max(1, s), BRASS);
  disc(add(hip, [0, -2.4 * s]), Math.max(0.7, 0.8 * s), GOLD);

  // Ornate shoulders and chest insignia make boss rank readable at gameplay scale.
  if (carrasco) {
    // pauldrons, mantle and relics are painted later
  } else if (grandmaster) {
    for (const side of [-1, 1]) {
      const pauldron = add(shoulder, [side * 3.4 * s, 0.5 * s]);
      disc(pauldron, 3.1 * s, darken(look.metal, 0.12));
      disc(add(pauldron, [0, -0.3 * s]), 1.5 * s, lighten(look.metal, 0.28));
      line(add(pauldron, [-2.1 * s, 0.5 * s]), add(pauldron, [1.8 * s, -1.5 * s]), Math.max(1, s), STEEL_LIGHT);
      line(add(pauldron, [side * 1.2 * s, 1.5 * s]), add(pauldron, [side * 3.2 * s, 3.5 * s]), Math.max(1, s), GOLD);
    }
    const seal = add(mid, [0, 1.5 * s]);
    disc(seal, 2.8 * s, 0x9a2228);
    disc(seal, 1.7 * s, GOLD);
    line(add(seal, [0, -1.2 * s]), add(seal, [0, 1.2 * s]), Math.max(1, s), 0x7a1420);
    line(add(seal, [-1.2 * s, 0]), add(seal, [1.2 * s, 0]), Math.max(1, s), 0x7a1420);
  } else {
    disc(add(shoulder, [0.5 * s, s]), 2.3 * s, look.metal);
  }

  if (look.damaged && look.damaged > 0) {
    const count = Math.round(look.damaged * 6);
    for (let i = 0; i < count; i++) {
      const crack = add(mid, [((i * 37) % 7) * s - 3 * s, ((i * 53) % 9) * s - 5 * s]);
      line(crack, add(crack, [1.5 * s, 2 * s]), Math.max(1, s), 0x2a1a14);
      disc(add(crack, [2 * s, 2.5 * s]), 0.7 * s, 0xff6a20);
    }
  }

  if (carrasco) plateLeg(legF, false);
  else {
    line(legF[0], legF[1], limbT + 1, legCol);
    line(legF[1], legF[2], limbT, legCol);
    if (look.plate) {
      disc(legF[1], 1.7 * s, darken(look.metal, 0.12));
      disc(legF[1], 1.1 * s, lighten(look.metal, 0.24));
      line(add(legF[1], [-1.2 * s, 1.5 * s]), add(legF[2], [0, -2 * s]), Math.max(1, s), darken(look.metal, 0.28));
    } else {
      line(add(legF[0], [-1.4 * s, 2 * s]), add(legF[1], [-1.2 * s, -1.5 * s]), Math.max(1, s), lighten(look.pants, 0.12));
    }
    drawFoot(legF[2], look.boots);
  }
  if (carrasco) {
    const cloth = look.tabardColor ?? 0xd9ccba;
    const sway = (p.cape - 0.4) * 2 * s;
    // ---- long bloodied tabard from the belt to the knees, with a shredded hem
    const tl = add(hip, [-bw * 0.95, -2 * s]), tr = add(hip, [bw * 0.95, -2 * s]);
    const bl = add(hip, [-bw * 1.0 + sway, 9.8 * s]), br = add(hip, [bw * 1.0 + sway, 9.8 * s]);
    const hem: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      hem.push([bl[0] + (br[0] - bl[0]) * t, bl[1] + (br[1] - bl[1]) * t + (i % 2 ? 1.9 : 0) * s + ((i * 5) % 3) * 0.5 * s]);
    }
    poly([tl, tr, ...hem.slice().reverse()], cloth);
    poly([tl, add(tl, [bw * 0.5, 0]), add(bl, [bw * 0.5 + sway * 0.3, 8 * s]), bl], darken(cloth, 0.2));
    line(add(hip, [-bw * 0.2, -s]), add(hip, [-bw * 0.25 + sway * 0.5, 9.2 * s]), Math.max(1, 0.8 * s), darken(cloth, 0.3));
    line(add(hip, [bw * 0.38, -s]), add(hip, [bw * 0.42 + sway * 0.6, 9.2 * s]), Math.max(1, 0.8 * s), darken(cloth, 0.18));
    const cx = add(hip, [bw * 0.05 + sway * 0.4, 4 * s]);
    line(add(cx, [0, -3.2 * s]), add(cx, [0, 3.6 * s]), Math.max(2, 1.5 * s), look.crossColor ?? CRIMSON);
    line(add(cx, [-2.2 * s, -s]), add(cx, [2.2 * s, -s]), Math.max(2, 1.5 * s), look.crossColor ?? CRIMSON);
    line(add(cx, [-0.3 * s, -3 * s]), add(cx, [-0.3 * s, 3.2 * s]), Math.max(1, 0.5 * s), lighten(look.crossColor ?? CRIMSON, 0.3));
    line(tl, bl, Math.max(1, 0.9 * s), BRASS);
    line(tr, br, Math.max(1, 0.9 * s), BRASS);
    for (let i = 0; i < 12; i++) disc(add(hip, [(((i * 37) % 13) - 6) * 0.7 * s + sway * 0.5, (1 + ((i * 53) % 17) * 0.55) * s]), Math.max(0.5, (0.3 + (i % 3) * 0.18) * s), i % 3 ? 0x5a0a10 : 0x3a060a);
    // red banner strip with a gold cross hanging from the belt
    const bx = add(hip, [-bw * 0.55 + sway * 0.6, 0]);
    poly([add(bx, [-1.3 * s, -s]), add(bx, [1.3 * s, -s]), add(bx, [1.1 * s, 8.4 * s]), add(bx, [0, 7.2 * s]), add(bx, [-1.1 * s, 8.4 * s])], 0x8a1420);
    line(bx, add(bx, [0, 6 * s]), Math.max(1, 0.8 * s), GOLD);
    line(add(bx, [-s, 2.4 * s]), add(bx, [s, 2.4 * s]), Math.max(1, 0.8 * s), GOLD);

    // ---- tattered mantle flowing from the hood over both shoulders
    const sh = (dx: number, dy: number) => add(shoulder, [dx * s, dy * s]);
    poly([sh(-1.5, -2.4), sh(-6.6, -0.4), sh(-7.2, 3), sh(-6.4, 7), sh(-4.6, 5.4), sh(-3.2, 8.6), sh(-1.4, 6.2), sh(0.6, 8.4), sh(2.3, 6), sh(4.2, 7.2), sh(5.7, 3.2), sh(5.2, -0.2), sh(2, -2.4)], 0x4a0c14);
    poly([sh(-1.2, -1.6), sh(-5.6, 0.2), sh(-6.1, 3), sh(-5.2, 6.2), sh(-3.2, 4.8), sh(-2.2, 7.4), sh(-0.8, 5.4), sh(0.8, 7.2), sh(2, 5.2), sh(3.6, 6.2), sh(4.7, 3), sh(4.2, 0), sh(1.8, -1.6)], 0x8a1626);
    for (const [x0, x1] of [[-3.8, -4.6], [-1.2, -1.4], [1.6, 2.4], [3.6, 4.4]] as [number, number][]) line(sh(x0, -1.2), sh(x1, 5.4), Math.max(1, 0.8 * s), 0x4a0c14);
    line(sh(-1.2, -1.8), sh(4.2, -1.4), Math.max(1, 0.9 * s), lighten(0x8a1626, 0.25));
    for (let i = 0; i < 6; i++) disc(sh(-5 + i * 1.8, 2 + ((i * 3) % 4)), Math.max(0.6, 0.5 * s), 0x3a040a);

    // ---- relics hanging over the mantle
    const shrine = sh(0.3, 4.2);
    poly([add(shrine, [-1.1 * s, -1.5 * s]), add(shrine, [1.1 * s, -1.5 * s]), add(shrine, [1.1 * s, 1.8 * s]), add(shrine, [-1.1 * s, 1.8 * s])], GOLD);
    poly([add(shrine, [-0.65 * s, -s]), add(shrine, [0.65 * s, -s]), add(shrine, [0.65 * s, 1.3 * s]), add(shrine, [-0.65 * s, 1.3 * s])], 0x2a1410);
    disc(add(shrine, [0, -0.2 * s]), Math.max(0.5, 0.5 * s), 0xe0c8b0);
    line(add(shrine, [0, -1.5 * s]), add(shrine, [0, -2.4 * s]), Math.max(1, 0.6 * s), GOLD);
    for (let i = 0; i < 6; i++) disc(sh(-2.2 - i * 0.12, 1.6 + i * 1.4), Math.max(0.6, 0.5 * s), i % 2 ? 0xa0161e : 0x701018);
    const c0 = sh(bw / s * 0.6, 1.4), c1 = add(hip, [-bw * 0.4, -s]);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      disc([c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t + Math.sin(t * PI_) * 1.2 * s], Math.max(0.6, 0.55 * s), i % 2 ? BRASS : 0x7a5a28);
    }
    line(c1, add(c1, [0, 4 * s]), Math.max(1, 0.8 * s), GOLD);
    line(add(c1, [-1.3 * s, 1.4 * s]), add(c1, [1.3 * s, 1.4 * s]), Math.max(1, 0.8 * s), GOLD);
    // far pauldron, peeking behind the hood
    for (let i = 0; i < 2; i++) {
      const c = sh(-4.2 + i * 0.4, 0.4 + i * 1.9), r = (3.3 - i * 0.5) * s;
      disc(c, r, lighten(bronze, 0.3));
      disc(c, r - 0.6 * s, darken(bronze, 0.3 + i * 0.05));
    }
  }

  disc(add(shoulder, [0, -1.5 * s]), carrasco ? 2.4 * s : 1.4 * s, carrasco ? 0x2a0a10 : closedHelmed ? darken(look.headColor, 0.28) : look.skin);
  drawHead(head, 3.6 * s);
  if (look.shield !== undefined) {
    const sp = p.shieldUp ? add(shoulder, [5 * s, 3 * s]) : add(armB[2], [s, 0]);
    const sw = 4 * s, sh = 7 * s;
    poly([add(sp, [-sw, -sh * 0.6]), add(sp, [sw, -sh * 0.6]), add(sp, [sw, sh * 0.2]), add(sp, [0, sh * 0.8]), add(sp, [-sw, sh * 0.2])], darken(look.shield, 0.18));
    poly([add(sp, [-sw * 0.78, -sh * 0.48]), add(sp, [sw * 0.72, -sh * 0.48]), add(sp, [sw * 0.72, sh * 0.12]), add(sp, [0, sh * 0.62]), add(sp, [-sw * 0.78, sh * 0.12])], look.shield);
    line(add(sp, [-sw * 0.8, -sh * 0.48]), add(sp, [-sw * 0.8, sh * 0.12]), Math.max(1, s), lighten(look.shield, 0.28));
    line(add(sp, [0, -sh * 0.5]), add(sp, [0, sh * 0.6]), Math.max(1, 1.4 * s), look.crossColor ?? CRIMSON);
    line(add(sp, [-sw * 0.8, -sh * 0.15]), add(sp, [sw * 0.8, -sh * 0.15]), Math.max(1, 1.4 * s), look.crossColor ?? CRIMSON);
    disc(add(sp, [0, -sh * 0.15]), Math.max(0.7, s), GOLD);
  }
  const hand = armF[2];
  // Regular enemies grow their weapons only a little with the body scale (bosses keep theirs oversized on purpose).
  const weaponScale = carrasco || grandmaster ? s : 1 + (s - 1) * 0.35;
  drawWeapon(hand);
  if (carrasco) {
    plateArm(armF, false);
    // big layered, spiked pauldron over the near shoulder
    const pa = add(shoulder, [1.7 * s, 1.5 * s]);
    for (let i = 0; i < 3; i++) {
      const c = add(pa, [i * 0.5 * s, i * 2.1 * s]), r = (4.1 - i * 0.5) * s;
      disc(c, r, lighten(bronze, 0.42));
      disc(c, r - 0.7 * s, darken(bronze, 0.1 + 0.07 * i));
      disc(add(c, [-0.5 * s, -0.8 * s]), r * 0.5, lighten(bronze, 0.32));
    }
    for (const [dx, dy, len] of [[2.6, -2.6, 3.4], [3.6, -1.0, 2.6]] as [number, number, number][]) {
      const base = add(pa, [dx * s, dy * s]), tip = add(pa, [(dx + 1.3) * s, (dy - len) * s]);
      line(base, tip, Math.max(2, 1.8 * s), lighten(bronze, 0.4));
      disc(tip, 0.6 * s, lighten(bronze, 0.6));
    }
    line(add(pa, [0.6 * s, 1.0 * s]), add(pa, [0.6 * s, 4.6 * s]), Math.max(1, 0.9 * s), GOLD);
    line(add(pa, [-0.7 * s, 2.4 * s]), add(pa, [1.9 * s, 2.4 * s]), Math.max(1, 0.9 * s), GOLD);
  } else {
    line(armF[0], armF[1], limbT, armCol);
    line(armF[1], armF[2], limbT, look.plate ? look.metal : darken(look.tunic, 0.1));
    disc(hand, 1.4 * s, look.plate ? darken(look.metal, 0.2) : look.skin);
  }

  // Motion smear: a pale crescent that trails the blade through the swing. It is painted after shading and outline,
  // only on empty pixels, so it never covers the fighter and never gets a dark contour.
  const swingReach = look.weapon === "scimitar" || look.weapon === "royal" ? 15 : look.weapon === "sword" ? 13
    : look.weapon === "greatsword" ? (grandmaster ? 22 : 18) : look.weapon === "mace" ? 12 : look.weapon === "hammer" ? 25 : 0;
  return () => {
    const trail = p.trail ?? 0;
    if (!swingReach || Math.abs(trail) < 0.05 || p.bell) return;
    const c = T(hand);
    const r1 = (swingReach + 1) * weaponScale * (weaponScale > 2 ? 0.68 : 0.9), r0 = 3 * weaponScale;
    const steps = Math.max(4, Math.ceil(Math.abs(trail) * 10));
    const fx = new PixelCanvas(pc.w, pc.h);
    const body = p.glow ? 0xffe9a0 : 0xe4ebf3;
    const pt = (a: number, r: number): [number, number] => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    for (let i = 0; i < steps; i++) {
      const u0 = i / steps, u1 = (i + 1) / steps;
      const a0 = p.wpn - trail * (1 - u0), a1 = p.wpn - trail * (1 - u1);
      const in0 = r1 - (r1 - r0) * Math.pow(u0, 1.2), in1 = r1 - (r1 - r0) * Math.pow(u1, 1.2);
      fx.poly([pt(a0, r1), pt(a1, r1), pt(a1, in1), pt(a0, in0)], body);
      const e0 = pt(a0, r1), e1 = pt(a1, r1);
      fx.line(e0[0], e0[1], e1[0], e1[1], 1, 0xffffff);
    }
    for (let i = 0; i < fx.data.length; i++) {
      if (Math.floor(i / pc.w) > ground) continue; // never smear below the floor line
      if (fx.data[i] && !pc.data[i]) pc.data[i] = fx.data[i]!;
    }
  };

  function drawFoot(at: [number, number], color: number) {
    line(add(at, [-s, -0.5 * s]), add(at, [2.5 * s, -0.5 * s]), Math.max(2, Math.round(2 * s)), color);
  }

  function drawHead(at: [number, number], r: number) {
    const face = (dx: number, dy = 0) => add(at, [dx * s, dy * s]);
    if (look.head === "turban") {
      disc(at, r, look.skin);
      if (look.beard) poly([face(-0.5, 1), face(1, 1), face(0.6, 4.4), face(-0.5, r / s)], look.hair);
      poly([face(-r / s - 0.8, -0.4), face(r / s + 0.5, -0.8), face(r / s * 0.6, -r / s - 1.6), face(-r / s * 0.8, -r / s - 1.2)], look.headColor);
      line(face(-r / s, -r / s * 0.6), face(r / s, -r / s * 0.9), Math.max(1, s), lighten(look.headColor, 0.25));
      disc(face(r / s * 0.3, -r / s - 0.8), 0.8 * s, look.metal);
      pc.px(...T(face(r / s * 0.55)), OUT);
      return;
    }
    if (look.head === "crown" && grandmaster) {
      // Crowned, closed helm: broad gold circlet, three points, ruby, and a narrow shadowed visor.
      disc(at, r, look.skin);
      poly([face(-r / s - 0.5, 0.5), face(r / s + 0.7, 0.1), face(r / s + 0.4, -r / s - 0.7), face(-r / s, -r / s - 0.5)], look.headColor);
      line(face(-r / s - 0.4, -r / s - 0.5), face(r / s + 0.4, -r / s - 0.7), Math.max(2, 1.4 * s), GOLD);
      for (const point of [-1, 0, 1]) {
        const x = point * 2.1 * s;
        line(add(at, [x, -r - 2 * s]), add(at, [x, -r - 5 * s + Math.abs(point) * s]), Math.max(1, s), GOLD);
        disc(add(at, [x, -r - 2 * s]), 1.1 * s, point === 0 ? 0xc22a3a : 0xf0d070);
      }
      line(face(-r / s + 0.3, 0.2), face(r / s + 0.5, 0.2), Math.max(1, s), OUT);
      line(face(r / s, -r / s * 0.4), face(r / s + 0.4, r / s), Math.max(1, s), darken(look.headColor, 0.35));
      return;
    }
    if (look.head === "greathelm" && carrasco) {
      // The Executioner: a pointed black hood draped over a closed iron helm whose visor is a single cross-shaped opening.
      const R = r / s;
      const hood = 0x1c0c0e, steel = look.headColor;
      poly([face(-R - 2.4, 5.5), face(-R - 2.0, -0.5), face(-R * 0.7, -R - 2.6), face(0.6, -R - 4.6), face(R * 0.9, -R - 1.6), face(R + 1.2, 0.2), face(R + 0.4, 4.6), face(0, 6.5)], hood);
      line(face(-R - 1.2, 3), face(-R * 0.5, -R - 1.8), Math.max(1, s), 0x3a1a1c);
      line(face(0.8, -R - 3.6), face(R * 0.9, -R - 1.2), Math.max(1, s), 0x6a1a22);
      poly([face(-0.8, -R - 0.4), face(R * 0.8, -R - 0.2), face(R + 0.6, 0.4), face(R + 0.4, R * 0.7), face(R * 0.5, R + 1.4), face(-0.8, R + 0.8)], steel);
      line(face(-0.6, -R - 0.2), face(R * 0.8, -R), Math.max(1, s), lighten(steel, 0.3));
      line(face(R * 0.55, -R * 0.9), face(R * 0.55, R * 0.75), Math.max(1, 1.1 * s), OUT);
      line(face(R * 0.05, -R * 0.2), face(R + 0.4, -R * 0.2), Math.max(1, 1.1 * s), OUT);
      line(face(-0.8, R + 0.5), face(R * 0.5, R + 1.1), Math.max(1, 0.8 * s), GOLD);
      for (const [x, y] of [[0.2, -R], [R * 0.9, 0.1], [0.2, R * 0.6]] as [number, number][]) disc(face(x, y), Math.max(0.5, 0.45 * s), GOLD);
      return;
    }
    if (closedHelmed) {
      closedHelm(at, look.head === "greathelm");
      return;
    }
    disc(at, r, look.skin);
    const helm = look.head === "greathelm" || look.head === "crown";
    if (helm) {
      poly([face(-r / s - 0.4, 0.6), face(r / s + 0.4, -0.6), face(r / s * 0.5, -r / s - 0.8), face(-r / s * 0.7, -r / s - 0.6)], darken(look.headColor, 0.12));
      line(face(-r / s - 0.1, -r / s - 0.25), face(r / s * 0.45, -r / s - 0.65), Math.max(1, s), lighten(look.headColor, 0.34));
      line(face(-0.2, -0.4), face(r / s + 0.5, -0.4), Math.max(1, 1.3 * s), OUT);
      line(face(-r / s * 0.7, 0.8), face(r / s * 0.6, 0.8), Math.max(1, s), darken(look.headColor, 0.38));
      for (const side of [-1, 1]) disc(face(side * (r / s * 0.78), 0.1), Math.max(0.6, 0.7 * s), BRASS);
    } else if (look.head === "mitre") {
      poly([face(-r / s, 0.4), face(r / s, 0.2), face(r / s * 0.55, -r / s - 2.2), face(0, -r / s - 3.2), face(-r / s * 0.55, -r / s - 2.2)], darken(look.headColor, 0.08));
      line(face(-r / s, 0.2), face(r / s, 0.1), Math.max(1, 1.3 * s), GOLD);
      line(face(0, -r / s - 2.6), face(0, 0.1), Math.max(1, s), GOLD);
      line(face(-r / s * 0.45, -r / s - 1.5), face(r / s * 0.45, -r / s - 1.5), Math.max(1, s), lighten(look.headColor, 0.25));
    } else {
      poly([face(-r / s - 0.4, 0.6), face(r / s + 0.4, -0.6), face(r / s * 0.5, -r / s - 0.8), face(-r / s * 0.7, -r / s - 0.6)], look.headColor);
      if (look.head === "helm") line(face(r / s * 0.6, -0.5), face(r / s * 0.8, 2), Math.max(1, s), look.headColor);
    }
    pc.px(...T(face(r / s * 0.45)), OUT);
  }

  /** Fully enclosed medieval helm: no skin shows, only a narrow eye slit and breathing holes. */
  function closedHelm(at: [number, number], great: boolean) {
    const k = 0.9; // helm proportion relative to the old bare head
    const f = (dx: number, dy = 0): [number, number] => add(at, [dx * s * k, (dy * k + 0.3) * s]);
    const w1 = Math.max(1, s), w2 = Math.max(1, 1.4 * s);
    const base = look.headColor;
    const hi = lighten(base, 0.36), lo = darken(base, 0.3), deep = darken(base, 0.52);
    const templar = look.weapon === "sword" && !look.shield && !!look.plate;
    const noble = look.weapon === "sword" && look.shield !== undefined && !!look.plate;
    const order = look.weapon === "greatsword";
    const brute = look.weapon === "mace";
    const mark = order ? look.accent : noble ? GOLD : CRIMSON;
    if (great) {
      // Flat-topped great helm (the classic crusader bucket).
      if (order) poly([f(-3.9, -4.9), f(-0.6, -8.6), f(1.2, -8.2), f(3.2, -4.9)], deep);
      poly([f(-4.5, -4.0), f(-3.5, -5.2), f(3.6, -5.2), f(4.7, -4.0), f(5.1, 4.7), f(-4.7, 4.7)], base);
      line(f(-3.3, -4.7), f(3.8, -4.7), w1, hi);
      line(f(-4.4, -3.3), f(4.6, -3.3), w1, lo);
      line(f(-4.3, -2.5), f(-4.5, 4.3), w2, lo);
      line(f(0.4, -1.1), f(4.2, -1.1), Math.max(1, 1.3 * s), OUT);
      line(f(2.4, -3.9), f(2.5, 4.4), Math.max(1, (brute ? 2.0 : 1.5) * s), templar || order || noble ? mark : lo);
      line(f(1.8, -3.9), f(1.9, 4.4), w1, hi);
      for (let i = 0; i < 2; i++) disc(f(3.5, 0.8 + i * 1.6), Math.max(0.5, 0.45 * s), OUT);
      for (let i = 0; i < 2; i++) disc(f(-0.2, 1.2 + i * 1.6), Math.max(0.5, 0.4 * s), deep);
      line(f(-4.7, 4.1), f(5.1, 4.1), w2, deep);
      for (const x of [-3.5, -1.0, 1.5, 4.0]) disc(f(x, 4.1), Math.max(0.5, 0.5 * s), BRASS);
      if (brute) line(f(0.2, -5.2), f(0.2, -6.8), w2, deep);
      if (noble) {
        const sway = 2.5 + p.cape * 3;
        for (let n = 0; n < 3; n++) {
          line(f(-0.6 + n * 0.9, -5.0), f(-4.2 - sway - n * 0.5, -6.6 + n * 1.3 + p.cape * 1.2), Math.max(1, (1.5 - n * 0.3) * s), n === 1 ? lighten(look.accent, 0.3) : look.accent);
        }
      }
    } else {
      // Armet with a pointed, perforated visor and a mail aventail.
      poly([f(-4.2, -3.0), f(-2.7, -4.7), f(1.6, -5.1), f(3.9, -3.6), f(4.5, -0.8), f(5.8, 1.7), f(4.6, 3.5), f(2.8, 4.5), f(-4.3, 4.6)], base);
      line(f(-2.8, -4.3), f(1.6, -4.7), w1, hi);
      line(f(-4.2, -1.8), f(-4.4, 4.2), w2, lo);
      line(f(1.0, -1.0), f(4.3, -1.0), Math.max(1, 1.2 * s), OUT);
      for (let i = 0; i < 2; i++) disc(f(3.9, 0.9 + i * 1.6), Math.max(0.5, 0.45 * s), OUT);
      poly([f(-4.5, 3.2), f(4.2, 3.2), f(4.9, 5.7), f(-4.8, 5.7)], darken(base, 0.18));
      for (let i = 0; i < 5; i++) disc(f(-3.6 + i * 1.9, 4.3 + (i % 2) * 0.9), Math.max(0.4, 0.4 * s), lighten(base, 0.25));
      disc(f(0.2, -5.0), Math.max(0.6, 0.7 * s), BRASS);
    }
  }

  function drawWeapon(at: [number, number], s = weaponScale) {
    if (p.bell) {
      line(add(at, [0, -2 * s]), add(at, [0, 2 * s]), 2 * s, 0x6a4826);
      poly([add(at, [-2 * s, s]), add(at, [2 * s, s]), add(at, [4 * s, 7 * s]), add(at, [-4 * s, 7 * s])], 0xc89a3a);
      line(add(at, [-4 * s, 7 * s]), add(at, [4 * s, 7 * s]), 2 * s, 0xffdf86);
      return;
    }
    const direction: [number, number] = [Math.cos(p.wpn), Math.sin(p.wpn)];
    const normal: [number, number] = [-direction[1], direction[0]];
    const point = (distance: number, offset = 0): [number, number] => [
      at[0] + direction[0] * distance * s + normal[0] * offset * s,
      at[1] + direction[1] * distance * s + normal[1] * offset * s,
    ];
    const blade = p.glow ? 0xfff2b0 : 0xd6dbe0;
    if (p.glow) {
      // Emissive aura (Dead Cells-style): a warm halo drawn behind the weapon so it reads as light, not just paint.
      const reach = look.weapon === "greatsword" ? 24 : look.weapon === "hammer" ? 20 : look.weapon === "staff" ? 17 : 15;
      const w = Math.max(3, Math.round(3.2 * s));
      const from = look.weapon === "staff" ? 12 : 1; // staff: glow gathers around the orb, not the whole shaft
      line(point(from), point(reach), w + 2, 0xc8741c);
      line(point(from), point(reach), w, 0xffb040);
    }
    switch (look.weapon) {
      case "hammer": {
        // The Executioner's greatsword: a long bloodied blade with an ornate gold cross-guard (the type keeps its old name).
        const len = 25;
        line(point(-5), point(2), Math.max(2, 1.7 * s), LEATHER);
        for (const k of [-3.5, -1.8, -0.2]) line(point(k, -0.9), point(k, 0.9), Math.max(1, 0.7 * s), 0x2a1a12);
        disc(point(-5.5), 1.4 * s, GOLD);
        line(point(2.4, -5.8), point(2.4, 5.8), Math.max(2, 1.6 * s), GOLD);
        for (const side of [-1, 1]) {
          disc(point(2.4, side * 6), 1.1 * s, GOLD);
          line(point(2.4, side * 5.8), point(4.6, side * 6.4), Math.max(1, 0.8 * s), GOLD);
          line(point(2.4, side * 5.8), point(0.6, side * 6.4), Math.max(1, 0.8 * s), GOLD);
        }
        disc(point(2.4), 1.2 * s, 0x8a1420);
        poly([point(3.2, -2.3), point(len - 5, -2.1), point(len + 2.5, 0), point(len - 5, 2.1), point(3.2, 2.3)], 0x5e4a4c);
        poly([point(3.6, -1.4), point(len - 6, -1.3), point(len + 0.5, 0), point(len - 6, 1.3), point(3.6, 1.4)], 0x9a8484);
        line(point(4, 0), point(len - 2, 0), Math.max(1, 0.7 * s), 0x6a5048);
        line(point(4, -1.6), point(len - 3, -1.5), Math.max(1, 0.6 * s), 0xd8c4bc);
        for (const [d0, d1, off] of [[4.5, 9.5, 1.0], [11, 14.5, -1.0], [17.5, 21, 0.9]] as [number, number, number][]) line(point(d0, off), point(d1, off * 0.8), Math.max(1, 0.9 * s), 0x7a1018);
        for (const [d0, off] of [[6.5, 0.2], [13, 0.3], [20, -0.2], [23, 0.4]] as [number, number][]) disc(point(d0, off), Math.max(0.6, 0.6 * s), 0x4e060c);
        line(point(6, -1), point(6, 1), Math.max(1, 0.5 * s), 0x4a3028);
        if (p.glow) disc(point(len), 1.3 * s, 0xffd890);
        break;
      }
      case "greatsword":
      case "royal":
      case "sword": {
        const length = look.weapon === "greatsword" ? (grandmaster ? 22 : 18) : look.weapon === "royal" ? 15 : 13;
        const guard = look.weapon === "greatsword" ? (grandmaster ? 4 : 3.4) : 2.5;
        line(point(-3), point(1.5), Math.max(1, 1.6 * s), 0x3a2418);
        line(point(1.5, -guard), point(1.5, guard), Math.max(1, 1.8 * s), look.weapon === "royal" || grandmaster ? GOLD : 0x8a8f96);
        if (grandmaster) {
          poly([point(2, -guard * 0.45), point(length, -guard * 0.8), point(length + 2, 0), point(length, guard * 0.8), point(2, guard * 0.45)], darken(blade, 0.18));
        } else {
          // Properly tapered blade: broad at the guard, narrowing to a point.
          const bw0 = look.weapon === "greatsword" ? 1.5 : 1.15;
          poly([point(2, -bw0), point(length - 4, -bw0 * 0.8), point(length + 2.5, 0), point(length - 4, bw0 * 0.8), point(2, bw0)], darken(blade, 0.18));
        }
        line(point(3, -guard * 0.12), point(length - 1, -0.15), Math.max(1, 1.4 * s), 0xffffff);
        line(point(3, guard * 0.3), point(length - 1, 0.35), Math.max(1, s), lighten(blade, 0.08));
        if (look.weapon === "royal" || grandmaster) disc(point(-2), 1.1 * s, 0xc22a3a);
        if (grandmaster) {
          for (const side of [-1, 1]) line(point(1.5, side * guard), point(-1, side * (guard + 1.5)), Math.max(1, s), 0xf1d477);
        }
        break;
      }
      case "scimitar": {
        line(point(-2), point(1.5), Math.max(1, 1.5 * s), 0x4a2a1a);
        line(point(1.5, -2), point(1.5, 2), Math.max(1, 1.4 * s), BRASS);
        disc(point(-1.5), 1.1 * s, GOLD);
        let previous = point(2);
        for (let i = 1; i <= 8; i++) {
          const t = i / 8;
          const next = point(2 + t * 13, -Math.pow(t, 2) * 3);
          line(previous, next, Math.max(1, (i < 6 ? 2 : 1.4) * s), blade);
          previous = next;
        }
        break;
      }
      case "mace":
        line(point(-2), point(10), Math.max(1, 1.5 * s), LEATHER);
        line(point(0, -0.5), point(8, -0.5), Math.max(1, s), 0x9a7445);
        disc(point(11), 2.8 * s, STEEL_DARK);
        disc(point(10.4, -0.7), 1.5 * s, STEEL_LIGHT);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          disc(point(11 + Math.cos(a) * 3, Math.sin(a) * 3), 0.9 * s, 0x5a5f66);
        }
        break;
      case "staff": {
        line(point(-3), point(16), Math.max(1, 1.5 * s), LEATHER);
        line(point(-1, -0.6), point(12, -0.6), Math.max(1, s), 0x9c7748);
        const orb = point(16);
        disc(orb, 2.4 * s, p.glow ? 0xfff2b0 : GOLD);
        disc(orb, 1.2 * s, p.glow ? 0xffffff : 0xf6d878);
        line(point(16, -3.4), point(16, 3.4), Math.max(1, s), GOLD);
        line(point(12.6), point(19.4), Math.max(1, s), GOLD);
        break;
      }
      case "bow": {
        const top = point(0, -8), bottom = point(0, 8);
        let previous = top;
        for (let i = 1; i <= 8; i++) {
          const t = i / 8 - 0.5;
          const next = point(3 * Math.cos(t * Math.PI), t * 16);
          line(previous, next, Math.max(1, 1.5 * s), 0x6a4024);
          previous = next;
        }
        const pull = point(-(p.bow ?? 0) * 6);
        line(top, pull, Math.max(1, s), IVORY);
        line(bottom, pull, Math.max(1, s), IVORY);
        line(point(0, -7), point(0, 7), Math.max(1, s), 0xb28a55);
        break;
      }
    }
  }
}

/** Tinted dark outline: each outline pixel inherits a hint of the colour it borders (keeps contrast, adds cohesion). */
const TINTED_OUTLINE = true;

function mixc(a: number, b: number, t: number) {
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return (r << 16) | (g << 8) | bl;
}

/**
 * Cel-shading pass with one fixed light (upper-left): edges facing the light get a highlight, edges facing away
 * get a shadow, the middle keeps its base colour -> a clean 3-tone read even on 3px limbs.
 */
function lightPass(pc: PixelCanvas) {
  const W = pc.w, H = pc.h;
  const src = pc.data.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (!v) continue;
      const c = v & 0xffffff;
      if (c === OUT || c === 0xffffff) continue; // keep eyes/slits and hot highlights untouched
      const shadowSide = !at(x + 1, y) || !at(x, y + 1);
      const lightSide = !at(x - 1, y) || !at(x, y - 1);
      if (shadowSide) pc.data[y * W + x] = darken(c, 0.2) | 0x1000000;
      else if (lightSide) pc.data[y * W + x] = lighten(c, 0.17) | 0x1000000;
    }
}

function outlinePass(pc: PixelCanvas) {
  if (!TINTED_OUTLINE) { pc.outline(OUT); return; }
  const W = pc.w, H = pc.h;
  const src = pc.data.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y)) continue;
      const n = at(x, y + 1) || at(x + 1, y) || at(x - 1, y) || at(x, y - 1);
      if (n) pc.px(x, y, mixc(n & 0xffffff, OUT, 0.78));
    }
}

/** Render one framed pose with an outline and pixel shading. */
export function renderFrame(look: Look, p: Pose, size: number, s: number): PixelCanvas {
  const pc = new PixelCanvas(size, size);
  const fx = drawHuman(pc, look, p, s, Math.floor(size / 2), size - Math.ceil(3 * s));
  lightPass(pc);
  outlinePass(pc);
  fx();
  return pc;
}
