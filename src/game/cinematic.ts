/** Browser-safe cutscene progression, independent of Phaser and artwork. */
export type Dialogue = { speaker: string; text: string; portrait?: "malikChild" | "dulikChild" | "malik" | "bishop" };
export type CinematicScene = { id: string; title: string; location: string; image: string; alt: string; lines: readonly Dialogue[] };
export type CinematicState = { scene: number; line: number; revealed: boolean; finished: boolean };
export const INITIAL_CINEMATIC: CinematicState = { scene: 0, line: 0, revealed: false, finished: false };

export function advanceCinematic(state: CinematicState, lineCounts: readonly number[]): CinematicState {
  if (state.finished) return state;
  if (!state.revealed) return { ...state, revealed: true };
  if (state.line + 1 < (lineCounts[state.scene] ?? 0)) return { ...state, line: state.line + 1, revealed: false };
  if (state.scene + 1 < lineCounts.length) return { scene: state.scene + 1, line: 0, revealed: false, finished: false };
  return { ...state, finished: true };
}

export function skipCinematic(state: CinematicState): CinematicState {
  return { ...state, finished: true };
}