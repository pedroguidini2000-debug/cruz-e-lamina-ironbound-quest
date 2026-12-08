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

const PI = Math.PI;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ---------------------------------------------------------------- shared locomotion
function idleAnim(opts: { wpn: number; armF: [number, number]; armB?: [number, number]; lean?: number; shield?: boolean }): AnimDef {
  return {
    fps: 6,
    repeat: -1,
    frames: range(6).map((i) => {
      const b = Math.sin((i / 6) * PI * 2);
      return pose({
        lean: (opts.lean ?? 0.12) + b * 0.02,
        legF: [0.35 + b * 0.04, -0.1],
        legB: [-0.3 - b * 0.04, -0.45 - b * 0.05],
        armF: [opts.armF[0] + b * 0.05, opts.armF[1] + b * 0.06],
        armB: opts.armB ?? [0.35, 0.9],
        wpn: opts.wpn + b * 0.05,
        cape: 0.2 + b * 0.08,
        shieldUp: opts.shield,
      });
    }),
  };
}

function runAnim(opts: { amp: number; lean: number; wpn: number; armF?: [number, number]; frames?: number; fps?: number; shield?: boolean }): AnimDef {
  const n = opts.frames ?? 8;
  return {
    fps: opts.fps ?? 14,
    repeat: -1,
    frames: range(n).map((i) => {
      const ph = (i / n) * PI * 2;
      const t1 = Math.sin(ph) * opts.amp;
      const t2 = Math.sin(ph + PI) * opts.amp;
      const bend = (p: number) => 0.25 + 1.0 * Math.max(0, Math.sin(p + PI * 0.55)) * opts.amp;
      return pose({
        lean: opts.lean,
        legF: [t1, t1 - bend(ph)],
        legB: [t2, t2 - bend(ph + PI)],
        armF: opts.armF ?? [0.3 - Math.sin(ph) * 0.6, 1.0 - Math.sin(ph) * 0.4],
        armB: [0.2 + Math.sin(ph) * 0.8 * opts.amp, 0.9 + Math.sin(ph) * 0.4],
        wpn: opts.wpn - Math.sin(ph) * 0.2,
        cape: 0.6 + Math.abs(Math.sin(ph)) * 0.4,
        head: 0.05,
        shieldUp: opts.shield,
      });
    }),
  };
}

const hurtAnim = (wpn: number): AnimDef => ({
  fps: 10,
  frames: [
    pose({ lean: -0.45, head: -0.35, legF: [0.4, 0.1], legB: [-0.5, -0.8], armF: [1.4, 2.0], armB: [-0.8, -0.4], wpn: wpn - 1, cape: 0.8, sx: 0.93, sy: 1.05 }),
    pose({ lean: -0.25, head: -0.2, legF: [0.35, -0.1], legB: [-0.4, -0.7], armF: [0.9, 1.4], armB: [-0.4, 0.2], wpn: wpn - 0.5, cape: 0.5 }),
  ],
});

const deathAnim = (wpn: number): AnimDef => ({
  fps: 8,
  frames: [
    pose({ lean: -0.4, head: -0.4, legF: [0.4, 0.1], legB: [-0.4, -0.6], armF: [1.6, 2.2], armB: [-0.9, -0.5], wpn: wpn - 1.2 }),
    pose({ lean: 0.3, head: 0.3, legF: [1.2, -0.2], legB: [-0.2, -1.6], armF: [0.4, 0.6], armB: [0.2, 0.4], wpn: 1.4 }),
    pose({ lean: 0.5, head: 0.5, legF: [1.4, -0.4], legB: [0.2, -1.5], armF: [0.2, 0.3], armB: [0.1, 0.2], wpn: 1.6, rot: -0.3 }),
    pose({ lean: 0.3, head: 0.4, legF: [1.2, 0.2], legB: [0.6, -0.5], armF: [1.0, 1.2], armB: [0.6, 0.8], wpn: 2.2, rot: -0.9 }),
    pose({ lean: 0.1, head: 0.2, legF: [0.4, 0.3], legB: [0.2, 0.0], armF: [2.2, 2.4], armB: [1.8, 2.0], wpn: 2.8, rot: -1.45 }),
    pose({ lean: 0.0, head: 0.1, legF: [0.3, 0.3], legB: [0.1, 0.0], armF: [2.4, 2.5], armB: [2.0, 2.1], wpn: 2.9, rot: -1.55 }),
  ],
});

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

