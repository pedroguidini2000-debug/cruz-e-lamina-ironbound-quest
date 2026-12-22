import { renderFrame, pose, type Look, type Pose } from "./rig";

/** Animation = list of poses + playback rate. Each pose becomes one hand-authored pixel frame. */
export interface AnimDef {
  frames: Pose[];
  fps: number;
  repeat?: number; // -1 loop
}
export interface CharacterDef {
  key: string;
  look: Look;
  scale: number;
  size: number;
  anims: Record<string, AnimDef>;
}

/*
 * ANIMATION NOTES
 * The engine lands hits on fixed frame indices (PLAYER_ATK in engine.ts, enemy `atk`/`atk2`, boss slam/sweep/thrust/counter,
 * archer/bishop shots, bell). Those animations therefore keep their exact frame count and fps and are improved through
 * pose quality only: anticipation, impact, overshoot, squash & stretch and weapon smear (`trail`).
 * Everything not tied to a hit frame (idle, walk, run, jump, land, dash, hurt, death...) is sampled with many more frames
 * at the same cycle duration, so feet-glue / timers stay valid but motion is far smoother.
 */

const PI = Math.PI;
const TAU = PI * 2;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const mix2 = (a: [number, number], b: [number, number], t: number): [number, number] => [mixN(a[0], b[0], t), mixN(a[1], b[1], t)];

type Ease = (t: number) => number;
const EASE = {
  lin: (t: number) => t,
  inOut: (t: number) => t * t * (3 - 2 * t),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  back: (t: number) => { const u = t - 1; return 1 + u * u * (2.70158 * u + 1.70158); },
};

/** Linear blend between two poses (flags snap at the midpoint). */
function blend(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = {
    lean: mixN(a.lean, b.lean, t),
    legF: mix2(a.legF, b.legF, t),
    legB: mix2(a.legB, b.legB, t),
    armF: mix2(a.armF, b.armF, t),
    armB: mix2(a.armB, b.armB, t),
    wpn: mixN(a.wpn, b.wpn, t),
    air: mixN(a.air, b.air, t),
    rot: mixN(a.rot, b.rot, t),
    dx: mixN(a.dx, b.dx, t),
    head: mixN(a.head, b.head, t),
    cape: mixN(a.cape, b.cape, t),
    sx: mixN(a.sx ?? 1, b.sx ?? 1, t),
    sy: mixN(a.sy ?? 1, b.sy ?? 1, t),
  };
  const near = t < 0.5 ? a : b;
  if (near.shieldUp !== undefined) out.shieldUp = near.shieldUp;
  if (near.glow !== undefined) out.glow = near.glow;
  if (near.bell !== undefined) out.bell = near.bell;
  if (a.bow !== undefined || b.bow !== undefined) out.bow = mixN(a.bow ?? 0, b.bow ?? 0, t);
  if (a.trail !== undefined || b.trail !== undefined) out.trail = mixN(a.trail ?? 0, b.trail ?? 0, t);
  return out;
}

interface Key { at: number; p: Partial<Pose>; e?: Ease }

/** Sample `n` poses along keyframes (`at` is 0..1). Looping animations wrap back to the first key. */
function sample(keys: Key[], n: number, loop = false): Pose[] {
  const ks = keys.map((k) => ({ at: k.at, p: pose(k.p), e: k.e ?? EASE.inOut }));
  if (loop) ks.push({ at: 1, p: ks[0]!.p, e: ks[0]!.e });
  return range(n).map((i) => {
    const u = loop ? i / n : n === 1 ? 0 : i / (n - 1);
    let j = 0;
    while (j < ks.length - 2 && u > ks[j + 1]!.at) j++;
    const a = ks[j]!, b = ks[j + 1]!;
    const span = Math.max(1e-6, b.at - a.at);
    return blend(a.p, b.p, a.e(Math.min(1, Math.max(0, (u - a.at) / span))));
  });
}

// ---------------------------------------------------------------- shared locomotion
/** Breathing idle: chest rise, overlapping arm/weapon lag, weight shift and a hint of squash & stretch. */
function idleAnim(o: { wpn: number; armF: [number, number]; armB?: [number, number]; lean?: number; shield?: boolean; breath?: number }): AnimDef {
  const n = 12, br = o.breath ?? 1;
  const armB = o.armB ?? [0.35, 0.9];
  return {
    fps: 12,
    repeat: -1,
    frames: range(n).map((i) => {
      const ph = (i / n) * TAU;
      const b = Math.sin(ph), lag = Math.sin(ph - 0.9);
      return pose({
        lean: (o.lean ?? 0.12) + b * 0.018 * br,
        head: -b * 0.02 * br + lag * 0.015,
        legF: [0.35 + b * 0.03, -0.1],
        legB: [-0.3 - b * 0.03, -0.45 - b * 0.04],
        armF: [o.armF[0] + lag * 0.06 * br, o.armF[1] + lag * 0.08 * br],
        armB: [armB[0] + lag * 0.07 * br, armB[1] + lag * 0.09 * br],
        wpn: o.wpn + lag * 0.07 * br,
        cape: 0.2 + (b * 0.5 + 0.5) * 0.12,
        sy: 1 + b * 0.012 * br,
        sx: 1 - b * 0.006 * br,
        shieldUp: o.shield,
      });
    }),
  };
}

interface Gait {
  n: number; fps: number; amp: number; lean: number;
  armF: [number, number]; wpn: number;
  knee?: number; armFSwing?: number; armB?: [number, number]; armBSwing?: number; wpnSwing?: number;
  hop?: number; stomp?: number; shield?: boolean; cape?: number; extra?: Partial<Pose>;
}

/**
 * Walk / run cycle. Contact, down, passing and up poses emerge from: thigh swing, knee flexion during the swing phase,
 * counter-swinging arms, head counter-bob, cape follow-through, `hop` (flight phase for runs) and `stomp` (weight on foot plant).
 */
