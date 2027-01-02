import { newWorld, readWorld, type WorldProgress } from "./world";
import { LEVELS } from "@/game/levels";
import { MAX_XP } from "@/game/xp";
import { noAttributes, readAttributes, type Attributes } from "@/game/attributes";
import { DIFFICULTY_IDS, isDifficulty, type Difficulty } from "@/game/difficulty";

export const SLOT_IDS = [1, 2, 3] as const;
export type SlotId = (typeof SLOT_IDS)[number];
export type GameProgress = { coins: number; maxHp: number; dmg: number; potions: number; xp: number; attrs: Attributes };
export type SaveSlot = {
  world: WorldProgress;
  version: 1;
  id: SlotId;
  character: "Malik";
  createdAt: string;
  lastPlayed: string;
  playSeconds: number;
  unlocked: number;
  level: number;
  completed: boolean;
  introCompleted: boolean;
  progress: GameProgress;
  /** Chosen when the journey starts and never changed afterwards. */
  difficulty: Difficulty;
};

export const DEFAULT_PROGRESS: GameProgress = { coins: 0, maxHp: 100, dmg: 1, potions: 0, xp: 0, attrs: noAttributes() };
const key = (id: SlotId) => `ecee-slot-${id}`;
const finite = (value: unknown, fallback: number) => typeof value === "number" && Number.isFinite(value) ? value : fallback;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Journeys saved before the choice existed keep what the player had picked in the options. */
function legacyDifficulty(storage: Storage): Difficulty {
  try {
    const index = (JSON.parse(storage.getItem("ecee-opts") ?? "{}") as { diff?: number }).diff;
    return DIFFICULTY_IDS[index ?? 1] ?? "normal";
  } catch {
    return "normal";
  }
}

export function createSlot(id: SlotId, now = new Date(), difficulty: Difficulty = "normal"): SaveSlot {
  const stamp = now.toISOString();
  return {
    world: newWorld(), version: 1, id, character: "Malik", createdAt: stamp, lastPlayed: stamp,
    playSeconds: 0, unlocked: 1, level: 0, completed: false, introCompleted: false, progress: { ...DEFAULT_PROGRESS }, difficulty,
  };
}

export function readSlot(id: SlotId, storage: Storage = localStorage): SaveSlot | null {
  try {
    const raw = storage.getItem(key(id));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SaveSlot>;
    if (value.version !== 1 || value.character !== "Malik") return null;
    const p = value.progress ?? DEFAULT_PROGRESS;
    return {
      world: readWorld(value.world, value.unlocked),
      version: 1, id, character: "Malik",
      createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date(0).toISOString(),
      lastPlayed: typeof value.lastPlayed === "string" ? value.lastPlayed : new Date(0).toISOString(),
      playSeconds: Math.max(0, finite(value.playSeconds, 0)),
      unlocked: Math.round(clamp(finite(value.unlocked, 1), 1, LEVELS.length)),
      level: Math.round(clamp(finite(value.level, 0), 0, LEVELS.length - 1)),
      completed: value.completed === true,
      difficulty: isDifficulty(value.difficulty) ? value.difficulty : legacyDifficulty(storage),
      introCompleted: value.introCompleted !== false,
      progress: {
        coins: Math.max(0, Math.round(finite(p.coins, 0))),
        maxHp: Math.max(100, finite(p.maxHp, 100)),
        dmg: Math.max(1, finite(p.dmg, 1)),
        potions: Math.max(0, Math.round(finite(p.potions, 0))),
        xp: Math.round(clamp(finite(p.xp, 0), 0, MAX_XP)),
        attrs: readAttributes(p.attrs),
      },
    };
  } catch {
    return null;
  }
}

export function writeSlot(save: SaveSlot, storage: Storage = localStorage) {
  storage.setItem(key(save.id), JSON.stringify(save));
  return save;
}

export function readSlots(storage: Storage = localStorage): (SaveSlot | null)[] {
  return SLOT_IDS.map((id) => readSlot(id, storage));
}

export function patchSlot(id: SlotId, patch: Partial<Omit<SaveSlot, "id" | "version" | "difficulty">>, storage: Storage = localStorage) {
  const current = readSlot(id, storage);
  if (!current) return null;
  return writeSlot({ ...current, ...patch, id, version: 1, difficulty: current.difficulty }, storage);
}

export function deleteSlot(id: SlotId, storage: Storage = localStorage) {
  storage.removeItem(key(id));
}

export function progressPercent(save: SaveSlot) {
  return save.completed ? 100 : Math.round(((save.unlocked - 1) / LEVELS.length) * 100);
}

export function latestSlot(storage: Storage = localStorage): SaveSlot | null {
  return readSlots(storage).filter((save): save is SaveSlot => save !== null)
    .sort((a, b) => Date.parse(b.lastPlayed) - Date.parse(a.lastPlayed))[0] ?? null;
}

/** Recovers the original single save into slot 1 without erasing the legacy keys. */
export function migrateLegacySlot(storage: Storage = localStorage, now = new Date()) {
  if (readSlots(storage).some(Boolean)) return;
  const legacyLevel = storage.getItem("ecee-save");
  const legacyProgress = storage.getItem("ecee-progress");
  if (!legacyLevel && !legacyProgress) return;
  const save = createSlot(1, now, legacyDifficulty(storage));
  save.introCompleted = true;
  save.unlocked = Math.round(clamp(finite(Number(legacyLevel), 1), 1, LEVELS.length));
  save.level = save.unlocked - 1;
  try {
    const p = JSON.parse(legacyProgress ?? "{}") as Partial<GameProgress>;
    save.progress = {
      coins: Math.max(0, Math.round(finite(p.coins, 0))),
      maxHp: Math.max(100, finite(p.maxHp, 100)),
      dmg: Math.max(1, finite(p.dmg, 1)),
      potions: Math.max(0, Math.round(p.potions ?? 0)),
      xp: 0,
      attrs: noAttributes(),
    };
  } catch { /* A damaged legacy upgrade entry must not block the recovered level. */ }
  save.world = readWorld(undefined, save.unlocked);
  writeSlot(save, storage);
}

export function formatPlayTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, "0")}min` : `${minutes}min`;
}