const stance = { legF: [0.45, -0.05] as [number, number], legB: [-0.4, -0.55] as [number, number] };

function attack(keys: Partial<Pose>[]): Pose[] {
  return keys.map((k) => pose({ ...stance, ...k }));
}

export const MALIK: CharacterDef = {
  key: "malik",
  look: MALIK_LOOK,
  scale: 1,
  size: 64,
  anims: {
    idle: idleAnim({ wpn: 0.45, armF: [0.55, 1.25] }),
    walk: runAnim({ amp: 0.45, lean: 0.12, wpn: 0.6, armF: [0.5, 1.1], fps: 10 }),
    run: runAnim({ amp: 0.85, lean: 0.32, wpn: 2.5 }),
    climb: {
      fps: 10,
      repeat: -1,
      frames: range(6).map((i) => {
        const ph = (i / 6) * PI * 2;
        const reach = Math.sin(ph);
        return pose({
          lean: 0, head: -0.08, cape: 0.08,
          legF: [0.45 + reach * 0.45, -0.55 - Math.max(0, reach) * 0.65],
          legB: [-0.35 - reach * 0.4, -0.5 - Math.max(0, -reach) * 0.65],
          armF: [2.45 + reach * 0.3, 2.85 + reach * 0.2],
          armB: [2.75 - reach * 0.3, 2.45 - reach * 0.2],
          wpn: -0.9,
        });
      }),
    },
    jump: {
      fps: 10,
      frames: [
        pose({ lean: 0.2, legF: [1.1, 0.0], legB: [-0.2, -1.3], armF: [1.6, 2.2], armB: [-0.8, -0.2], wpn: -0.8, cape: 0.9, sx: 0.92, sy: 1.1 }),
        pose({ lean: 0.15, legF: [1.3, -0.2], legB: [0.2, -1.4], armF: [1.8, 2.3], armB: [-0.6, 0.1], wpn: -0.9, cape: 1, sx: 0.95, sy: 1.06 }),
      ],
      repeat: -1,
    },
    fall: {
      fps: 8,
      repeat: -1,
      frames: [
        pose({ lean: 0.05, legF: [0.4, 0.1], legB: [-0.3, -0.6], armF: [2.0, 2.6], armB: [2.4, 2.8], wpn: -1.2, cape: 0.1, sx: 0.96, sy: 1.05 }),
        pose({ lean: 0.05, legF: [0.45, 0.15], legB: [-0.35, -0.65], armF: [2.1, 2.7], armB: [2.5, 2.9], wpn: -1.3, cape: 0.0 }),
      ],
    },
    land: {
      fps: 16,
      frames: [
        pose({ lean: 0.45, legF: [1.0, -0.6], legB: [-0.7, -1.6], armF: [0.9, 1.3], armB: [0.8, 1.2], wpn: 1.0, cape: 0.0, sx: 1.1, sy: 0.88 }),
        pose({ lean: 0.25, legF: [0.7, -0.3], legB: [-0.5, -1.0], armF: [0.7, 1.2], armB: [0.5, 1.0], wpn: 0.7, sx: 1.05, sy: 0.96 }),
      ],
    },
    atk1: {
      fps: 22,
      frames: attack([
        { lean: -0.05, armF: [2.6, 3.0], wpn: -2.3, armB: [-0.4, 0] },
        { lean: 0.2, armF: [1.9, 2.0], wpn: -0.7, legF: [0.7, -0.1] },
        { lean: 0.38, armF: [1.0, 1.25], wpn: 0.85, legF: [0.85, 0.0], legB: [-0.6, -0.7], sx: 1.07, sy: 0.97 },
        { lean: 0.3, armF: [0.8, 1.15], wpn: 0.7, legF: [0.8, 0.0], legB: [-0.55, -0.7] },
        { lean: 0.18, armF: [0.6, 1.2], wpn: 0.5 },
      ]),
    },
    atk2: {
      fps: 22,
      frames: attack([
        { lean: 0.3, armF: [0.3, 0.5], wpn: 1.5, legF: [0.8, -0.3] },
        { lean: 0.2, armF: [1.3, 1.6], wpn: -0.2, legF: [0.8, -0.1] },
        { lean: 0.05, armF: [2.5, 2.8], wpn: -1.9, legF: [0.6, 0.0] },
        { lean: 0.05, armF: [2.4, 2.7], wpn: -1.7 },
        { lean: 0.1, armF: [1.2, 1.6], wpn: -0.6 },
      ]),
    },
    atk3: {
      fps: 22,
      frames: attack([
        { lean: -0.15, armF: [-0.3, 0.2], wpn: 3.0, legF: [0.3, -0.2] },
        { lean: 0.3, armF: [1.2, 1.4], wpn: 0.5, legF: [0.8, 0.1], legB: [-0.7, -0.6] },
        { lean: 0.5, armF: [1.58, 1.6], wpn: 0.02, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 4, sx: 1.08, sy: 0.96 },
        { lean: 0.45, armF: [1.5, 1.55], wpn: 0.05, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 4 },
        { lean: 0.2, armF: [0.8, 1.2], wpn: 0.5, dx: 2 },
      ]),
    },
    atk4: {
      fps: 18,
      frames: attack([
        { lean: -0.1, armF: [3.0, 3.1], wpn: -2.6, armB: [2.6, 2.9], legF: [0.8, -0.4], legB: [-0.6, -1.3] },
        { lean: 0.0, armF: [3.0, 3.1], wpn: -2.2, armB: [2.6, 2.9], air: 5, legF: [1.0, -0.3], legB: [0.0, -1.2] },
        { lean: 0.35, armF: [1.9, 2.0], wpn: -0.6, air: 3, legF: [0.9, -0.2], legB: [-0.3, -1.0] },
        { lean: 0.65, armF: [1.1, 1.3], wpn: 1.35, legF: [1.1, -0.6], legB: [-0.8, -1.7], glow: true },
        { lean: 0.6, armF: [1.0, 1.25], wpn: 1.4, legF: [1.1, -0.6], legB: [-0.8, -1.7] },
        { lean: 0.3, armF: [0.7, 1.2], wpn: 0.8 },
      ]),
    },
    heavy: {
      fps: 14,
      frames: attack([
        { lean: -0.1, armF: [-0.4, 0.1], wpn: 2.8, legF: [0.6, -0.4], legB: [-0.6, -1.1] },
        { lean: -0.15, armF: [-0.6, -0.1], wpn: 3.0, legF: [0.7, -0.5], legB: [-0.7, -1.3], glow: true },
        { lean: -0.15, armF: [-0.6, -0.1], wpn: 3.0, legF: [0.7, -0.5], legB: [-0.7, -1.3], glow: true },
        { lean: 0.3, armF: [1.8, 2.0], wpn: -0.5, legF: [0.9, 0.0], legB: [-0.8, -0.8], glow: true },
        { lean: 0.6, armF: [1.0, 1.2], wpn: 1.15, legF: [1.1, 0.2], legB: [-1.0, -0.8], dx: 4, glow: true },
        { lean: 0.55, armF: [0.9, 1.15], wpn: 1.2, legF: [1.1, 0.2], legB: [-1.0, -0.8], dx: 4 },
        { lean: 0.3, armF: [0.7, 1.2], wpn: 0.8, dx: 2 },
      ]),
    },
    air: {
      fps: 22,
      frames: [
        pose({ lean: -0.1, legF: [1.1, -0.1], legB: [-0.1, -1.2], armF: [2.8, 3.0], wpn: -2.2, cape: 1 }),
        pose({ lean: 0.2, legF: [1.2, -0.1], legB: [0.0, -1.3], armF: [1.9, 2.0], wpn: -0.4, cape: 1 }),
        pose({ lean: 0.4, legF: [1.2, 0.0], legB: [0.1, -1.2], armF: [1.0, 1.1], wpn: 1.2, cape: 0.8 }),
        pose({ lean: 0.3, legF: [1.1, 0.0], legB: [0.0, -1.2], armF: [0.6, 0.9], wpn: 2.0, cape: 0.6 }),
      ],
    },
    dash: {
      fps: 20,
      frames: [
        pose({ lean: 0.5, legF: [1.1, 0.2], legB: [-1.0, -0.9], armF: [-0.2, 0.3], armB: [-0.8, -0.4], wpn: 2.8, cape: 1, head: 0.2 }),
        pose({ lean: 0.7, legF: [1.3, 0.1], legB: [-1.2, -1.1], armF: [-0.4, 0.2], armB: [-1.0, -0.5], wpn: 2.9, cape: 1, head: 0.2 }),
        pose({ lean: 0.7, legF: [1.3, 0.1], legB: [-1.2, -1.1], armF: [-0.4, 0.2], armB: [-1.0, -0.5], wpn: 2.9, cape: 1, head: 0.2 }),
        pose({ lean: 0.4, legF: [0.9, -0.2], legB: [-0.8, -1.1], armF: [0.2, 0.7], wpn: 2.4, cape: 0.7 }),
      ],
    },
    block: {
      fps: 6,
      repeat: -1,
      frames: [
        pose({ lean: -0.05, legF: [0.55, -0.2], legB: [-0.55, -0.9], armF: [1.4, 2.7], armB: [1.0, 2.2], wpn: -1.45, cape: 0.1 }),
        pose({ lean: -0.03, legF: [0.55, -0.2], legB: [-0.55, -0.9], armF: [1.42, 2.72], armB: [1.0, 2.2], wpn: -1.42, cape: 0.15 }),
      ],
    },
    counter: {
      fps: 20,
      frames: attack([
        { lean: -0.1, armF: [1.4, 2.7], wpn: -1.45, legF: [0.55, -0.2], legB: [-0.55, -0.9], glow: true },
        { lean: 0.5, armF: [1.58, 1.6], wpn: 0.0, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 5, glow: true },
        { lean: 0.3, armF: [2.5, 2.8], wpn: -1.9, legF: [0.9, 0.1], legB: [-0.7, -0.7], dx: 5, glow: true },
        { lean: 0.25, armF: [2.4, 2.7], wpn: -1.7, dx: 4 },
        { lean: 0.15, armF: [0.8, 1.2], wpn: 0.6, dx: 2 },
      ]),
    },
    hurt: hurtAnim(0.6),
    death: deathAnim(0.6),
    victory: {
      fps: 6,
      frames: [
        pose({ lean: 0.0, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [2.4, 2.8], wpn: -1.4, cape: 0.5 }),
        pose({ lean: -0.05, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [3.0, 3.1], wpn: -1.6, cape: 0.7, glow: true }),
        pose({ lean: -0.05, legF: [0.3, 0.0], legB: [-0.3, -0.3], armF: [3.0, 3.1], wpn: -1.6, cape: 0.6, glow: true }),
      ],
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
      idle: idleAnim({ wpn: heavy ? -0.9 : 0.4, armF: heavy ? [1.0, 2.0] : [0.55, 1.2], shield: sh }),
      walk: runAnim({ amp: 0.5, lean: 0.12, wpn: heavy ? -1.0 : 0.6, armF: heavy ? [1.0, 1.9] : [0.4, 1.0], fps: 9 * speed, shield: sh }),
      run: runAnim({ amp: 0.85, lean: 0.35, wpn: 2.6, fps: 14 }),
      atk: {
        fps: heavy ? 9 : 11,
        frames: [
          pose({ ...stance, lean: -0.1, armF: [2.6, 3.0], wpn: -2.3, shieldUp: sh }),
          pose({ ...stance, lean: -0.15, armF: [2.8, 3.1], wpn: -2.5, shieldUp: sh, glow: heavy }),
          pose({ ...stance, lean: 0.4, armF: [1.0, 1.2], wpn: 0.9, legF: [0.9, 0.0], legB: [-0.6, -0.7] }),
          pose({ ...stance, lean: 0.35, armF: [0.9, 1.15], wpn: 0.95, legF: [0.9, 0.0], legB: [-0.6, -0.7] }),
          pose({ ...stance, lean: 0.15, armF: [0.6, 1.2], wpn: 0.5, shieldUp: sh }),
        ],
      },
      atk2: {
        fps: 13,
        frames: [
          pose({ ...stance, lean: 0.3, armF: [0.2, 0.5], wpn: 1.6 }),
          pose({ ...stance, lean: 0.2, armF: [1.3, 1.6], wpn: -0.2 }),
          pose({ ...stance, lean: 0.05, armF: [2.5, 2.8], wpn: -1.9 }),
          pose({ ...stance, lean: 0.5, armF: [1.58, 1.6], wpn: 0.02, legF: [1.0, 0.3], legB: [-0.9, -0.6], dx: 4 }),
          pose({ ...stance, lean: 0.2, armF: [0.7, 1.2], wpn: 0.5 }),
        ],
      },
      charge: {
        fps: 12,
        repeat: -1,
        frames: range(4).map((i) => {
          const ph = (i / 4) * PI * 2;
          return pose({ lean: 0.6, legF: [Math.sin(ph) * 0.9, Math.sin(ph) * 0.9 - 0.6], legB: [-Math.sin(ph) * 0.9, -Math.sin(ph) * 0.9 - 0.6], armF: [1.5, 1.55], wpn: 0.0, glow: true, head: 0.2 });
        }),
      },
      block: { fps: 4, frames: [pose({ ...stance, lean: -0.05, armF: [1.4, 2.7], wpn: -1.45, shieldUp: true })] },
      hurt: hurtAnim(0.4),
      death: deathAnim(0.4),
    },
  };
}