function gait(o: Gait): AnimDef {
  const bb = o.armB ?? [0.2, 0.9];
  return {
    fps: o.fps,
    repeat: -1,
    frames: range(o.n).map((i) => {
      const ph = (i / o.n) * TAU;
      const leg = (p: number): [number, number] => {
        const thigh = o.amp * Math.sin(p);
        const lift = Math.pow(Math.max(0, Math.cos(p)), 1.3);
        const bend = 0.1 + (o.knee ?? 1) * lift * (0.45 + o.amp * 0.9) + 0.1 * Math.max(0, -Math.sin(p)) * o.amp;
        return [thigh, thigh - bend];
      };
      const plant = Math.pow(Math.max(0, -Math.cos(2 * ph)), 2);
      return pose({
        lean: o.lean + 0.015 * Math.cos(2 * ph),
        head: 0.04 - 0.03 * Math.cos(2 * ph),
        legF: leg(ph),
        legB: leg(ph + PI),
        armF: [o.armF[0] + (o.armFSwing ?? 0.15) * Math.sin(ph + PI), o.armF[1] + (o.armFSwing ?? 0.15) * 0.7 * Math.sin(ph + PI + 0.6)],
        armB: [bb[0] + (o.armBSwing ?? 0.6) * Math.sin(ph), bb[1] + (o.armBSwing ?? 0.6) * 0.5 * Math.sin(ph + 0.5)],
        wpn: o.wpn + (o.wpnSwing ?? 0.15) * Math.sin(ph + PI + 0.4),
        air: o.hop ? o.hop * Math.max(0, -Math.cos(2 * ph)) : 0,
        cape: (o.cape ?? 0.5) + 0.3 * Math.abs(Math.sin(ph)) + 0.1 * Math.sin(2 * ph + 1),
        sy: 1 - (o.stomp ?? 0) * 0.05 * plant,
        sx: 1 + (o.stomp ?? 0) * 0.03 * plant,
        shieldUp: o.shield,
        ...o.extra,
      });
    }),
  };
}

/** Hit reaction: head snaps back, body stretches away from the blow, then rocks back to guard. */
const hurtAnim = (wpn: number): AnimDef => ({
  fps: 20,
  frames: sample([
    { at: 0, p: { lean: -0.2, head: -0.15, legF: [0.4, 0.0], legB: [-0.4, -0.6], armF: [1.0, 1.5], armB: [-0.3, 0.2], wpn: wpn - 0.4, sx: 0.96, sy: 1.03 } },
    { at: 0.25, e: EASE.out, p: { lean: -0.6, head: -0.45, legF: [0.5, 0.1], legB: [-0.6, -0.9], armF: [1.6, 2.2], armB: [-0.9, -0.4], wpn: wpn - 1.1, cape: 0.9, sx: 0.9, sy: 1.1 } },
    { at: 0.6, p: { lean: -0.4, head: -0.3, legF: [0.4, 0.0], legB: [-0.5, -0.8], armF: [1.2, 1.8], armB: [-0.6, -0.1], wpn: wpn - 0.7, cape: 0.6, sx: 0.98, sy: 1.02 } },
    { at: 1, p: { lean: -0.25, head: -0.2, legF: [0.35, -0.1], legB: [-0.4, -0.7], armF: [0.9, 1.4], armB: [-0.4, 0.2], wpn: wpn - 0.5, cape: 0.5 } },
  ], 5),
});

/** Death: stagger, knees buckle, fall back, slam into the ground with squash, rebound and settle. */
const deathAnim = (wpn: number): AnimDef => ({
  fps: 16,
  frames: sample([
    { at: 0, e: EASE.out, p: { lean: -0.4, head: -0.4, legF: [0.4, 0.1], legB: [-0.4, -0.6], armF: [1.6, 2.2], armB: [-0.9, -0.5], wpn: wpn - 1.2, sx: 0.92, sy: 1.1 } },
    { at: 0.18, p: { lean: -0.55, head: -0.5, legF: [0.5, -0.2], legB: [-0.4, -0.9], armF: [1.9, 2.5], armB: [-1.1, -0.7], wpn: wpn - 1.5, rot: -0.15, air: 1.5, cape: 1 } },
    { at: 0.38, p: { lean: -0.1, head: -0.2, legF: [1.0, -0.6], legB: [-0.2, -1.5], armF: [1.0, 1.4], armB: [0.2, 0.6], wpn: 1.2, rot: -0.5, sy: 0.95, cape: 0.6 } },
    { at: 0.62, e: EASE.in, p: { lean: 0.1, head: 0.2, legF: [0.7, 0.2], legB: [0.3, 0.0], armF: [2.0, 2.3], armB: [1.4, 1.7], wpn: 2.4, rot: -1.1 } },
    { at: 0.78, e: EASE.out, p: { lean: 0.0, head: 0.1, legF: [0.4, 0.3], legB: [0.2, 0.0], armF: [2.4, 2.5], armB: [2.0, 2.1], wpn: 2.9, rot: -1.55, sx: 1.1, sy: 0.86 } },
    { at: 0.88, p: { lean: 0.0, head: 0.1, legF: [0.4, 0.3], legB: [0.2, 0.0], armF: [2.3, 2.45], armB: [1.9, 2.05], wpn: 2.85, rot: -1.42, air: 1.2, sy: 1.04 } },
    { at: 1, p: { lean: 0.0, head: 0.1, legF: [0.3, 0.3], legB: [0.1, 0.0], armF: [2.4, 2.5], armB: [2.0, 2.1], wpn: 2.9, rot: -1.56, sx: 1.03, sy: 0.96 } },
  ], 12),
});

const stance = { legF: [0.45, -0.05] as [number, number], legB: [-0.4, -0.55] as [number, number] };
/** Hand-authored combat frames: always a fixed count so engine hit-frame indices stay valid. */
function attack(keys: Partial<Pose>[]): Pose[] {
  return keys.map((k) => pose({ ...stance, ...k }));
}

// ---------------------------------------------------------------- MALIK
export const MALIK_LOOK: Look = {
  skin: 0xb07a52,
  hair: 0x1e1410,
  tunic: 0x27406b,
  pants: 0x3a2c22,
  boots: 0x2a1a12,
  metal: 0x9aa4ae,
  accent: 0xb8902e,
  cape: 0x6e1e22,
  head: "turban",
  headColor: 0x1f3158,
  weapon: "scimitar",
  bulk: 3.6,
  beard: true,
};

