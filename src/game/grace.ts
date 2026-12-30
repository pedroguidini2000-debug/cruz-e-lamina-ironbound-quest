/** Bounded steering leaves a dodge window instead of tracking Malik forever. */
export function steerGrace(vx: number, vy: number, dx: number, dy: number, dt: number) {
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return { vx, vy };
  const blend = 1 - Math.exp(-2.4 * dt);
  const x = vx + (dx / distance * 150 - vx) * blend;
  const y = vy + (dy / distance * 150 - vy) * blend;
  const length = Math.hypot(x, y);
  return length < 1 ? { vx, vy } : { vx: x / length * 150, vy: y / length * 150 };
}

export const GRACE_TRACK_SECONDS = 1.5;
export const ANGEL_HEAL = 8;
export const ANGEL_SHIELD_HP = 24;
export const ANGEL_SHIELD_SECONDS = 8;
export const ANGEL_COOLDOWN = 14;
export const ANGEL_FIRE_TIMES = [0.8, 2.2, 3.6] as const;
export function angelFireCount(difficulty: string) { return difficulty === "hard" ? 3 : 0; }
export function healedHp(hp: number, max: number, dead: boolean, kind: string) {
  return dead || kind === "player" ? hp : Math.min(max, hp + ANGEL_HEAL);
}