export const SOLDIER = meleeEnemy("soldier", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x6a6052, pants: 0x4a4038, boots: 0x2a2018, metal: 0x8a9098, accent: 0x5a3a20,
  head: "helm", headColor: 0x7a8088, weapon: "sword", shield: 0xd8ceb6, tabard: true, bulk: 3.6,
}, 1, 64);

export const TEMPLAR = meleeEnemy("templar", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x8a8a8a, pants: 0x5a5a5a, boots: 0x2a2018, metal: 0xa0a8b0, accent: 0x7a1a1a,
  cape: 0xe8e0cc, head: "greathelm", headColor: 0xb0b6bc, weapon: "sword", tabard: true, plate: true, bulk: 3.8,
}, 1.05, 68, 1.3);

export const HEAVY = meleeEnemy("heavy", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x5a5a60, pants: 0x4a4a50, boots: 0x222228, metal: 0x7a8088, accent: 0x3a2a1a,
  head: "greathelm", headColor: 0x6a7078, weapon: "mace", shield: 0x8a7a5a, plate: true, bulk: 4.6,
}, 1.25, 84, 0.7);

export const ORDER_KNIGHT = meleeEnemy("order", {
  skin: 0xd8a888, hair: 0x6a4a2a, tunic: 0x2a2a30, pants: 0x2a2a30, boots: 0x18181c, metal: 0x5a6068, accent: 0xb8902e,
  cape: 0x1a1a22, head: "greathelm", headColor: 0x4a5058, weapon: "greatsword", tabard: true, tabardColor: 0x22222a, crossColor: 0xd8b040,
  plate: true, bulk: 4.2,
}, 1.3, 96, 1.1);