export const MALIK: CharacterDef = {
  key: "malik",
  look: MALIK_LOOK,
  scale: 1,
  size: 96,
  anims: {
    idle: idleAnim({ wpn: 0.45, armF: [0.55, 1.25] }),
    // cycle length matches the old 8 frames @ 10fps (0.8s) so the engine's speed-based timeScale still glues the feet
    walk: gait({ n: 16, fps: 20, amp: 0.45, lean: 0.12, wpn: 0.6, armF: [0.5, 1.1], armFSwing: 0.1, armBSwing: 0.5, cape: 0.4 }),
    run: gait({ n: 16, fps: 28, amp: 0.85, lean: 0.32, wpn: 2.5, armF: [0.3, 1.0], armFSwing: 0.6, armBSwing: 0.8, hop: 1.6, knee: 1.2, cape: 0.75, wpnSwing: 0.2 }),
    climb: {
      fps: 20,
      repeat: -1,
      frames: range(12).map((i) => {
        const ph = (i / 12) * TAU;
        const reach = Math.sin(ph);
        return pose({
          lean: 0, head: -0.08 + Math.cos(ph) * 0.02, cape: 0.08,
          legF: [0.45 + reach * 0.45, -0.55 - Math.max(0, reach) * 0.65],
          legB: [-0.35 - reach * 0.4, -0.5 - Math.max(0, -reach) * 0.65],
          armF: [2.45 + reach * 0.3, 2.85 + reach * 0.2],
          armB: [2.75 - reach * 0.3, 2.45 - reach * 0.2],
          wpn: -0.9,
        });
      }),
    },
    jump: {
      fps: 12,
      repeat: -1,
      frames: sample([
        { at: 0, p: { lean: 0.2, legF: [1.1, 0.0], legB: [-0.2, -1.3], armF: [1.6, 2.2], armB: [-0.8, -0.2], wpn: -0.8, cape: 0.9, sx: 0.92, sy: 1.1 } },
        { at: 0.5, p: { lean: 0.15, legF: [1.3, -0.2], legB: [0.2, -1.4], armF: [1.8, 2.3], armB: [-0.6, 0.1], wpn: -0.9, cape: 1, sx: 0.95, sy: 1.06 } },
      ], 4, true),
    },
    fall: {
      fps: 10,
      repeat: -1,
      frames: sample([
        { at: 0, p: { lean: 0.05, legF: [0.4, 0.1], legB: [-0.3, -0.6], armF: [2.0, 2.6], armB: [2.4, 2.8], wpn: -1.2, cape: 0.1, sx: 0.96, sy: 1.05 } },
        { at: 0.5, p: { lean: 0.06, legF: [0.5, 0.2], legB: [-0.4, -0.7], armF: [2.2, 2.8], armB: [2.6, 3.0], wpn: -1.35, cape: 0.0, sx: 0.97, sy: 1.04 } },
      ], 4, true),
    },
    // 4 frames @ 32fps = the same 0.125s as the old 2 @ 16: the "land" state still ends on time
    land: {
      fps: 32,
      frames: sample([
        { at: 0, e: EASE.out, p: { lean: 0.5, legF: [1.05, -0.65], legB: [-0.75, -1.7], armF: [0.9, 1.3], armB: [0.8, 1.2], wpn: 1.0, cape: 0.0, sx: 1.14, sy: 0.84 } },
        { at: 0.45, p: { lean: 0.3, legF: [0.75, -0.35], legB: [-0.55, -1.1], armF: [0.7, 1.2], armB: [0.5, 1.0], wpn: 0.75, sx: 1.06, sy: 0.94 } },
        { at: 1, p: { lean: 0.15, legF: [0.4, -0.1], legB: [-0.35, -0.5], armF: [0.55, 1.2], armB: [0.35, 0.9], wpn: 0.5, sx: 1.0, sy: 1.0 } },
      ], 4),
    },
    // ---- combat: 5 frames @ 22fps, strike on frame 2 (engine PLAYER_ATK) ----
    atk1: {
      fps: 22,
      frames: attack([
        { lean: -0.14, head: -0.1, armF: [2.75, 3.05], armB: [-0.6, -0.1], wpn: -2.45, legF: [0.3, -0.1], legB: [-0.5, -0.7], dx: -2, sx: 0.96, sy: 1.05, cape: 0.3 },
        { lean: 0.2, head: 0.05, armF: [1.95, 2.05], armB: [-0.4, 0], wpn: -0.9, trail: 1.3, legF: [0.75, -0.1], dx: 1, sx: 1.04, sy: 0.98, cape: 0.7 },
        { lean: 0.42, head: 0.1, armF: [1.05, 1.25], armB: [-0.5, -0.1], wpn: 0.9, trail: 1.9, legF: [0.9, 0.0], legB: [-0.65, -0.75], dx: 4, sx: 1.1, sy: 0.95, cape: 0.9 },
        { lean: 0.36, armF: [0.85, 1.15], wpn: 1.15, trail: 0.6, legF: [0.85, 0.0], legB: [-0.6, -0.7], dx: 4, sx: 1.05, sy: 0.98, cape: 0.8 },
        { lean: 0.2, armF: [0.6, 1.2], wpn: 0.55, dx: 2, cape: 0.5 },
      ]),
    },
    atk2: {
      fps: 22,
      frames: attack([
        { lean: 0.35, head: 0.1, armF: [0.2, 0.4], armB: [0.9, 1.2], wpn: 1.7, legF: [0.8, -0.3], dx: -1, sx: 0.96, sy: 1.04, cape: 0.3 },
        { lean: 0.25, armF: [1.4, 1.7], wpn: -0.1, trail: -1.4, legF: [0.8, -0.1], dx: 2, sx: 1.05, cape: 0.7 },
        { lean: 0.0, head: -0.1, armF: [2.55, 2.85], wpn: -2.0, trail: -1.9, legF: [0.65, 0.0], dx: 3, sy: 1.05, cape: 0.9 },
        { lean: -0.05, armF: [2.5, 2.8], wpn: -2.2, trail: -0.5, dx: 3, sy: 1.04, cape: 0.8 },
        { lean: 0.1, armF: [1.2, 1.6], wpn: -0.6, dx: 1, cape: 0.5 },
      ]),
    },
    atk3: {
      fps: 22,
      frames: attack([
        { lean: -0.2, armF: [-0.4, 0.15], armB: [0.9, 1.4], wpn: 3.05, legF: [0.3, -0.2], legB: [-0.4, -0.9], dx: -3, sx: 0.95, sy: 1.04, cape: 0.3 },
        { lean: 0.35, armF: [1.3, 1.45], wpn: 0.35, legF: [0.8, 0.1], legB: [-0.7, -0.6], dx: 2, sx: 1.06, cape: 0.7 },
        { lean: 0.55, head: 0.12, armF: [1.58, 1.6], wpn: 0.0, legF: [1.05, 0.3], legB: [-0.95, -0.6], dx: 6, sx: 1.14, sy: 0.94, cape: 0.9 },
        { lean: 0.5, armF: [1.5, 1.55], wpn: 0.05, legF: [1.05, 0.3], legB: [-0.95, -0.6], dx: 6, sx: 1.1, cape: 0.8 },
        { lean: 0.25, armF: [0.8, 1.2], wpn: 0.5, dx: 3, cape: 0.5 },
      ]),
    },
    // 6 frames @ 18fps, strike on frames 3 and 4: a leaping overhead chop
    atk4: {
      fps: 18,
      frames: attack([
        { lean: 0.0, armF: [3.0, 3.1], wpn: -2.7, armB: [2.7, 2.9], legF: [0.9, -0.5], legB: [-0.5, -1.4], sx: 1.06, sy: 0.9, cape: 0.2 },
        { lean: 0.0, armF: [3.0, 3.1], wpn: -2.3, armB: [2.6, 2.9], air: 7, legF: [1.0, -0.3], legB: [0.0, -1.2], sx: 0.94, sy: 1.1, cape: 1 },
        { lean: 0.35, armF: [2.0, 2.1], wpn: -0.8, trail: 1.6, armB: [2.0, 2.2], air: 4, legF: [0.9, -0.2], legB: [-0.3, -1.0], glow: true, cape: 0.9 },
        { lean: 0.7, armF: [1.1, 1.3], wpn: 1.4, trail: 2.0, legF: [1.15, -0.6], legB: [-0.85, -1.7], dx: 5, glow: true, sx: 1.12, sy: 0.9, cape: 1 },
        { lean: 0.65, armF: [1.0, 1.25], wpn: 1.45, trail: 0.6, legF: [1.1, -0.6], legB: [-0.8, -1.7], dx: 5, sx: 1.08, sy: 0.93, cape: 0.8 },
        { lean: 0.3, armF: [0.7, 1.2], wpn: 0.8, dx: 2, cape: 0.5 },
      ]),
    },
    // 7 frames @ 14fps, strike on frames 4 and 5: charged glowing cleave
    heavy: {
      fps: 14,
      frames: attack([
        { lean: -0.1, armF: [-0.4, 0.1], wpn: 2.8, legF: [0.6, -0.4], legB: [-0.6, -1.1], dx: -1, cape: 0.3 },
        { lean: -0.2, armF: [-0.7, -0.1], wpn: 3.05, legF: [0.7, -0.5], legB: [-0.7, -1.3], glow: true, dx: -2, sx: 0.94, sy: 1.06, cape: 0.2 },
        { lean: -0.22, armF: [-0.7, -0.1], wpn: 3.1, legF: [0.7, -0.5], legB: [-0.7, -1.3], glow: true, dx: -2.5, sx: 0.93, sy: 1.07, cape: 0.2 },
        { lean: 0.3, armF: [1.8, 2.0], wpn: -0.5, trail: 1.2, legF: [0.9, 0.0], legB: [-0.8, -0.8], glow: true, dx: 1, sx: 1.05, cape: 0.8 },
        { lean: 0.65, armF: [1.0, 1.2], wpn: 1.2, trail: 2.1, legF: [1.1, 0.2], legB: [-1.0, -0.8], dx: 5, glow: true, sx: 1.14, sy: 0.9, cape: 1 },
        { lean: 0.58, armF: [0.9, 1.15], wpn: 1.3, trail: 0.8, legF: [1.1, 0.2], legB: [-1.0, -0.8], dx: 5, sx: 1.08, sy: 0.94, cape: 0.8 },
        { lean: 0.3, armF: [0.7, 1.2], wpn: 0.8, dx: 2, cape: 0.5 },
      ]),
    },
    // 4 frames @ 22fps, strike on frames 1 and 2
    air: {
      fps: 22,
      frames: [
        pose({ lean: -0.1, legF: [1.1, -0.1], legB: [-0.1, -1.2], armF: [2.8, 3.0], armB: [1.2, 1.8], wpn: -2.2, cape: 1, sx: 0.96, sy: 1.04 }),
        pose({ lean: 0.25, legF: [1.2, -0.1], legB: [0.0, -1.3], armF: [1.9, 2.0], wpn: -0.5, trail: 1.5, cape: 1, sy: 1.04 }),
        pose({ lean: 0.45, legF: [1.2, 0.0], legB: [0.1, -1.2], armF: [1.0, 1.1], wpn: 1.2, trail: 2.0, cape: 0.8, sx: 1.08, sy: 0.96 }),
        pose({ lean: 0.3, legF: [1.1, 0.0], legB: [0.0, -1.2], armF: [0.6, 0.9], wpn: 1.9, trail: 0.5, cape: 0.6 }),
      ],
    },
    dash: {
      fps: 40,
      frames: sample([
        { at: 0, e: EASE.out, p: { lean: 0.55, legF: [1.0, 0.1], legB: [-0.9, -1.0], armF: [-0.1, 0.4], armB: [-0.7, -0.3], wpn: 2.7, cape: 0.6, head: 0.2, sx: 0.92, sy: 1.06 } },
        { at: 0.3, p: { lean: 0.75, legF: [1.3, 0.1], legB: [-1.25, -1.1], armF: [-0.4, 0.2], armB: [-1.0, -0.5], wpn: 2.9, cape: 1, head: 0.25, sx: 1.18, sy: 0.88 } },
        { at: 0.7, p: { lean: 0.75, legF: [1.3, 0.1], legB: [-1.25, -1.1], armF: [-0.4, 0.2], armB: [-1.0, -0.5], wpn: 2.9, cape: 1, head: 0.25, sx: 1.16, sy: 0.9 } },
        { at: 1, p: { lean: 0.4, legF: [0.9, -0.2], legB: [-0.8, -1.1], armF: [0.2, 0.7], wpn: 2.4, cape: 0.7, sx: 1.04, sy: 0.97 } },
      ], 8),
    },
    block: {
      fps: 8,
      repeat: -1,
      frames: sample([
        { at: 0, p: { lean: -0.05, legF: [0.55, -0.2], legB: [-0.55, -0.9], armF: [1.4, 2.7], armB: [1.0, 2.2], wpn: -1.45, cape: 0.1 } },
        { at: 0.5, p: { lean: -0.03, legF: [0.55, -0.2], legB: [-0.55, -0.9], armF: [1.42, 2.72], armB: [1.02, 2.22], wpn: -1.42, cape: 0.2, sy: 1.01 } },
      ], 4, true),
    },
    // 5 frames @ 20fps, strike on frames 1 and 2 (parry counter)
    counter: {
      fps: 20,
      frames: attack([
        { lean: -0.12, armF: [1.4, 2.7], wpn: -1.45, legF: [0.55, -0.2], legB: [-0.55, -0.9], glow: true, sx: 0.95, sy: 1.04 },
        { lean: 0.5, armF: [1.58, 1.6], wpn: 0.0, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 3, glow: true, sx: 1.14, sy: 0.92, cape: 0.9 },
        { lean: 0.3, armF: [2.5, 2.8], wpn: -1.9, trail: -1.6, legF: [0.9, 0.1], legB: [-0.7, -0.7], dx: 5, glow: true, sy: 1.05, cape: 0.9 },
        { lean: 0.25, armF: [2.4, 2.7], wpn: -1.7, trail: -0.4, dx: 4, cape: 0.7 },
        { lean: 0.15, armF: [0.8, 1.2], wpn: 0.6, dx: 2, cape: 0.5 },
      ]),
    },
    hurt: hurtAnim(0.6),
    death: deathAnim(0.6),
    victory: {
      fps: 8,
      frames: sample([
        { at: 0, p: { lean: 0.0, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [2.4, 2.8], wpn: -1.4, cape: 0.5 } },
        { at: 0.5, e: EASE.back, p: { lean: -0.08, head: -0.1, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [3.0, 3.1], wpn: -1.6, cape: 0.8, glow: true, sy: 1.03 } },
        { at: 1, p: { lean: -0.05, head: -0.05, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [3.0, 3.1], wpn: -1.6, cape: 0.65, glow: true } },
      ], 8),
    },
  },
};

