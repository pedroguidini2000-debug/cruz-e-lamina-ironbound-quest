import { describe, expect, it } from "vitest";
import { cinematicMood, dialogueFrequency } from "@/game/cinematic-score";
import { Sound } from "@/game/audio";

describe("prologue audio rules", () => {
  it("gives each prologue chapter its own soundtrack", () => {
    expect(cinematicMood("childhood")).toBe("childhood");
    expect(cinematicMood("interrogation")).toBe("interrogation");
  });
  it("keeps one piece from the betrayal through the village gate", () => {
    expect(cinematicMood("betrayal")).toBe("betrayal");
    expect(cinematicMood("gate")).toBe("betrayal");
  });
  it("gives children a softer high voice and the bishop a low voice", () => {
    expect(dialogueFrequency("dulikChild")).toBe(640);
    expect(dialogueFrequency("malikChild")).toBe(470);
    expect(dialogueFrequency("bishop")).toBe(145);
    expect(dialogueFrequency("malik")).toBe(235);
  });
  it("does nothing before the first tap unlocks audio", () => {
    const audio = new Sound();
    expect(() => { audio.startMusic("boss"); audio.stopMusic(); }).not.toThrow();
  });
});
