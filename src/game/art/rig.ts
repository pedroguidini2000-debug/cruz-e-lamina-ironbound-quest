import { PixelCanvas, darken, lighten } from "./PixelCanvas";

/** Skeletal pose for the procedural pixel-art human rig. Angles are radians. */
export interface Pose {
  lean: number; // torso tilt (+ forward)
  legF: [number, number]; // thigh, shin angle from vertical-down (+ forward)
  legB: [number, number];
  armF: [number, number]; // upper, forearm angle from vertical-down (+ forward / up)
  armB: [number, number];
  wpn: number; // absolute weapon angle (0 = forward, -PI/2 = up)
  air: number; // lift from ground in px (unscaled)
  rot: number; // whole-body rotation around the feet (death etc.)
  dx: number; // horizontal body shift
  head: number; // head tilt
  cape: number; // cape flutter 0..1
  shieldUp?: boolean | undefined;
  bow?: number; // bow draw 0..1
  glow?: boolean; // weapon glow
  bell?: boolean; // bishop exchanges staff for the ceremonial bell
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
  shield?: number; // shield color
  tabard?: boolean; // white tabard with red cross
  tabardColor?: number;
  crossColor?: number;
  bulk: number; // torso half-width
  beard?: boolean;
  plate?: boolean; // full plate legs/arms
  damaged?: number; // 0..1 armor damage (boss phase 2)
}

const OUT = 0x120c10;