// ---------------------------------------------------------------- ENEMIES
function meleeEnemy(key: string, look: Look, scale: number, size: number, speed = 1): CharacterDef {
  const sh = look.shield !== undefined;
  const heavy = look.weapon === "greatsword" || look.weapon === "mace";
  return {
    key,
    look,
    scale,
    size,
    anims: {
      idle: idleAnim({ wpn: heavy ? -0.9 : 0.4, armF: heavy ? [1.0, 2.0] : [0.55, 1.2], shield: sh, breath: heavy ? 1.4 : 1 }),
      // same cycle length as the old 8 frames @ 9*speed
      walk: gait({ n: 16, fps: 18 * speed, amp: 0.5, lean: 0.12, wpn: heavy ? -1.0 : 0.6, armF: heavy ? [1.0, 1.9] : [0.4, 1.0], armFSwing: heavy ? 0.05 : 0.12, stomp: heavy ? 1.2 : 0.4, shield: sh, cape: 0.5 }),
      run: gait({ n: 16, fps: 28, amp: 0.85, lean: 0.35, wpn: 2.6, armF: [0.3, 1.0], armFSwing: 0.6, hop: 1.4, cape: 0.8 }),
      // 5 frames, strike on frames 2 and 3
      atk: {
        fps: heavy ? 9 : 11,
        frames: [
          pose({ ...stance, lean: -0.15, head: -0.1, armF: [2.7, 3.05], wpn: -2.4, shieldUp: sh, dx: -1, sx: 0.96, sy: 1.05 }),
          pose({ ...stance, lean: -0.22, head: -0.12, armF: [2.9, 3.15], wpn: -2.6, shieldUp: sh, glow: heavy, dx: -2, sx: 0.95, sy: 1.06 }),
          pose({ ...stance, lean: 0.45, head: 0.1, armF: [1.0, 1.2], wpn: 0.95, trail: 2.3, legF: [0.95, 0.0], legB: [-0.65, -0.75], dx: 3, sx: 1.1, sy: 0.95 }),
          pose({ ...stance, lean: 0.4, armF: [0.9, 1.15], wpn: 1.0, trail: 0.7, legF: [0.9, 0.0], legB: [-0.6, -0.7], dx: 3, sx: 1.05, sy: 0.98 }),
          pose({ ...stance, lean: 0.15, armF: [0.6, 1.2], wpn: 0.5, shieldUp: sh, dx: 1 }),
        ],
      },
      // 5 frames, strike on frame 3 (a rising cut that finishes in a lunging thrust)
      atk2: {
        fps: 13,
        frames: [
          pose({ ...stance, lean: 0.35, armF: [0.2, 0.5], wpn: 1.7, dx: -1, sx: 0.96, sy: 1.04 }),
          pose({ ...stance, lean: 0.2, armF: [1.3, 1.6], wpn: -0.2, trail: -1.3, dx: 1, sx: 1.04 }),
          pose({ ...stance, lean: 0.05, armF: [2.5, 2.8], wpn: -1.9, trail: -1.6, dx: 2, sy: 1.05 }),
          pose({ ...stance, lean: 0.55, armF: [1.58, 1.6], wpn: 0.02, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 5, sx: 1.12, sy: 0.94 }),
          pose({ ...stance, lean: 0.2, armF: [0.7, 1.2], wpn: 0.5, dx: 2 }),
        ],
      },
      charge: gait({ n: 8, fps: 24, amp: 0.9, lean: 0.6, wpn: 0.0, armF: [1.5, 1.55], armFSwing: 0.05, hop: 2.2, cape: 0.9, extra: { glow: true, head: 0.2 } }),
      block: {
        fps: 12,
        frames: sample([
          { at: 0, e: EASE.out, p: { ...stance, lean: -0.18, armF: [1.4, 2.7], wpn: -1.45, shieldUp: true, dx: -2, sx: 0.94, sy: 1.05 } },
          { at: 0.5, p: { ...stance, lean: -0.08, armF: [1.4, 2.7], wpn: -1.45, shieldUp: true, dx: -1 } },
          { at: 1, p: { ...stance, lean: -0.05, armF: [1.4, 2.7], wpn: -1.45, shieldUp: true } },
        ], 3),
      },
      hurt: hurtAnim(0.4),
      death: deathAnim(0.4),
    },
  };
}

