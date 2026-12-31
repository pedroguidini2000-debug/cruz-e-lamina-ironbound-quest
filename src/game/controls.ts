/**
 * Player controls: keyboard bindings and the phone button layout.
 * Kept free of React and Phaser so the menu, the game and the tutorial read the same data.
 */
export type Action = "left" | "right" | "jump" | "block" | "atk" | "heavy" | "dash" | "potion" | "interact";

export const ACTIONS: readonly { id: Action; label: string; pad: string }[] = [
  { id: "left", label: "Andar para a esquerda", pad: "◀" },
  { id: "right", label: "Andar para a direita", pad: "▶" },
  { id: "jump", label: "Pular / subir", pad: "PUL" },
  { id: "block", label: "Defender / descer", pad: "▼" },
  { id: "atk", label: "Ataque", pad: "ATK" },
  { id: "heavy", label: "Ataque forte", pad: "FOR" },
  { id: "dash", label: "Esquiva", pad: "ESQ" },
  { id: "potion", label: "Poção", pad: "POÇ" },
  { id: "interact", label: "Interagir", pad: "ENT" },
];

export type Keys = Record<Action, string[]>;
export const MAX_KEYS = 3;
export const DEFAULT_KEYS: Keys = {
  left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], jump: ["KeyW", "ArrowUp", "Space"], block: ["KeyS", "ArrowDown"],
  atk: ["KeyJ"], heavy: ["KeyK"], dash: ["KeyL", "ShiftLeft"], potion: ["KeyQ"], interact: ["KeyE"],
};

/** A button's center, measured from the nearest side and from the bottom, so it follows the thumbs on any screen. */
export type Pad = { side: "left" | "right"; dx: number; dy: number; size: number };
export type TouchLayout = { opacity: number; pads: Record<Action, Pad> };
/** `touch: null` means the original layout, which adapts to the phone's orientation. */
export type Controls = { keys: Keys; touch: TouchLayout | null };

export const PAD_MIN = 36;
export const PAD_MAX = 110;
export const OPACITY_MIN = 0.2;
const STORAGE_KEY = "ecee-controls";

export function defaultTouch(landscape: boolean): TouchLayout {
  const size = landscape ? 50 : 56;
  const step = size + (landscape ? 6 : 8);
  const x = 12 + size / 2;
  const y = (landscape ? 10 : 12) + size / 2;
  const upper = (landscape ? 66 : 84) + size / 2;
  const at = (side: Pad["side"], dx: number, dy: number): Pad => ({ side, dx, dy, size });
  return {
    opacity: landscape ? 0.5 : 1,
    pads: {
      left: at("left", x, y), block: at("left", x + step, y), right: at("left", x + 2 * step, y),
      interact: at("left", x, upper), potion: at("left", x + step, upper),
      atk: at("right", x, y), heavy: at("right", x + step, y), jump: at("right", x, y + step), dash: at("right", x + step, y + step),
    },
  };
}

const NAMES: Record<string, string> = {
  ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "Espaço", Enter: "Enter", Backspace: "Apagar",
  ShiftLeft: "Shift", ShiftRight: "Shift dir.", CapsLock: "Caps", Comma: ",", Period: ".", Semicolon: "Ç / ;",
  Slash: "/", Minus: "-", Equal: "=", Quote: "'", Backquote: "`", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
};

export function keyName(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
}

/** Why a key can't be bound, or null when it can. */
export function keyProblem(code: string): string | null {
  if (code === "Escape" || code === "KeyP") return "Esc e P são reservadas para a pausa.";
  if (/^(Control|Alt|Meta|OS)/.test(code)) return "Ctrl, Alt e a tecla do sistema acionam atalhos do navegador.";
  if (code === "Tab" || code === "" || code === "Unidentified" || /^F\d+$/.test(code)) return "Essa tecla é usada pelo navegador.";
  return null;
}