export function drawHuman(pc: PixelCanvas, look: Look, p: Pose, s: number, cx: number, ground: number) {
  const L = { thigh: 8 * s, shin: 8 * s, torso: 12 * s, up: 6.5 * s, fore: 6 * s };
  const v = (a: number, len: number): [number, number] => [Math.sin(a) * len, Math.cos(a) * len];

  // leg extents to plant feet on the ground
  const legY = (l: [number, number]) => Math.cos(l[0]) * L.thigh + Math.cos(l[1]) * L.shin;
  const hipH = Math.max(legY(p.legF), legY(p.legB));
  const hip: [number, number] = [cx + p.dx * s, ground - hipH - p.air * s];

  const pivot: [number, number] = [cx, ground];
  const cr = Math.cos(p.rot), sr = Math.sin(p.rot);
  const T = (q: [number, number]): [number, number] => {
    const x = q[0] - pivot[0], y = q[1] - pivot[1];
    return [pivot[0] + x * cr - y * sr, pivot[1] + x * sr + y * cr];
  };

  const add = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];
  const shoulder = add(hip, [Math.sin(p.lean) * L.torso, -Math.cos(p.lean) * L.torso]);
  const neck = add(shoulder, [Math.sin(p.lean) * 1.5 * s, -Math.cos(p.lean) * 1.5 * s]);
  const headC = add(shoulder, [Math.sin(p.lean + p.head) * 5 * s, -Math.cos(p.lean + p.head) * 5 * s]);

  const limb = (start: [number, number], a: [number, number], l1: number, l2: number, kind: "leg" | "arm") => {
    const k = add(start, kind === "leg" ? v(a[0], l1) : armV(a[0], l1));
    const e = add(k, kind === "leg" ? v(a[1], l2) : armV(a[1], l2));
    return [start, k, e] as const;
  };
  // arms: angle from down, positive rotates toward forward then up
  function armV(a: number, len: number): [number, number] {
    return [Math.sin(a) * len, Math.cos(a) * len];
  }

  const line = (a: [number, number], b: [number, number], t: number, c: number) => {
    const A = T(a), B = T(b);
    pc.line(A[0], A[1], B[0], B[1], t, c);
  };
  const polyT = (pts: [number, number][], c: number) => pc.poly(pts.map(T), c);
  const discT = (q: [number, number], r: number, c: number) => {
    const Q = T(q);
    pc.disc(Q[0], Q[1], r, c);
  };

  const legB = limb(hip, p.legB, L.thigh, L.shin, "leg");
  const legF = limb(hip, p.legF, L.thigh, L.shin, "leg");
  const shB = add(shoulder, [-1.5 * s, 0.5 * s]);
  const shF = add(shoulder, [1 * s, 0.5 * s]);
  const armB = limb(shB, p.armB, L.up, L.fore, "arm");
  const armF = limb(shF, p.armF, L.up, L.fore, "arm");

  const limbT = Math.max(2, Math.round(3 * s));
  const legCol = look.plate ? look.metal : look.pants;
  const armCol = look.plate ? look.metal : look.tunic;

  // ---- cape (behind everything)
  if (look.cape !== undefined) {
    const fl = p.cape;
    const c1 = add(shoulder, [-2 * s, 0]);
    const tail: [number, number] = add(hip, [(-7 - fl * 8) * s, (8 - fl * 5) * s]);
    const tail2: [number, number] = add(hip, [(-2 - fl * 5) * s, 11 * s]);
    polyT([add(c1, [2 * s, -1 * s]), add(c1, [-2 * s, 0]), tail, tail2], darken(look.cape, 0.15));
  }

  // ---- back limbs (darker)
  const dk = (c: number) => darken(c, 0.35);
  line(armB[0], armB[1], limbT, dk(armCol));
  line(armB[1], armB[2], limbT, dk(armCol));
  discT(armB[2], 1.2 * s, dk(look.plate ? look.metal : look.skin));
  line(legB[0], legB[1], limbT + 1, dk(legCol));
  line(legB[1], legB[2], limbT, dk(legCol));
  drawFoot(legB[2], dk(look.boots));

  // ---- torso
  const bw = look.bulk * s;
  const perp: [number, number] = [Math.cos(p.lean), Math.sin(p.lean)];
  const tq: [number, number][] = [
    add(hip, [-perp[0] * bw * 0.9, -perp[1] * bw * 0.9]),
    add(hip, [perp[0] * bw * 0.9, perp[1] * bw * 0.9]),
    add(shoulder, [perp[0] * bw, perp[1] * bw]),
    add(shoulder, [-perp[0] * bw * 1.1, -perp[1] * bw * 1.1]),
  ];
  polyT(tq, look.tunic);
  // armour plates / chest
  const mid = add(hip, [Math.sin(p.lean) * L.torso * 0.55, -Math.cos(p.lean) * L.torso * 0.55]);
  if (look.plate || look.tabard) {
    polyT(
      [
        add(mid, [-perp[0] * bw * 0.85, -perp[1] * bw * 0.85]),
        add(mid, [perp[0] * bw * 0.85, perp[1] * bw * 0.85]),
        add(shoulder, [perp[0] * bw * 0.9, perp[1] * bw * 0.9]),
        add(shoulder, [-perp[0] * bw, -perp[1] * bw]),
      ],
      look.metal,
    );
  } else {
    // leather vest with metal studs
    polyT(
      [
        add(mid, [-perp[0] * bw * 0.7, -perp[1] * bw * 0.7]),
        add(mid, [perp[0] * bw * 0.8, perp[1] * bw * 0.8]),
        add(shoulder, [perp[0] * bw * 0.8, perp[1] * bw * 0.8]),
        add(shoulder, [-perp[0] * bw * 0.6, -perp[1] * bw * 0.6]),
      ],
      darken(look.tunic, 0.25),
    );
  }
  // tabard with cross
  if (look.tabard) {
    const tc = look.tabardColor ?? 0xe8e0cc;
    const low = add(hip, [Math.sin(p.legF[0]) * 3 * s, 7 * s]);
    polyT(
      [
        add(shoulder, [-perp[0] * bw * 0.6, -perp[1] * bw * 0.6 + 1 * s]),
        add(shoulder, [perp[0] * bw * 0.6, perp[1] * bw * 0.6 + 1 * s]),
        add(low, [bw * 0.75, 0]),
        add(low, [-bw * 0.75, 0]),
      ],
      tc,
    );
    const cc = look.crossColor ?? 0xb3202a;
    const cm = add(mid, [0, -1 * s]);
    line(add(cm, [0, -3.5 * s]), add(cm, [0, 4 * s]), Math.max(1, Math.round(1.6 * s)), cc);
    line(add(cm, [-2.5 * s, -1 * s]), add(cm, [2.5 * s, -1 * s]), Math.max(1, Math.round(1.6 * s)), cc);
  } else {
    // skirt of tunic
    const low = add(hip, [Math.sin(p.legF[0]) * 2 * s, 5 * s]);
    polyT([add(hip, [-bw * 0.9, -1 * s]), add(hip, [bw * 0.9, -1 * s]), add(low, [bw, 0]), add(low, [-bw * 1.1, 0])], look.tunic);
  }
  // belt / sash
  line(add(hip, [-perp[0] * bw, -perp[1] * bw - 1 * s]), add(hip, [perp[0] * bw, perp[1] * bw - 1 * s]), Math.max(1, Math.round(1.5 * s)), look.accent);
  // pauldron
  discT(add(shoulder, [0.5 * s, 1 * s]), 2.3 * s, look.metal);

  // armor damage cracks
  if (look.damaged && look.damaged > 0) {
    const n = Math.round(look.damaged * 6);
    for (let i = 0; i < n; i++) {
      const a = add(mid, [((i * 37) % 7) * s - 3 * s, ((i * 53) % 9) * s - 5 * s]);
      line(a, add(a, [1.5 * s, 2 * s]), 1, 0x2a1a14);
      discT(add(a, [2 * s, 2.5 * s]), 0.6 * s, 0xff6a20);
    }
  }

  // ---- front leg
  line(legF[0], legF[1], limbT + 1, legCol);
  line(legF[1], legF[2], limbT, legCol);
  if (look.plate) discT(legF[1], 1.3 * s, lighten(look.metal, 0.2));
  drawFoot(legF[2], look.boots);

  // ---- head
  const hr = 3.6 * s;
  discT(neck, 1.4 * s, look.skin);
  drawHead(headC, hr);

  // ---- shield (on back arm, drawn in front of torso)
  if (look.shield !== undefined) {
    const sp = p.shieldUp ? add(shoulder, [5 * s, 3 * s]) : add(armB[2], [1 * s, 0]);
    const sw = 4 * s, sh = 7 * s;
    polyT(
      [
        add(sp, [-sw, -sh * 0.6]),
        add(sp, [sw, -sh * 0.6]),
        add(sp, [sw, sh * 0.2]),
        add(sp, [0, sh * 0.8]),
        add(sp, [-sw, sh * 0.2]),
      ],
      look.shield,
    );
    line(add(sp, [0, -sh * 0.5]), add(sp, [0, sh * 0.6]), Math.max(1, Math.round(1.4 * s)), 0xb3202a);
    line(add(sp, [-sw * 0.8, -sh * 0.15]), add(sp, [sw * 0.8, -sh * 0.15]), Math.max(1, Math.round(1.4 * s)), 0xb3202a);
  }

  // ---- front arm + weapon
  const hand = armF[2];
  drawWeapon(hand);
  line(armF[0], armF[1], limbT, armCol);
  line(armF[1], armF[2], limbT, look.plate ? look.metal : darken(look.tunic, 0.1));
  discT(hand, 1.4 * s, look.plate ? darken(look.metal, 0.2) : look.skin);

  // ---------- helpers
  function drawFoot(f: [number, number], c: number) {
    line(add(f, [-1 * s, -0.5 * s]), add(f, [2.5 * s, -0.5 * s]), Math.max(2, Math.round(2 * s)), c);
  }

  function drawHead(h: [number, number], r: number) {
    const fwd = (k: number): [number, number] => [h[0] + k * s, h[1]];
    switch (look.head) {
      case "angel": {
        // Shoulder-length ringlets, shaded individually, framing an uncovered face.
        for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
          const curl = add(h, [side * (r * 0.85 + Math.sin(i + p.air) * 0.4 * s), (-1 + i * 1.7) * s]);
          discT(curl, 2 * s, darken(look.hair, 0.35));
          discT(add(curl, [-0.3 * s, -0.5 * s]), 1.35 * s, look.hair);
          discT(add(curl, [-0.5 * s, -0.8 * s]), 0.55 * s, lighten(look.hair, 0.4));
        }
        discT(h, r * 0.85, look.skin);
        discT(add(h, [-0.8 * s, -0.5 * s]), r * 0.6, lighten(look.skin, 0.12));
        for (let i = -2; i <= 2; i++) {
          discT(add(h, [i * 1.25 * s, -r + Math.abs(i) * 0.3 * s]), 1.5 * s, look.hair);
          discT(add(h, [i * 1.25 * s - 0.3 * s, -r - 0.4 * s + Math.abs(i) * 0.3 * s]), 0.65 * s, lighten(look.hair, 0.35));
        }
        line(add(h, [0.3 * s, -0.2 * s]), add(h, [1.5 * s, -0.2 * s]), 1, 0x536d78);
        discT(add(h, [r * 0.65, 0.8 * s]), 0.7 * s, lighten(look.skin, 0.2));
        line(add(h, [0.5 * s, 2 * s]), add(h, [1.5 * s, 2 * s]), 1, 0xb47872);
        break;
      }
      case "turban": {
        discT(h, r, look.skin);
        // hair/beard
        if (look.beard) {
          polyT([add(h, [-0.5 * s, 1 * s]), add(h, [r, 1 * s]), add(h, [r * 0.6, r + 0.8 * s]), add(h, [-0.5 * s, r])], look.hair);
        }
        // turban wraps
        polyT([add(h, [-r - 0.8 * s, -0.4 * s]), add(h, [r + 0.5 * s, -0.8 * s]), add(h, [r * 0.6, -r - 1.6 * s]), add(h, [-r * 0.8, -r - 1.2 * s])], look.headColor);
        line(add(h, [-r, -r * 0.6]), add(h, [r, -r * 0.9]), 1, lighten(look.headColor, 0.25));
        // tail cloth
        line(add(h, [-r, -0.5 * s]), add(h, [-r - (2 + p.cape * 4) * s, 2.5 * s]), Math.max(1, Math.round(1.6 * s)), look.headColor);
        // helmet spike / gem
        discT(add(h, [r * 0.3, -r - 0.8 * s]), 0.7 * s, look.metal);
        // eye
        const e = T(fwd(r * 0.55));
        pc.px(e[0], e[1] - 0.3 * s, OUT);
        break;
      }
      case "helm":
      case "coif": {
        discT(h, r, look.skin);
        polyT([add(h, [-r - 0.4 * s, 0.6 * s]), add(h, [r + 0.4 * s, -0.6 * s]), add(h, [r * 0.5, -r - 0.8 * s]), add(h, [-r * 0.7, -r - 0.6 * s])], look.headColor);
        if (look.head === "helm") line(add(h, [r * 0.6, -0.5 * s]), add(h, [r * 0.8, 2 * s]), Math.max(1, Math.round(1.2 * s)), look.headColor); // nasal
        else polyT([add(h, [-r, 0]), add(h, [-r * 0.2, 0]), add(h, [-r * 0.1, r + 1 * s]), add(h, [-r - 0.5 * s, r + 0.5 * s])], look.headColor);
        const e = T(fwd(r * 0.4));
        pc.px(e[0], e[1], OUT);
        break;
      }
      case "greathelm":
      case "crown": {
        const hw = r * 1.05;
        polyT([add(h, [-hw, -r - 0.5 * s]), add(h, [hw, -r - 0.5 * s]), add(h, [hw + 0.3 * s, r + 0.6 * s]), add(h, [-hw, r + 0.6 * s])], look.headColor);
        // visor slit
        line(add(h, [-0.2 * s, -0.4 * s]), add(h, [hw, -0.4 * s]), Math.max(1, Math.round(0.9 * s)), OUT);
        line(add(h, [hw * 0.5, -0.2 * s]), add(h, [hw * 0.5, r * 0.8]), 1, darken(look.headColor, 0.3));
        if (look.head === "crown") {
          const cy = -r - 0.8 * s;
          line(add(h, [-hw, cy]), add(h, [hw, cy]), Math.max(1, Math.round(1.2 * s)), 0xe2b444);
          for (let i = -1; i <= 1; i++) line(add(h, [i * hw * 0.8, cy]), add(h, [i * hw * 0.8, cy - 2 * s]), Math.max(1, Math.round(1 * s)), 0xe2b444);
          discT(add(h, [0, cy - 0.5 * s]), 0.7 * s, 0xc22a3a);
        } else {
          // crest
          line(add(h, [-hw * 0.4, -r - 0.5 * s]), add(h, [hw * 0.3, -r - 0.5 * s]), Math.max(1, Math.round(1.2 * s)), darken(look.headColor, 0.2));
        }
        break;
      }
      case "mitre": {
        // bishop's mitre: tall pointed ceremonial hat with gold trim and cross
        discT(h, r, look.skin);
        const mw = r * 0.95;
        polyT(
          [add(h, [-mw, 0.4 * s]), add(h, [mw, 0.2 * s]), add(h, [mw * 0.55, -r - 2.2 * s]), add(h, [0, -r - 3.2 * s]), add(h, [-mw * 0.55, -r - 2.2 * s])],
          look.headColor,
        );
        line(add(h, [-mw, 0.2 * s]), add(h, [mw, 0.1 * s]), Math.max(1, Math.round(1.2 * s)), 0xe2b444);
        line(add(h, [0, -r - 2.6 * s]), add(h, [0, 0.1 * s]), 1, 0xe2b444);
        line(add(h, [-1.2 * s, -r - 1.2 * s]), add(h, [1.2 * s, -r - 1.2 * s]), 1, 0xe2b444);
        // white beard
        polyT([add(h, [-0.4 * s, 1 * s]), add(h, [r, 0.8 * s]), add(h, [r * 0.5, r + 1.4 * s]), add(h, [-0.4 * s, r])], 0xd8d4c8);
        const e = T(fwd(r * 0.55));
        pc.px(e[0], e[1] - 0.3 * s, OUT);
        break;
      }
      case "hood": {
        discT(h, r, look.skin);
        polyT([add(h, [-r - 0.8 * s, r]), add(h, [-r - 0.6 * s, -r * 0.6]), add(h, [0, -r - 1 * s]), add(h, [r + 0.4 * s, -r * 0.4]), add(h, [r * 0.3, 0]), add(h, [0, r + 1 * s])], look.headColor);
        const e = T(fwd(r * 0.55));
        pc.px(e[0], e[1], OUT);
        break;
      }
    }
  }

  function drawWeapon(hd: [number, number]) {
    if (p.bell) {
      line(add(hd, [0, -2 * s]), add(hd, [0, 2 * s]), 2, 0x6a4826);
      polyT([add(hd, [-2 * s, 1 * s]), add(hd, [2 * s, 1 * s]), add(hd, [4 * s, 7 * s]), add(hd, [-4 * s, 7 * s])], 0xc89a3a);
      line(add(hd, [-4 * s, 7 * s]), add(hd, [4 * s, 7 * s]), 2, 0xffdf86);
      line(add(hd, [-1 * s, 2 * s]), add(hd, [-2 * s, 6 * s]), 1, 0xffdf86);
      discT(add(hd, [Math.sin(p.wpn) * 2 * s, 8 * s]), s, 0x705139);
      return;
    }
    const a = p.wpn;
    const dir: [number, number] = [Math.cos(a), Math.sin(a)];
    const nrm: [number, number] = [-dir[1], dir[0]];
    const at = (d: number, n = 0): [number, number] => [hd[0] + dir[0] * d * s + nrm[0] * n * s, hd[1] + dir[1] * d * s + nrm[1] * n * s];
    const steel = 0xd6dbe0;
    const glow = p.glow ? 0xfff2b0 : steel;
    switch (look.weapon) {
      case "scimitar": {
        line(at(-2), at(1.5), Math.max(1, Math.round(1.5 * s)), 0x4a2a1a);
        line(at(1.5, -2), at(1.5, 2), Math.max(1, Math.round(1.4 * s)), 0xc8a040);
        const pts: [number, number][] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          pts.push(at(2 + t * 13, -Math.pow(t, 2) * 3));
        }
        for (let i = 0; i < pts.length - 1; i++) line(pts[i]!, pts[i + 1]!, Math.max(1, Math.round((i < 6 ? 2 : 1.4) * s)), glow);
        for (let i = 1; i < pts.length - 2; i++) {
          const Q = T(pts[i]!);
          pc.px(Q[0], Q[1] - 1, 0xffffff);
        }
        break;
      }
      case "sword":
      case "royal": {
        line(at(-2.5), at(1.5), Math.max(1, Math.round(1.5 * s)), 0x3a2418);
        line(at(1.5, -2.5), at(1.5, 2.5), Math.max(1, Math.round(1.4 * s)), look.weapon === "royal" ? 0xe2b444 : 0x8a8f96);
        line(at(2), at(look.weapon === "royal" ? 15 : 13), Math.max(1, Math.round(1.8 * s)), glow);
        line(at(2.5), at(look.weapon === "royal" ? 14 : 12), 1, 0xffffff);
        if (look.weapon === "royal") discT(at(-2.5), 0.8 * s, 0xc22a3a);
        break;
      }
      case "greatsword": {
        line(at(-4), at(1.5), Math.max(1, Math.round(1.6 * s)), 0x3a2418);
        line(at(1.5, -3.5), at(1.5, 3.5), Math.max(1, Math.round(1.6 * s)), 0x9aa0a8);
        line(at(2), at(22), Math.max(2, Math.round(2.4 * s)), glow);
        line(at(2.5), at(21), 1, 0xffffff);
        break;
      }
      case "mace": {
        line(at(-2), at(10), Math.max(1, Math.round(1.5 * s)), 0x4a2a1a);
        discT(at(11), 2.4 * s, 0x8a8f96);
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          discT(at(11 + Math.cos(ang) * 2.6, Math.sin(ang) * 2.6), 0.7 * s, 0x5a5f66);
        }
        break;
      }
      case "hammer": {
        line(at(-6), at(18), Math.max(2, Math.round(1.4 * s)), 0x3a2418);
        line(at(-1), at(1), Math.max(2, Math.round(1.6 * s)), 0x8a6a40);
        const hc = at(18);
        const hw = 5, hh = 3.4;
        polyT([at(15.5, -hw), at(20.5, -hw), at(20.5, hw), at(15.5, hw)], 0x6f747c);
        polyT([at(16.2, -hw + 0.6), at(19.8, -hw + 0.6), at(19.8, -hw + 1.8), at(16.2, -hw + 1.8)], lighten(0x6f747c, 0.35));
        line(at(18, -hw), at(18, hw), 1, 0x3c3f45);
        discT(hc, 0.9 * s, 0xb3202a);
        void hh;
        break;
      }
      case "staff": {
        // long ceremonial staff topped with a golden reliquary orb
        line(at(-3), at(16), Math.max(1, Math.round(1.3 * s)), 0x4a3018);
        line(at(-3), at(16), 1, 0x6a4826);
        const tp = at(16);
        discT(tp, 2.2 * s, p.glow ? 0xfff2b0 : 0xe2b444);
        discT(tp, 1.2 * s, p.glow ? 0xffffff : 0xf6d878);
        line(at(16, -3.4 * s), at(16, 3.4 * s), 1, 0xe2b444);
        line(at(16 - 3.4, 0), at(16 + 3.4, 0), 1, 0xe2b444);
        if (p.glow) {
          discT(tp, 3.2 * s, 0xfff2b0);
          discT(tp, 2.2 * s, 0xffffff);
        }
        break;
      }
      case "bow": {
        const draw = p.bow ?? 0;
        const top = at(0, -8), bot = at(0, 8);
        const arcPts: [number, number][] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8 - 0.5;
          arcPts.push(at(3 * Math.cos(t * Math.PI), t * 16));
        }
        for (let i = 0; i < 8; i++) line(arcPts[i]!, arcPts[i + 1]!, Math.max(1, Math.round(1.5 * s)), 0x6a4024);
        const pull = at(-draw * 6);
        line(top, pull, 1, 0xd8d0c0);
        line(bot, pull, 1, 0xd8d0c0);
        if (draw > 0.2) line(pull, at(8), 1, 0xb08a5a);
        break;
      }
    }
  }
}

/** Render one framed pose with outline + shading. */
export function renderFrame(look: Look, p: Pose, size: number, s: number): PixelCanvas {
  const pc = new PixelCanvas(size, size);
  drawHuman(pc, look, p, s, Math.floor(size / 2), size - Math.ceil(3 * s));
  pc.shade(OUT);
  pc.outline(OUT);
  return pc;
}
