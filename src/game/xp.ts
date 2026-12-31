/**
 * Experience and levels. Each level asks for a little more XP than the one before,
 * so the first levels come fast and the high ones slowly. Change the numbers here to set the pace.
 */
import type { EnemyKind, LevelDef } from "./levels";

export const MAX_LEVEL = 99;
const FIRST_LEVEL_COST = 20; // two soldiers
const COST_GROWTH = 6;

/** XP for each defeated enemy: the tougher it is, the more it is worth. */
export const XP_REWARD: Record<EnemyKind, number> = {
  soldier: 10, archer: 12, templar: 16, bishop: 22, heavy: 28, paladin: 34, order: 36,
};
/** XP for the boss of each act. */
export const BOSS_XP: Record<LevelDef["act"], number> = { 1: 300, 2: 600 };

/** XP needed to go from `level` to the next one. */
export const xpToNext = (level: number) => FIRST_LEVEL_COST + COST_GROWTH * (level - 1);

/** Total XP at which `level` begins. */
export function xpForLevel(level: number) {
  const steps = level - 1;
  return FIRST_LEVEL_COST * steps + (COST_GROWTH * steps * (steps - 1)) / 2;
}

export const MAX_XP = xpForLevel(MAX_LEVEL);

/** Everything the bar needs, worked out from the total XP (the only value that is saved). */
export function levelInfo(xp: number) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  if (level === MAX_LEVEL) return { level, into: 0, need: 0, ratio: 1 };
  const into = xp - xpForLevel(level);
  const need = xpToNext(level);
  return { level, into, need, ratio: into / need };
}

export function addXp(xp: number, amount: number) {
  const total = Math.min(MAX_XP, xp + amount);
  const level = levelInfo(total).level;
  return { xp: total, gained: total - xp, level, leveledUp: level > levelInfo(xp).level };
}
