import { describe, expect, it, vi } from "vitest";
import { cinematicMood, dialogueFrequency } from "@/game/cinematic-score";
import { Sound } from "@/game/audio";

describe("prologue audio rules", () => {
  it("plays peaceful music during the childhood conversation", () => {
    expect(cinematicMood("childhood")).toBe("peaceful");
  });
  it("plays dramatic music during coercion and betrayal", () => {
    expect(cinematicMood("interrogation")).toBe("tense");
    expect(cinematicMood("betrayal")).toBe("tense");
  });
  it("plays a tragic composition at the ruined village", () => {
    expect(cinematicMood("gate")).toBe("tragic");
  });
  it("gives children a softer high voice and the bishop a low voice", () => {
    expect(dialogueFrequency("dulikChild")).toBe(640);
    expect(dialogueFrequency("malikChild")).toBe(470);
    expect(dialogueFrequency("bishop")).toBe(145);
    expect(dialogueFrequency("malik")).toBe(235);
  });
  it("cancels the old score timer when leaving a cutscene", () => {
    vi.useFakeTimers();
    const audio = new Sound();
    const callback = vi.fn();
    audio.musicTimer = window.setInterval(callback, 100);
    audio.stopMusic();
    vi.advanceTimersByTime(500);
    expect(callback).not.toHaveBeenCalled();
    expect(audio.musicTimer).toBeNull();
    vi.useRealTimers();
  });
});