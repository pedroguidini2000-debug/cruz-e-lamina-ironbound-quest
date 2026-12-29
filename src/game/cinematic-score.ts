/** Which soundtrack each moment uses, and the character voice timbres of the prologue. */
export type MusicMood = "game" | "boss" | "childhood" | "interrogation" | "betrayal";
export function cinematicMood(sceneId: string): Exclude<MusicMood, "game" | "boss"> {
  if (sceneId === "childhood" || sceneId === "interrogation") return sceneId;
  return "betrayal"; // the betrayal and the village gate share one piece, without restarting
}
export function dialogueFrequency(portrait?: string): number {
  if (portrait === "dulikChild") return 640;
  if (portrait === "malikChild") return 470;
  if (portrait === "bishop") return 145;
  return 235;
}