export const SOLDIER = meleeEnemy("soldier", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x6a6052, pants: 0x4a4038, boots: 0x2a2018, metal: 0x8a9098, accent: 0x5a3a20,
  head: "helm", headColor: 0x7a8088, weapon: "sword", shield: 0xd8ceb6, tabard: true, bulk: 3.6,
}, 1, 80);

export const TEMPLAR = meleeEnemy("templar", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x8a8a8a, pants: 0x5a5a5a, boots: 0x2a2018, metal: 0xa0a8b0, accent: 0x7a1a1a,
  cape: 0xe8e0cc, head: "greathelm", headColor: 0xb0b6bc, weapon: "sword", tabard: true, plate: true, bulk: 3.8,
}, 1.05, 84, 1.3);

export const HEAVY = meleeEnemy("heavy", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x5a5a60, pants: 0x4a4a50, boots: 0x222228, metal: 0x7a8088, accent: 0x3a2a1a,
  head: "greathelm", headColor: 0x6a7078, weapon: "mace", shield: 0x8a7a5a, plate: true, bulk: 4.6,
}, 1.25, 112, 0.7);

export const ORDER_KNIGHT = meleeEnemy("order", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x2a2a30, pants: 0x2a2a30, boots: 0x18181c, metal: 0x5a6068, accent: 0xb8902e,
  cape: 0x1a1a22, head: "greathelm", headColor: 0x4a5058, weapon: "greatsword", tabard: true, tabardColor: 0x22222a, crossColor: 0xd8b040,
  plate: true, bulk: 4.2,
}, 1.3, 112, 1.1);

