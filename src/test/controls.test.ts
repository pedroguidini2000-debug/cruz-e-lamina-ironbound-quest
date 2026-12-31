import { beforeEach, describe, expect, it } from "vitest";
import { actionFor, assignKey, DEFAULT_KEYS, keyProblem, loadControls, removeKey, saveControls } from "@/game/controls";

describe("controls", () => {
  beforeEach(() => localStorage.clear());

  it("starts with the original keys and layout", () => {
    expect(loadControls()).toEqual({ keys: DEFAULT_KEYS, touch: null });
  });

  it("swaps keys instead of giving one key two jobs", () => {
    const { keys } = assignKey(DEFAULT_KEYS, "atk", 0, "KeyK");
    expect(keys.atk).toEqual(["KeyK"]);
    expect(keys.heavy).toEqual(["KeyJ"]);
  });

  it("never leaves an action without a key", () => {
    expect(assignKey(DEFAULT_KEYS, "atk", 1, "KeyK").keys).toEqual(DEFAULT_KEYS);
    expect(removeKey(DEFAULT_KEYS, "atk", 0)).toEqual(DEFAULT_KEYS);
  });

  it("keeps pause and browser keys out", () => {
    for (const code of ["Escape", "KeyP", "ControlLeft", "Tab", "F5"]) expect(keyProblem(code)).not.toBeNull();
    expect(keyProblem("KeyZ")).toBeNull();
  });

  it("remembers the choice and ignores damaged data", () => {
    saveControls({ keys: assignKey(DEFAULT_KEYS, "atk", 0, "KeyZ").keys, touch: null });
    expect(actionFor(loadControls().keys, "KeyZ")).toBe("atk");
    localStorage.setItem("ecee-controls", "{broken");
    expect(loadControls().keys).toEqual(DEFAULT_KEYS);
  });
});
