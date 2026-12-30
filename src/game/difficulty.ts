/**
 * Every difficulty number lives here. Normal is the game's original balance.
 * The attacks are the same on all levels; only their strength and pace change.
 */
export type Difficulty = "easy" | "normal" | "hard";
export const DIFFICULTY_IDS: readonly Difficulty[] = ["easy", "normal", "hard"];

export const DIFFICULTY = {
  easy: {
    label: "FÁCIL", color: "#4ade80", description: "Inimigos mais fracos e lentos. Para curtir a história.",
    enemyHp: 0.65, bossHp: 0.6, damage: 0.5, speed: 0.88, cooldown: 1.45, block: 0.3,
    bossRest: 1.5, bossCombo: 0.35, bossStun: 1.35, healDrop: 0.5,
  },
  normal: {
    label: "NORMAL", color: "#facc15", description: "O desafio equilibrado.",
    enemyHp: 1, bossHp: 1, damage: 1, speed: 1, cooldown: 1, block: 0.55,
    bossRest: 1, bossCombo: 1, bossStun: 1, healDrop: 0.3,
  },
  hard: {
    label: "DIFÍCIL", color: "#f87171", description: "Inimigos resistentes e agressivos. Cada erro custa caro.",
    enemyHp: 1.5, bossHp: 1.6, damage: 1.6, speed: 1.15, cooldown: 0.68, block: 0.7,
    bossRest: 0.65, bossCombo: 1.5, bossStun: 0.75, healDrop: 0.18,
  },
} as const;

export const isDifficulty = (value: unknown): value is Difficulty => DIFFICULTY_IDS.includes(value as Difficulty);