export const ARCHER: CharacterDef = {
  key: "archer",
  look: {
    skin: 0xd8a888, hair: 0x7a5a3a, tunic: 0x5a6a3a, pants: 0x4a3a2a, boots: 0x2a2018, metal: 0x8a9098, accent: 0x5a3a20,
    head: "coif", headColor: 0x7a7a72, weapon: "bow", tabard: true, bulk: 3.3,
  },
  scale: 1,
  size: 80,
  anims: {
    idle: idleAnim({ wpn: -1.0, armF: [0.9, 1.6] }),
    walk: gait({ n: 16, fps: 20, amp: 0.5, lean: 0.1, wpn: -1.0, armF: [0.6, 1.3], armFSwing: 0.08, cape: 0.4 }),
    // 5 frames @ 8fps, the arrow leaves on frame 4: draw, anchor, tremble, release
    shoot: {
      fps: 8,
      frames: [
        pose({ ...stance, lean: 0.02, armF: [1.5, 1.6], armB: [1.0, 1.5], wpn: 0, bow: 0.1 }),
        pose({ ...stance, lean: -0.03, armF: [1.55, 1.58], armB: [1.5, 2.4], wpn: 0, bow: 0.5 }),
        pose({ ...stance, lean: -0.08, armF: [1.57, 1.57], armB: [1.7, 2.9], wpn: 0, bow: 1, sx: 0.98 }),
        pose({ ...stance, lean: -0.09, armF: [1.57, 1.57], armB: [1.72, 2.92], wpn: 0, bow: 1, dx: -0.5, sx: 0.98 }),
        pose({ ...stance, lean: 0.04, armF: [1.55, 1.58], armB: [0.6, 1.0], wpn: 0, bow: 0, dx: 1, sx: 1.03 }),
      ],
    },
    hurt: hurtAnim(-1),
    death: deathAnim(-1),
  },
};

// ---------------------------------------------------------------- BOSS: O CARRASCO DE FERRO
const CARRASCO_LOOK: Look = {
  skin: 0xc89878, hair: 0x2a1a10, tunic: 0x2a1214, pants: 0x1c1012, boots: 0x140a0c, metal: 0x5c3d3a, accent: 0x9a7a3a,
  cape: 0x7a1220, head: "greathelm", headColor: 0x4c4048, weapon: "hammer", plate: true, tabard: true, tabardColor: 0xd9ccba,
  crossColor: 0x9a1220, bulk: 5.4,
};

/** Boss death/roar helper: heaving chest, then the whole body shakes with rage. */
const roarFrames = (st: { legF: [number, number]; legB: [number, number] }, tint: boolean): Pose[] =>
  sample([
    { at: 0, p: { ...st, lean: -0.1, head: -0.1, armF: [1.2, 1.9], armB: [1.0, 1.7], wpn: -1.0, cape: 0.5 } },
    { at: 0.3, e: EASE.back, p: { ...st, lean: -0.25, head: -0.5, armF: [2.3, 2.7], armB: [2.4, 2.5], wpn: -1.9, cape: 1, glow: tint, sy: 1.06, sx: 0.96 } },
    { at: 1, p: { ...st, lean: -0.28, head: -0.5, armF: [2.35, 2.75], armB: [2.45, 2.55], wpn: -1.95, cape: 0.9, glow: tint, sy: 1.04, sx: 0.98 } },
  ], 8).map((p, i) => (i >= 4 ? { ...p, dx: (i % 2 ? 1 : -1) * 0.9 } : p));

