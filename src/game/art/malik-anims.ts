// Animações novas do Malik. Para voltar às antigas, apague o import deste arquivo em src/routes/index.tsx.
import { MALIK } from "./characters";
import { pose, type Pose } from "./rig";

const TAU = Math.PI * 2;
const loop = (n: number, f: (ph: number) => Partial<Pose>): Pose[] =>
  Array.from({ length: n }, (_, i) => pose(f((i / n) * TAU)));

// perna: [coxa, canela]; o joelho dobra quando a perna vem para a frente
const leg = (ph: number, amp: number, knee: number): [number, number] => {
  const thigh = amp * Math.sin(ph);
  return [thigh, thigh - 0.08 - knee * Math.pow(Math.max(0, Math.cos(ph)), 1.5)];
};

// Mesma quantidade de quadros e fps de antes, para não mexer nos tempos do jogo
MALIK.anims["walk"] = {
  fps: 20, repeat: -1,
  frames: loop(16, (ph) => ({
    lean: 0.1, head: 0.03 * Math.cos(2 * ph),
    legF: leg(ph, 0.5, 0.85), legB: leg(ph + Math.PI, 0.5, 0.85),
    armF: [0.35 - 0.12 * Math.sin(ph), 0.85 - 0.1 * Math.sin(ph)],
    armB: [0.55 * Math.sin(ph), 0.45 + 0.6 * Math.sin(ph)],
    wpn: 0.95 - 0.08 * Math.sin(ph - 0.5),
    cape: 0.4 + 0.12 * Math.sin(2 * ph - 1),
    sy: 1 + 0.025 * Math.cos(2 * ph),
  })),
};

MALIK.anims["run"] = {
  fps: 28, repeat: -1,
  frames: loop(16, (ph) => ({
    lean: 0.42 + 0.03 * Math.cos(2 * ph), head: 0.1,
    legF: leg(ph, 0.95, 1.7), legB: leg(ph + Math.PI, 0.95, 1.7),
    armF: [-0.35 - 0.2 * Math.sin(ph), 0.15 - 0.15 * Math.sin(ph)],
    armB: [0.95 * Math.sin(ph), 1.2 + 0.8 * Math.sin(ph)],
    wpn: 2.55 + 0.1 * Math.sin(ph - 0.6),
    air: 1.8 * Math.max(0, -Math.cos(2 * ph)),
    cape: 0.9 + 0.1 * Math.sin(2 * ph),
  })),
};

MALIK.anims["jump"] = {
  fps: 12, repeat: -1,
  frames: loop(4, (ph) => ({
    lean: 0.18, head: -0.05,
    legF: [1.25, -0.15], legB: [-0.15, -1.45],
    armF: [0.5, 1.0], armB: [1.9, 2.4],
    wpn: 2.2, cape: 0.85 + 0.1 * Math.sin(ph), sx: 0.95, sy: 1.07,
  })),
};

MALIK.anims["fall"] = {
  fps: 10, repeat: -1,
  frames: loop(4, (ph) => ({
    lean: 0.08, head: 0.08,
    legF: [0.55, 0.05], legB: [-0.3, -0.75],
    armF: [1.1, 1.5], armB: [2.1 + 0.15 * Math.sin(ph), 2.5],
    wpn: 2.7, cape: 0.15 + 0.1 * Math.sin(ph), sy: 1.04,
  })),
};

// agacha, dispara quase deitado e recupera a guarda (8 quadros a 40 fps, como antes)
const dash = (lean: number, f: number, b: number, sx: number, sy: number, wpn: number): Pose =>
  pose({ lean, head: 0.2, legF: [f, f - 1.1], legB: [-b, -b - 0.2], armF: [-0.4, 0.1], armB: [1.3, 1.6], wpn, cape: 1, sx, sy });
MALIK.anims["dash"] = {
  fps: 40,
  frames: [
    dash(0.45, 0.9, 0.5, 1.0, 0.92, 2.5),
    dash(0.8, 1.3, 0.9, 1.12, 0.86, 2.8),
    dash(0.98, 1.45, 1.25, 1.24, 0.8, 3.0),
    dash(1.0, 1.45, 1.3, 1.26, 0.8, 3.05),
    dash(0.95, 1.4, 1.25, 1.2, 0.83, 3.0),
    dash(0.75, 1.25, 1.0, 1.1, 0.88, 2.8),
    dash(0.5, 1.0, 0.7, 1.03, 0.95, 2.5),
    dash(0.28, 0.6, 0.45, 1.0, 1.0, 1.6),
  ],
};

// escada: braços e pernas alternados, cimitarra abaixada atrás do corpo, sem atravessar a escada
MALIK.anims["climb"] = {
  fps: 20, repeat: -1,
  frames: loop(12, (ph) => {
    const s = Math.sin(ph);
    return {
      lean: 0, head: -0.12, cape: 0,
      legF: [0.55 + 0.45 * s, -0.45 - 0.35 * s],
      legB: [0.55 - 0.45 * s, -0.45 + 0.35 * s],
      armF: [2.55 + 0.4 * s, 2.9 + 0.2 * s],
      armB: [2.55 - 0.4 * s, 2.9 - 0.2 * s],
      wpn: 1.9,
      sy: 1 + 0.02 * Math.cos(2 * ph),
    };
  }),
};