export const ARCHER: CharacterDef = {
  key: "archer",
  look: {
    skin: 0xd8a888, hair: 0x7a5a3a, tunic: 0x5a6a3a, pants: 0x4a3a2a, boots: 0x2a2018, metal: 0x8a9098, accent: 0x5a3a20,
    head: "coif", headColor: 0x7a7a72, weapon: "bow", tabard: true, bulk: 3.3,
  },
  scale: 1,
  size: 64,
  anims: {
    idle: idleAnim({ wpn: -1.0, armF: [0.9, 1.6] }),
    walk: runAnim({ amp: 0.5, lean: 0.1, wpn: -1.0, armF: [0.6, 1.3], fps: 10 }),
    shoot: {
      fps: 8,
      frames: [
        pose({ ...stance, lean: 0.0, armF: [1.5, 1.6], armB: [1.4, 1.6], wpn: 0, bow: 0.1 }),
        pose({ ...stance, lean: -0.05, armF: [1.55, 1.58], armB: [1.6, 2.6], wpn: 0, bow: 0.5 }),
        pose({ ...stance, lean: -0.08, armF: [1.57, 1.57], armB: [1.7, 2.9], wpn: 0, bow: 1 }),
        pose({ ...stance, lean: -0.08, armF: [1.57, 1.57], armB: [1.7, 2.9], wpn: 0, bow: 1 }),
        pose({ ...stance, lean: 0.05, armF: [1.55, 1.58], armB: [0.8, 1.2], wpn: 0, bow: 0 }),
      ],
    },
    hurt: hurtAnim(-1),
    death: deathAnim(-1),
  },
};