function carrasco(key: string, damaged: number): CharacterDef {
  const look = { ...CARRASCO_LOOK, damaged, headColor: damaged ? 0x3a3038 : CARRASCO_LOOK.headColor };
  const st = { legF: [0.5, -0.1] as [number, number], legB: [-0.45, -0.6] as [number, number] };
  return {
    key,
    look,
    scale: 2.7,
    size: 240,
    anims: {
      idle: idleAnim({ wpn: -1.15, armF: [1.0, 2.2], armB: [0.8, 1.8], lean: 0.1, breath: 1.7 }),
      walk: gait({ n: 12, fps: 10.5, amp: 0.4, lean: 0.12, wpn: -1.1, armF: [1.0, 2.1], armFSwing: 0.05, armB: [0.8, 1.8], armBSwing: 0.15, stomp: 1.8, cape: 0.5, wpnSwing: 0.06 }),
      // 7 frames @ 8fps, impact on frame 4: lift, hang, crash
      slam: {
        fps: 8,
        frames: [
          pose({ ...st, lean: -0.1, armF: [2.4, 2.9], armB: [2.4, 2.9], wpn: -2.0, sy: 1.04, cape: 0.4 }),
          pose({ ...st, lean: -0.25, armF: [2.9, 3.1], armB: [2.9, 3.1], wpn: -2.6, glow: true, sx: 0.95, sy: 1.07, cape: 0.3 }),
          pose({ ...st, lean: -0.3, armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.75, glow: true, air: 2, sy: 1.1, sx: 0.94, cape: 0.2 }),
          pose({ ...st, lean: 0.35, armF: [1.8, 2.0], armB: [1.8, 2.0], wpn: -0.4, trail: 1.5, sx: 1.05, cape: 0.9 }),
          pose({ ...st, lean: 0.65, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.3, trail: 2.0, legF: [1.0, -0.4], legB: [-0.8, -1.4], dx: 1.2, sx: 1.15, sy: 0.9, cape: 1 }),
          pose({ ...st, lean: 0.6, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.35, trail: 0.5, legF: [1.0, -0.4], legB: [-0.8, -1.4], dx: 1.2, sx: 1.08, sy: 0.94, cape: 0.8 }),
          pose({ ...st, lean: 0.3, armF: [1.0, 1.8], wpn: 0.2, dx: 1, cape: 0.5 }),
        ],
      },
      // 6 frames @ 10fps, strike on frames 2 and 3: a wide, dragging sweep
      sweep: {
        fps: 10,
        frames: [
          pose({ ...st, lean: -0.2, armF: [-0.5, 0.2], armB: [-0.4, 0.2], wpn: 2.9, dx: -2, sx: 0.95, cape: 0.4 }),
          pose({ ...st, lean: -0.3, armF: [-0.7, 0.0], armB: [-0.6, 0.0], wpn: 3.1, glow: true, dx: -3, sx: 0.94, sy: 1.04, cape: 0.3 }),
          pose({ ...st, lean: 0.35, armF: [1.0, 1.2], armB: [0.8, 1.2], wpn: 0.9, trail: -2.0, dx: 1.2, sx: 1.1, cape: 0.9 }),
          pose({ ...st, lean: 0.35, armF: [1.25, 1.4], armB: [1.15, 1.4], wpn: 0.3, trail: -1.4, legF: [0.9, 0.1], dx: 0, sx: 1.08, cape: 0.9 }),
          pose({ ...st, lean: 0.3, armF: [2.2, 2.3], wpn: -0.8, trail: -0.8, dx: 1, cape: 0.7 }),
          pose({ ...st, lean: 0.15, armF: [1.0, 2.0], wpn: -1.1, dx: 1, cape: 0.5 }),
        ],
      },
      charge: gait({ n: 8, fps: 20, amp: 0.8, lean: 0.6, wpn: 2.7, armF: [-0.3, 0.3], armFSwing: 0.05, hop: 2.4, stomp: 1.4, cape: 1, extra: { head: 0.2 } }),
      // crouch, explosive launch, arms and hammer thrown overhead (holds the last frame while airborne)
      leap: {
        fps: 12,
        frames: sample([
          { at: 0, e: EASE.out, p: { lean: 0.4, legF: [1.1, -0.7], legB: [-0.8, -1.7], armF: [0.2, 0.5], wpn: 2.5, sx: 1.08, sy: 0.88 } },
          { at: 0.3, p: { lean: 0.1, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [2.0, 2.4], armB: [2.0, 2.4], wpn: -1.2, sx: 0.92, sy: 1.12, cape: 0.8 } },
          { at: 1, p: { lean: 0.0, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.4, cape: 1, sy: 1.05 } },
        ], 6),
      },
      roar: { fps: 8, frames: roarFrames(st, true) },
      hurt: hurtAnim(-1.1),
      death: deathAnim(-1.1),
    },
  };
}

export const CARRASCO = carrasco("carrasco", 0);
export const CARRASCO_RAGE = carrasco("carrasco2", 0.8);

// ---------------------------------------------------------------- ACT II: PALADINO DOURADO
export const PALADIN = meleeEnemy("paladin", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x8a6a20, pants: 0x6a5220, boots: 0x3a2a14, metal: 0xd8b040, accent: 0xb3202a,
  cape: 0x8a1620, head: "greathelm", headColor: 0xe2c050, weapon: "sword", shield: 0xd8b040, tabard: true, tabardColor: 0xe8dcc0,
  crossColor: 0xb3202a, plate: true, bulk: 4.2,
}, 1.15, 92, 1.2);

// ---------------------------------------------------------------- ACT II: BISPO FANÁTICO
export const BISHOP: CharacterDef = {
  key: "bishop",
  look: {
    skin: 0xd8b090, hair: 0xd8d4c8, tunic: 0xe8e0d0, pants: 0xcfc4b0, boots: 0x3a2a1a, metal: 0xe2b444, accent: 0xb3202a,
    cape: 0xb3202a, head: "mitre", headColor: 0xe8e0d0, weapon: "staff", bulk: 4.0,
  },
  scale: 1.05,
  size: 84,
  anims: {
    idle: idleAnim({ wpn: -0.5, armF: [0.7, 1.4], armB: [0.3, 0.8] }),
    walk: gait({ n: 16, fps: 16, amp: 0.4, lean: 0.08, wpn: -0.5, armF: [0.7, 1.4], armFSwing: 0.06, armB: [0.3, 0.8], armBSwing: 0.2, cape: 0.5 }),
    // 9 frames @ 7fps, the angel is summoned from frame 3: the bell is rung with a decaying swing
    bell: {
      fps: 7,
      frames: range(9).map((i) => {
        const ring = Math.sin(i * 1.7) * (1 - i * 0.07);
        return pose({ ...stance, lean: -0.08 - ring * 0.04, head: ring * 0.05, armF: [2.1 + ring * 0.35, 2.6 + ring * 0.35], armB: [0.3, 0.8], wpn: i * 1.7, bell: true, cape: 0.4 + Math.abs(ring) * 0.3, sy: 1 + Math.abs(ring) * 0.02 });
      }),
    },
    // 5 frames @ 7fps, the orb leaves on frame 3
    shoot: {
      fps: 7,
      frames: [
        pose({ ...stance, lean: 0.1, armF: [1.0, 1.6], wpn: -0.6 }),
        pose({ ...stance, lean: -0.05, armF: [2.2, 2.6], wpn: -1.6, glow: true, sy: 1.03 }),
        pose({ ...stance, lean: -0.12, armF: [2.8, 3.0], wpn: -2.2, glow: true, cape: 0.7, sy: 1.05, sx: 0.97 }),
        pose({ ...stance, lean: -0.12, armF: [2.9, 3.05], wpn: -2.3, glow: true, cape: 0.85, sy: 1.04, dx: 1 }),
        pose({ ...stance, lean: 0.05, armF: [1.2, 1.7], wpn: -0.7, dx: 1 }),
      ],
    },
    hurt: hurtAnim(-0.5),
    death: deathAnim(-0.5),
  },
};

