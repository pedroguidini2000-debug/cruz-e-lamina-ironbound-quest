import { beforeEach, describe, expect, it } from "vitest";
import { createSlot, deleteSlot, formatPlayTime, latestSlot, migrateLegacySlot, patchSlot, progressPercent, readSlot, readSlots, writeSlot } from "@/game/saves";
import { noAttributes } from "@/game/attributes";

const NOW = new Date("2026-12-04T01:00:00.000Z");

describe("save slots", () => {
  beforeEach(() => localStorage.clear());

  it("starts with three genuinely empty slots", () => {
    expect(readSlots()).toEqual([null, null, null]);
  });

  it("persists Malik's real level, session, play time and upgrades independently", () => {
    const save = createSlot(1, NOW);
    save.unlocked = 4;
    save.level = 3;
    save.playSeconds = 3725;
    save.progress = { coins: 90, maxHp: 140, dmg: 1.3, potions: 2, xp: 450, attrs: { ...noAttributes(), forca: 2 } };
    writeSlot(save);
    writeSlot(createSlot(3, NOW));

    expect(readSlot(1)).toMatchObject({ character: "Malik", unlocked: 4, level: 3, playSeconds: 3725, progress: save.progress });
    expect(readSlot(2)).toBeNull();
    expect(readSlot(3)?.progress).toEqual({ coins: 0, maxHp: 100, dmg: 1, potions: 0, xp: 0, attrs: noAttributes() });
    expect(formatPlayTime(readSlot(1)!.playSeconds)).toBe("1h 02min");
  });

  it("reports 0% at the beginning, 50% after three completions and 100% only after the finale", () => {
    const save = createSlot(2, NOW);
    expect(progressPercent(save)).toBe(0);
    save.unlocked = 4;
    expect(progressPercent(save)).toBe(50);
    save.unlocked = 6;
    expect(progressPercent(save)).toBe(83);
    save.completed = true;
    expect(progressPercent(save)).toBe(100);
  });

  it("selects the most recently played occupied slot", () => {
    const old = createSlot(1, new Date("2026-12-01T00:00:00Z"));
    const recent = createSlot(3, new Date("2026-12-03T00:00:00Z"));
    writeSlot(old);
    writeSlot(recent);
    expect(latestSlot()?.id).toBe(3);
    deleteSlot(3);
    expect(latestSlot()?.id).toBe(1);
  });

  it("recovers the original unlock and merchant upgrades into slot 1", () => {
    localStorage.setItem("ecee-save", "4");
    localStorage.setItem("ecee-progress", JSON.stringify({ coins: 25, maxHp: 120, dmg: 1.15, potions: 1 }));
    migrateLegacySlot(localStorage, NOW);
    expect(readSlot(1)).toMatchObject({ unlocked: 4, level: 3, progress: { coins: 25, maxHp: 120, dmg: 1.15, potions: 1 } });
    expect(readSlots().slice(1)).toEqual([null, null]);
  });

  it("keeps the difficulty chosen at the start of the journey", () => {
    writeSlot(createSlot(1, NOW, "hard"));
    patchSlot(1, { playSeconds: 5 });
    expect(readSlot(1)?.difficulty).toBe("hard");
  });

  it("updates only the chosen slot", () => {
    writeSlot(createSlot(1, NOW));
    writeSlot(createSlot(2, NOW));
    patchSlot(2, { playSeconds: 60 });
    expect(readSlot(1)?.playSeconds).toBe(0);
    expect(readSlot(2)?.playSeconds).toBe(60);
  });
});