// ---------------------------------------------------------------- BOSS: O CARRASCO DE FERRO
const CARRASCO_LOOK: Look = {
  skin: 0xc89878, hair: 0x2a1a10, tunic: 0x3a2222, pants: 0x2a2020, boots: 0x1a1214, metal: 0x6a7078, accent: 0x9a7a3a,
  cape: 0x5a1218, head: "greathelm", headColor: 0x5a6068, weapon: "hammer", plate: true, bulk: 5.4,
};

function carrasco(key: string, damaged: number): CharacterDef {
  const look = { ...CARRASCO_LOOK, damaged, headColor: damaged ? 0x4e5258 : CARRASCO_LOOK.headColor };
  const st = { legF: [0.5, -0.1] as [number, number], legB: [-0.45, -0.6] as [number, number] };
  return {
    key,
    look,
    scale: 2.7,
    size: 176,
    anims: {
      idle: idleAnim({ wpn: -1.15, armF: [1.0, 2.2], armB: [0.8, 1.8], lean: 0.1 }),
      walk: runAnim({ amp: 0.4, lean: 0.12, wpn: -1.1, armF: [1.0, 2.1], fps: 7, frames: 8 }),
      slam: {
        fps: 8,
        frames: [
          pose({ ...st, lean: -0.1, armF: [2.4, 2.9], armB: [2.4, 2.9], wpn: -2.0 }),
          pose({ ...st, lean: -0.2, armF: [2.9, 3.1], armB: [2.9, 3.1], wpn: -2.6, glow: true }),
          pose({ ...st, lean: -0.22, armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.7, glow: true }),
          pose({ ...st, lean: 0.4, armF: [1.8, 2.0], armB: [1.8, 2.0], wpn: -0.4 }),
          pose({ ...st, lean: 0.6, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.3, legF: [1.0, -0.4], legB: [-0.8, -1.4] }),
          pose({ ...st, lean: 0.6, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.35, legF: [1.0, -0.4], legB: [-0.8, -1.4] }),
          pose({ ...st, lean: 0.3, armF: [1.0, 1.8], wpn: 0.2 }),
        ],
      },
      sweep: {
        fps: 10,
        frames: [
          pose({ ...st, lean: -0.15, armF: [-0.5, 0.2], armB: [-0.4, 0.2], wpn: 2.9 }),
          pose({ ...st, lean: -0.2, armF: [-0.7, 0.0], armB: [-0.6, 0.0], wpn: 3.1, glow: true }),
          pose({ ...st, lean: 0.3, armF: [1.0, 1.2], armB: [0.8, 1.2], wpn: 0.9 }),
          pose({ ...st, lean: 0.4, armF: [1.6, 1.7], armB: [1.5, 1.7], wpn: 0.0, legF: [0.9, 0.1] }),
          pose({ ...st, lean: 0.3, armF: [2.2, 2.3], wpn: -0.8 }),
          pose({ ...st, lean: 0.15, armF: [1.0, 2.0], wpn: -1.1 }),
        ],
      },
      charge: {
        fps: 10,
        repeat: -1,
        frames: range(4).map((i) => {
          const ph = (i / 4) * PI * 2;
          return pose({ lean: 0.6, legF: [Math.sin(ph) * 0.8, Math.sin(ph) * 0.8 - 0.6], legB: [-Math.sin(ph) * 0.8, -Math.sin(ph) * 0.8 - 0.6], armF: [-0.3, 0.3], wpn: 2.7, head: 0.2, cape: 1 });
        }),
      },
      leap: {
        fps: 8,
        frames: [
          pose({ lean: 0.4, legF: [1.1, -0.7], legB: [-0.8, -1.7], armF: [0.2, 0.5], wpn: 2.5 }),
          pose({ lean: 0.0, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.4, cape: 1 }),
        ],
      },
      roar: {
        fps: 6,
        frames: [
          pose({ ...st, lean: -0.2, head: -0.4, armF: [2.2, 2.6], armB: [2.2, 2.4], wpn: -1.8, cape: 0.8 }),
          pose({ ...st, lean: -0.25, head: -0.5, armF: [2.3, 2.7], armB: [2.4, 2.5], wpn: -1.9, cape: 1, glow: true }),
          pose({ ...st, lean: -0.25, head: -0.5, armF: [2.3, 2.7], armB: [2.4, 2.5], wpn: -1.9, cape: 0.9, glow: true }),
        ],
      },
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
}, 1.15, 76, 1.2);

// ---------------------------------------------------------------- ACT II: BISPO FANÁTICO
export const BISHOP: CharacterDef = {
  key: "bishop",
  look: {
    skin: 0xd8b090, hair: 0xd8d4c8, tunic: 0xe8e0d0, pants: 0xcfc4b0, boots: 0x3a2a1a, metal: 0xe2b444, accent: 0xb3202a,
    cape: 0xb3202a, head: "mitre", headColor: 0xe8e0d0, weapon: "staff", bulk: 4.0,
  },
  scale: 1.05,
  size: 68,
  anims: {
    idle: idleAnim({ wpn: -0.5, armF: [0.7, 1.4], armB: [0.3, 0.8] }),
    walk: runAnim({ amp: 0.4, lean: 0.08, wpn: -0.5, armF: [0.7, 1.4], fps: 8 }),
    bell: {
      fps: 7,
      frames: range(9).map((i) => pose({ ...stance, lean: -0.08, armF: [2.1 + Math.sin(i * 1.7) * 0.3, 2.6 + Math.sin(i * 1.7) * 0.3], armB: [0.3, 0.8], wpn: i * 1.7, bell: true, cape: 0.4 })),
    },
    shoot: {
      fps: 7,
      frames: [
        pose({ ...stance, lean: 0.1, armF: [1.0, 1.6], wpn: -0.6 }),
        pose({ ...stance, lean: -0.05, armF: [2.2, 2.6], wpn: -1.6, glow: true }),
        pose({ ...stance, lean: -0.12, armF: [2.8, 3.0], wpn: -2.2, glow: true, cape: 0.7 }),
        pose({ ...stance, lean: -0.12, armF: [2.9, 3.05], wpn: -2.3, glow: true, cape: 0.8 }),
        pose({ ...stance, lean: 0.05, armF: [1.2, 1.7], wpn: -0.7 }),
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
    size: 176,
    anims: {
      idle: idleAnim({ wpn: -0.7, armF: [0.9, 1.9], armB: [0.6, 1.5], lean: 0.06 }),
      walk: runAnim({ amp: 0.45, lean: 0.1, wpn: -0.7, armF: [0.9, 1.8], fps: 8, frames: 8 }),
      // fast elegant thrust
      thrust: {
        fps: 14,
        frames: [
          pose({ ...st, lean: -0.1, armF: [-0.4, 0.2], wpn: 3.0 }),
          pose({ ...st, lean: -0.15, armF: [-0.6, -0.1], wpn: 3.1, glow: blessed }),
          pose({ ...st, lean: 0.55, armF: [1.58, 1.6], wpn: 0.02, legF: [1.1, 0.3], legB: [-1.0, -0.6], dx: 8, glow: true }),
          pose({ ...st, lean: 0.5, armF: [1.58, 1.6], wpn: 0.02, legF: [1.1, 0.3], legB: [-1.0, -0.6], dx: 8 }),
          pose({ ...st, lean: 0.2, armF: [0.8, 1.4], wpn: -0.4, dx: 3 }),
        ],
      },
      // raised guard — parries frontal hits
      guard: {
        fps: 8,
        repeat: -1,
        frames: [
          pose({ ...st, lean: -0.08, armF: [1.5, 2.8], armB: [1.2, 2.4], wpn: -1.5, glow: blessed }),
          pose({ ...st, lean: -0.06, armF: [1.52, 2.82], armB: [1.2, 2.4], wpn: -1.48, glow: blessed }),
        ],
      },
      // devastating vertical counter after a parry
      counter: {
        fps: 16,
        frames: [
          pose({ ...st, lean: -0.2, armF: [2.9, 3.1], armB: [2.9, 3.1], wpn: -2.7, glow: true }),
          pose({ ...st, lean: 0.5, armF: [1.3, 1.4], armB: [1.3, 1.4], wpn: 1.2, legF: [1.0, -0.3], legB: [-0.9, -1.2], glow: true }),
          pose({ ...st, lean: 0.55, armF: [1.2, 1.3], armB: [1.2, 1.3], wpn: 1.3, legF: [1.0, -0.3], legB: [-0.9, -1.2] }),
          pose({ ...st, lean: 0.2, armF: [0.9, 1.7], wpn: -0.2 }),
        ],
      },
      leap: {
        fps: 8,
        frames: [
          pose({ lean: 0.35, legF: [1.1, -0.7], legB: [-0.8, -1.7], armF: [0.3, 0.6], wpn: 2.6, cape: 0.8 }),
          pose({ lean: 0.0, legF: [1.2, -0.2], legB: [-0.2, -1.3], armF: [3.0, 3.1], armB: [3.0, 3.1], wpn: -2.5, cape: 1, glow: true }),
        ],
      },
      // summons pillars of grace
      pillars: {
        fps: 8,
        frames: [
          pose({ ...st, lean: -0.1, armF: [1.2, 1.8], wpn: -0.9 }),
          pose({ ...st, lean: -0.25, armF: [2.6, 2.9], armB: [2.4, 2.7], wpn: -2.4, glow: true, cape: 0.8 }),
          pose({ ...st, lean: -0.28, armF: [2.8, 3.05], armB: [2.5, 2.8], wpn: -2.6, glow: true, cape: 1 }),
          pose({ ...st, lean: -0.28, armF: [2.8, 3.05], armB: [2.5, 2.8], wpn: -2.6, glow: true, cape: 0.9 }),
          pose({ ...st, lean: 0.1, armF: [1.0, 1.8], wpn: -0.6 }),
        ],
      },
      roar: {
        fps: 6,
        frames: [
          pose({ ...st, lean: -0.15, head: -0.3, armF: [2.0, 2.4], armB: [2.0, 2.2], wpn: -1.6, cape: 0.7 }),
          pose({ ...st, lean: -0.2, head: -0.4, armF: [2.2, 2.6], armB: [2.2, 2.4], wpn: -1.8, cape: 1, glow: true }),
          pose({ ...st, lean: -0.2, head: -0.4, armF: [2.2, 2.6], armB: [2.2, 2.4], wpn: -1.8, cape: 0.9, glow: true }),
        ],
      },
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