// ---------------------------------------------------------------- ACT II BOSS: O GRÃO-MESTRE DA ORDEM
function grandmaster(key: string, blessed: boolean): CharacterDef {
  const look: Look = {
    skin: 0xd8b090, hair: 0x8a8a8a, tunic: 0x3a3a44, pants: 0x2c2c34, boots: 0x1c1c22,
    metal: blessed ? 0xe8d080 : 0xc8ccd4, accent: 0xe2b444, cape: 0x7a1420,
    head: "crown", headColor: blessed ? 0xe8d080 : 0xd0d4dc, weapon: "greatsword", tabard: true, tabardColor: 0xe8e0d0,
    crossColor: 0xb3202a, plate: true, bulk: 4.8,
  };
  const st = { legF: [0.45, -0.08] as [number, number], legB: [-0.4, -0.55] as [number, number] };
  return {
    key,
    look,
    scale: 2.5,
    size: 240,
    anims: {
      idle: idleAnim({ wpn: -0.7, armF: [0.9, 1.9], armB: [0.6, 1.5], lean: 0.06, breath: 1.4 }),
      walk: gait({ n: 12, fps: 12, amp: 0.45, lean: 0.1, wpn: -0.7, armF: [0.9, 1.8], armFSwing: 0.05, armB: [0.6, 1.5], armBSwing: 0.15, stomp: 0.9, cape: 0.5, wpnSwing: 0.06 }),
      // 5 frames @ 14fps, thrust lands on frames 2 and 3: coil, flash forward in a long lunge
      thrust: {
        fps: 14,
        frames: [
          pose({ ...st, lean: -0.12, armF: [-0.45, 0.2], wpn: 3.05, dx: -2, sx: 0.95, sy: 1.04, cape: 0.3 }),
          pose({ ...st, lean: -0.18, armF: [-0.65, -0.1], wpn: 3.1, glow: blessed, dx: -3, sx: 0.94, sy: 1.05, cape: 0.2 }),
          pose({ ...st, lean: 0.42, armF: [1.5, 1.52], wpn: 0.02, legF: [1.1, 0.3], legB: [-1.0, -0.6], dx: 0, glow: true, sx: 1.16, sy: 0.92, cape: 1 }),
          pose({ ...st, lean: 0.38, armF: [1.5, 1.52], wpn: 0.02, legF: [1.1, 0.3], legB: [-1.0, -0.6], dx: 0, sx: 1.1, sy: 0.95, cape: 0.8 }),
          pose({ ...st, lean: 0.2, armF: [0.8, 1.4], wpn: -0.4, dx: 3, cape: 0.5 }),
        ],
      },
      // raised guard — parries frontal hits
      guard: {
        fps: 16,
        repeat: -1,
        frames: sample([
          { at: 0, p: { ...st, lean: -0.08, armF: [1.5, 2.8], armB: [1.2, 2.4], wpn: -1.5, glow: blessed } },
          { at: 0.5, p: { ...st, lean: -0.05, armF: [1.53, 2.83], armB: [1.22, 2.42], wpn: -1.47, glow: blessed, sy: 1.012 } },
        ], 4, true),
      },
      // 4 frames @ 16fps, strike on frames 1 and 2: devastating vertical counter after a parry
      counter: {
        fps: 16,
        frames: [
          pose({ ...st, lean: -0.2, armF: [2.9, 3.1], armB: [2.9, 3.1], wpn: -2.7, glow: true, sx: 0.95, sy: 1.06 }),
          pose({ ...st, lean: 0.5, armF: [1.3, 1.4], armB: [1.3, 1.4], wpn: 1.2, trail: 1.9, legF: [1.0, -0.3], legB: [-0.9, -1.2], dx: 0.5, glow: true, sx: 1.12, sy: 0.92 }),
          pose({ ...st, lean: 0.55, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.3, trail: 0.7, legF: [1.0, -0.3], legB: [-0.9, -1.2], dx: 0.5, sx: 1.08, sy: 0.94 }),
          pose({ ...st, lean: 0.2, armF: [0.9, 1.7], wpn: -0.2 }),
        ],
      },
      leap: {
        fps: 12,
        frames: sample([
          { at: 0, e: EASE.out, p: { lean: 0.35, legF: [1.1, -0.7], legB: [-0.8, -1.7], armF: [0.3, 0.6], wpn: 2.6, cape: 0.8, sx: 1.07, sy: 0.9 } },
          { at: 0.3, p: { lean: 0.1, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [2.0, 2.4], armB: [2.0, 2.4], wpn: -1.2, cape: 0.9, sx: 0.93, sy: 1.1 } },
          { at: 1, p: { lean: 0.0, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.5, cape: 1, glow: true, sy: 1.05 } },
        ], 6),
      },
      // 5 frames @ 8fps, pillars are summoned from frame 2: arms rise, light gathers, hold
      pillars: {
        fps: 8,
        frames: [
          pose({ ...st, lean: -0.1, armF: [1.2, 1.8], wpn: -0.9, sy: 1.02 }),
          pose({ ...st, lean: -0.25, armF: [2.6, 2.9], armB: [2.4, 2.7], wpn: -2.4, glow: true, cape: 0.8, sy: 1.05 }),
          pose({ ...st, lean: -0.28, armF: [2.8, 3.05], armB: [2.5, 2.8], wpn: -2.6, glow: true, cape: 1, sy: 1.09, sx: 0.96 }),
          pose({ ...st, lean: -0.28, armF: [2.8, 3.05], armB: [2.5, 2.8], wpn: -2.6, glow: true, cape: 0.9, sy: 1.06 }),
          pose({ ...st, lean: 0.1, armF: [1.0, 1.8], wpn: -0.6 }),
        ],
      },
      roar: { fps: 8, frames: roarFrames(st, true) },
      hurt: hurtAnim(-0.7),
      death: deathAnim(-0.7),
    },
  };
}

export const GRANDMASTER = grandmaster("grandmaster", false);
export const GRANDMASTER_BLESSED = grandmaster("grandmaster2", true);

export const ALL_CHARACTERS: CharacterDef[] = [MALIK, SOLDIER, ARCHER, TEMPLAR, HEAVY, ORDER_KNIGHT, CARRASCO, CARRASCO_RAGE, PALADIN, BISHOP, GRANDMASTER, GRANDMASTER_BLESSED];

/** Bake every frame of a character into one sprite-atlas canvas. */
export function bakeCharacter(def: CharacterDef) {
  const names = Object.keys(def.anims);
  const cols = Math.max(...names.map((n) => def.anims[n]!.frames.length));
  const canvas = document.createElement("canvas");
  canvas.width = cols * def.size;
  canvas.height = names.length * def.size;
  const ctx = canvas.getContext("2d")!;
  const frames: { name: string; x: number; y: number }[] = [];
  names.forEach((anim, row) => {
    def.anims[anim]!.frames.forEach((p, col) => {
      const pc = renderFrame(def.look, p, def.size, def.scale);
      pc.blitTo(ctx, col * def.size, row * def.size);
      frames.push({ name: `${anim}_${col}`, x: col * def.size, y: row * def.size });
    });
  });
  return { canvas, frames };
}
