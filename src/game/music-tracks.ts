/**
 * Soundtrack files and where each one plays. "trim" evens out the loudness between the
 * recordings (they were mastered at slightly different levels).
 */
import main from "../../trilhas sonoras/Trilha principal (2).mp3?url";
import boss from "../../trilhas sonoras/Trilha dos bosses.mp3?url";
import childhood from "../../trilhas sonoras/Lembanças Perdidas.mp3?url";
import interrogation from "../../trilhas sonoras/Sombra do Oriente.mp3?url";
import betrayal from "../../trilhas sonoras/A Promessa Quebrada.mp3?url";
import type { MusicMood } from "./cinematic-score";

export const MUSIC_TRACKS: Record<MusicMood, { url: string; trim: number }> = {
  game: { url: main, trim: 0.79 },
  boss: { url: boss, trim: 0.89 },
  childhood: { url: childhood, trim: 0.95 },
  interrogation: { url: interrogation, trim: 0.87 },
  betrayal: { url: betrayal, trim: 0.99 },
};
