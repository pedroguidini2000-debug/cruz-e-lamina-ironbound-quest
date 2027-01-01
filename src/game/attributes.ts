/**
 * Attributes. Every 10 levels Malik earns one point to spend on the scroll.
 * The gains are small on purpose: they help, but never replace playing well.
 * Change the numbers here to tune them.
 */
import { levelInfo } from "./xp";

export const ATTRIBUTE_IDS = ["vida", "forca", "defesa", "folego", "sabedoria", "fortuna"] as const;
export type AttributeId = (typeof ATTRIBUTE_IDS)[number];
export type Attributes = Record<AttributeId, number>;

export const LEVELS_PER_POINT = 10;
/** No attribute can be raised more than this, so the points get spread around. */
export const MAX_RANK = 5;

const STEP: Attributes = { vida: 5, forca: 3, defesa: 2, folego: 8, sabedoria: 5, fortuna: 10 };

export const ATTRIBUTES: Record<AttributeId, { name: string; gain: string; total(rank: number): string; short(rank: number): string }> = {
  vida: { name: "VIGOR", gain: `+${STEP.vida} de vida máxima`, total: (r) => `+${r * STEP.vida} de vida`, short: (r) => `Vigor +${r * STEP.vida}` },
  forca: { name: "FORÇA", gain: `+${STEP.forca}% de dano`, total: (r) => `+${r * STEP.forca}% de dano`, short: (r) => `Força +${r * STEP.forca}%` },
  defesa: { name: "DEFESA", gain: `-${STEP.defesa}% de dano sofrido`, total: (r) => `-${r * STEP.defesa}% sofrido`, short: (r) => `Defesa +${r * STEP.defesa}%` },
  folego: { name: "FÔLEGO", gain: `energia volta ${STEP.folego}% mais rápido`, total: (r) => `+${r * STEP.folego}% de recarga`, short: (r) => `Fôlego +${r * STEP.folego}%` },
  sabedoria: { name: "SABEDORIA", gain: `+${STEP.sabedoria}% de XP ganho`, total: (r) => `+${r * STEP.sabedoria}% de XP`, short: (r) => `XP +${r * STEP.sabedoria}%` },
  fortuna: { name: "FORTUNA", gain: `+${STEP.fortuna}% de chance de moeda extra`, total: (r) => `${r * STEP.fortuna}% de moeda extra`, short: (r) => `Moeda ${r * STEP.fortuna}%` },
};

export const noAttributes = (): Attributes => ({ vida: 0, forca: 0, defesa: 0, folego: 0, sabedoria: 0, fortuna: 0 });

/** Cleans whatever came from a save (older saves have nothing). */
export function readAttributes(value: unknown): Attributes {
  const result = noAttributes();
  if (!value || typeof value !== "object") return result;
  for (const id of ATTRIBUTE_IDS) {
    const rank = (value as Record<string, unknown>)[id];
    if (typeof rank === "number" && Number.isFinite(rank)) result[id] = Math.max(0, Math.min(MAX_RANK, Math.floor(rank)));
  }
  return result;
}

/** Points still to be chosen. Worked out from the level, so a point is never lost. */
export function pendingPoints(xp: number, attrs: Attributes) {
  const earned = Math.floor(levelInfo(xp).level / LEVELS_PER_POINT);
  const spent = ATTRIBUTE_IDS.reduce((sum, id) => sum + attrs[id], 0);
  return Math.max(0, earned - spent);
}

/** Returns the new attributes, or null when there is no point to spend or the attribute is full. */
export function spendPoint(xp: number, attrs: Attributes, id: AttributeId): Attributes | null {
  if (!pendingPoints(xp, attrs) || attrs[id] >= MAX_RANK) return null;
  return { ...attrs, [id]: attrs[id] + 1 };
}

export const maxHpWith = (baseMaxHp: number, a: Attributes) => baseMaxHp + a.vida * STEP.vida;
export const damageMult = (a: Attributes) => 1 + (a.forca * STEP.forca) / 100;
export const takenMult = (a: Attributes) => 1 - (a.defesa * STEP.defesa) / 100;
export const regenMult = (a: Attributes) => 1 + (a.folego * STEP.folego) / 100;
export const xpMult = (a: Attributes) => 1 + (a.sabedoria * STEP.sabedoria) / 100;
export const coinChance = (a: Attributes) => (a.fortuna * STEP.fortuna) / 100;
