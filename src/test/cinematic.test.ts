import { describe, expect, it } from "vitest";
import { advanceCinematic, INITIAL_CINEMATIC, skipCinematic } from "@/game/cinematic";
import { createSlot, patchSlot, readSlot, writeSlot } from "@/game/saves";
import { noAttributes } from "@/game/attributes";

describe("cinematic progression", () => {
  it("reveals a partial dialogue before advancing it", () => {
    const revealed = advanceCinematic(INITIAL_CINEMATIC, [2, 1, 1, 1]);
    expect(revealed).toEqual({ scene: 0, line: 0, revealed: true, finished: false });
    expect(advanceCinematic(revealed, [2, 1, 1, 1])).toEqual({ scene: 0, line: 1, revealed: false, finished: false });
  });
  it("advances through four scenes and finishes only after the final line", () => {
    let state = { ...INITIAL_CINEMATIC };
    for (let i = 0; i < 6; i += 1) state = advanceCinematic(state, [1, 1, 1, 1]);
    expect(state).toEqual({ scene: 3, line: 0, revealed: false, finished: false });
    state = advanceCinematic(advanceCinematic(state, [1, 1, 1, 1]), [1, 1, 1, 1]);
    expect(state.finished).toBe(true);
    expect(advanceCinematic(state, [1, 1, 1, 1])).toBe(state);
  });
  it("allows skipping immediately without advancing further", () => {
    const state = skipCinematic(INITIAL_CINEMATIC);
    expect(state.finished).toBe(true);
    expect(advanceCinematic(state, [1, 1, 1, 1])).toBe(state);
  });
  it("stores intro completion only in the selected journey", () => {
    localStorage.clear();
    writeSlot(createSlot(1)); writeSlot(createSlot(2));
    patchSlot(1, { introCompleted: true });
    expect(readSlot(1)?.introCompleted).toBe(true);
    expect(readSlot(2)?.introCompleted).toBe(false);
    expect(readSlot(1)?.level).toBe(0);
    expect(readSlot(1)?.progress).toEqual({ coins: 0, maxHp: 100, dmg: 1, potions: 0, xp: 0, attrs: noAttributes() });
  });
});