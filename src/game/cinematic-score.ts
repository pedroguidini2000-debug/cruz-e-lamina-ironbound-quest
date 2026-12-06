/** Separate compositions and character timbres for the illustrated prologue. */
export type MusicMood = "game" | "peaceful" | "tense" | "tragic";
export const CINEMATIC_SCORES = {
  peaceful: { beat: .38, bass: 130.81, notes: [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 329.63], wave: "triangle", gain: .12 },
  tense: { beat: .48, bass: 65.41, notes: [130.81, 138.59, 196, 155.56, 130.81, 138.59, 123.47, 130.81], wave: "sine", gain: .09 },
  tragic: { beat: .62, bass: 73.42, notes: [293.66, 261.63, 220, 196, 220, 174.61, 164.81, 146.83], wave: "triangle", gain: .1 },
} as const;
export function cinematicMood(sceneId: string): Exclude<MusicMood, "game"> {
  if (sceneId === "childhood") return "peaceful";
  return sceneId === "gate" ? "tragic" : "tense";
}
export function dialogueFrequency(portrait?: string): number {
  if (portrait === "dulikChild") return 640;
  if (portrait === "malikChild") return 470;
  if (portrait === "bishop") return 145;
  return 235;
}