export function actionFor(keys: Keys, code: string): Action | undefined {
  return ACTIONS.find(({ id }) => keys[id].includes(code))?.id;
}

const copy = (keys: Keys) => Object.fromEntries(ACTIONS.map(({ id }) => [id, [...keys[id]]])) as Keys;
const label = (action: Action) => ACTIONS.find((a) => a.id === action)!.label;

/**
 * Puts `code` in one of the action's slots. A key only ever does one thing: if another action had it,
 * the two swap, and no action is ever left without a key.
 */
export function assignKey(keys: Keys, action: Action, slot: number, code: string): { keys: Keys; note: string } {
  if (keys[action].includes(code)) return { keys, note: keys[action][slot] === code ? "" : "Essa tecla já está nesta ação." };
  const next = copy(keys);
  const old = next[action][slot];
  const owner = actionFor(keys, code);
  let note = "";
  if (owner) {
    if (old !== undefined) {
      next[owner] = next[owner].map((k) => (k === code ? old : k));
      note = `Trocado: "${label(owner)}" agora usa ${keyName(old)}.`;
    } else if (next[owner].length > 1) {
      next[owner] = next[owner].filter((k) => k !== code);
      note = `${keyName(code)} saiu de "${label(owner)}".`;
    } else {
      return { keys, note: `${keyName(code)} é a única tecla de "${label(owner)}".` };
    }
  }
  if (old === undefined) next[action].push(code);
  else next[action][slot] = code;
  return { keys: next, note };
}

export function removeKey(keys: Keys, action: Action, slot: number): Keys {
  if (keys[action].length <= 1) return keys;
  const next = copy(keys);
  next[action].splice(slot, 1);
  return next;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function parseKeys(value: unknown): Keys {
  const source = (value ?? {}) as Partial<Record<Action, unknown>>;
  const used = new Set<string>();
  const keys = {} as Keys;
  for (const { id } of ACTIONS) {
    const list = Array.isArray(source[id]) ? (source[id] as unknown[]) : [];
    keys[id] = list.filter((k): k is string => typeof k === "string" && !keyProblem(k) && !used.has(k) && !!used.add(k)).slice(0, MAX_KEYS);
    if (!keys[id].length) return copy(DEFAULT_KEYS); // damaged data: start over rather than leave an action unusable
  }
  return keys;
}

function parseTouch(value: unknown): TouchLayout | null {
  const source = value as TouchLayout | null | undefined;
  if (!source || !finite(source.opacity) || !source.pads) return null;
  const pads = {} as Record<Action, Pad>;
  for (const { id } of ACTIONS) {
    const p = source.pads[id];
    if (!p || !finite(p.dx) || !finite(p.dy) || !finite(p.size)) return null;
    pads[id] = { side: p.side === "right" ? "right" : "left", dx: Math.max(0, p.dx), dy: Math.max(0, p.dy), size: clamp(p.size, PAD_MIN, PAD_MAX) };
  }
  return { opacity: clamp(source.opacity, OPACITY_MIN, 1), pads };
}

/** The controls in use right now. */
export const controls: Controls = { keys: copy(DEFAULT_KEYS), touch: null };

export function loadControls(storage: Storage = localStorage): Controls {
  let saved: Partial<Controls> = {};
  try { saved = (JSON.parse(storage.getItem(STORAGE_KEY) ?? "null") ?? {}) as Partial<Controls>; } catch { /* keep the defaults */ }
  controls.keys = parseKeys(saved.keys ?? DEFAULT_KEYS);
  controls.touch = parseTouch(saved.touch);
  return { ...controls };
}

export function saveControls(next: Controls, storage: Storage = localStorage) {
  controls.keys = next.keys;
  controls.touch = next.touch;
  try { storage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* private mode: lasts until the page closes */ }
}

/** The keys of an action as text, for hints and the tutorial. */
export function keysText(action: Action, max = 2, separator = "/"): string {
  return controls.keys[action].slice(0, max).map(keyName).join(separator);
}
