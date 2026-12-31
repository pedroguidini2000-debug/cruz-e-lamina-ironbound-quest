import { useEffect, useState } from "react";
import { ACTIONS, assignKey, DEFAULT_KEYS, keyName, keyProblem, MAX_KEYS, removeKey, type Action, type Controls } from "@/game/controls";
import { TouchEditor } from "@/components/TouchEditor";

const BTN = "border-2 border-primary bg-card px-4 py-2 font-pixel text-[10px] text-foreground hover:bg-primary hover:text-primary-foreground";
const CHIP = "min-h-9 min-w-12 border-2 border-b-4 border-primary px-2 py-1 text-sm font-bold";

export function ControlsMenu({ value, onChange, onClose }: { value: Controls; onChange: (next: Controls) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"keys" | "touch">(() => (window.matchMedia("(pointer: coarse)").matches ? "touch" : "keys"));
  const [waiting, setWaiting] = useState<{ action: Action; slot: number } | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (editing) return;
    const down = (e: KeyboardEvent) => {
      if (!waiting) { if (e.code === "Escape") onClose(); return; }
      e.preventDefault();
      if (e.repeat) return;
      const { action, slot } = waiting;
      if (e.code === "Escape") { setWaiting(null); setNote(""); return; }
      if ((e.code === "Delete" || e.code === "Backspace") && value.keys[action][slot]) {
        onChange({ ...value, keys: removeKey(value.keys, action, slot) });
        setWaiting(null); setNote("");
        return;
      }
      const problem = keyProblem(e.code);
      if (problem) { setNote(problem); return; }
      const result = assignKey(value.keys, action, slot, e.code);
      onChange({ ...value, keys: result.keys });
      setWaiting(null); setNote(result.note);
    };
    // Space and Enter "click" on release: swallow that while a key is being chosen.
    const up = (e: KeyboardEvent) => { if (waiting) e.preventDefault(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [waiting, value, onChange, onClose, editing]);

  if (editing) {
    return <TouchEditor initial={value.touch} onCancel={() => setEditing(false)} onSave={(touch) => { onChange({ ...value, touch }); setEditing(false); setNote("Botões salvos!"); }} />;
  }

  const pick = (action: Action, slot: number) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    setNote("");
    setWaiting({ action, slot });
  };

  return (
    <div role="dialog" aria-label="Controles" className="absolute inset-0 z-30 overflow-y-auto bg-background p-4" style={{ animation: "fx-in .4s both" }}>
      <div className="mx-auto flex min-h-full w-full max-w-lg flex-col items-center justify-center gap-3 py-2">
        <h2 className="font-pixel text-xl text-primary">CONTROLES</h2>
        <div className="flex gap-2" role="tablist">
          {([["keys", "TECLADO"], ["touch", "CELULAR"]] as const).map(([id, name]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setWaiting(null); setNote(""); }}
              className={`${BTN} ${tab === id ? "bg-primary text-primary-foreground" : ""}`}>{name}</button>
          ))}
        </div>

        {tab === "keys" ? (
          <>
            <p className="text-center text-xs text-muted-foreground">Toque numa tecla para trocar, ou em + para adicionar outra.</p>
            <ul className="w-full divide-y divide-border border-2 border-border bg-card/60">
              {ACTIONS.map(({ id, label }) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="text-sm">{label}</span>
                  <span className="flex flex-wrap items-center gap-1">
                    {Array.from({ length: Math.min(MAX_KEYS, value.keys[id].length + 1) }, (_, slot) => {
                      const code = value.keys[id][slot];
                      const active = waiting?.action === id && waiting.slot === slot;
                      return (
                        <button key={slot} data-slot={`${id}-${slot}`} onClick={pick(id, slot)} aria-label={code ? `${label}: ${keyName(code)}` : `${label}: adicionar tecla`}
                          className={`${CHIP} ${active ? "animate-pulse bg-primary text-primary-foreground" : code ? "bg-card" : "border-dashed opacity-60"}`}>
                          {active ? "..." : code ? keyName(code) : "+"}
                        </button>
                      );
                    })}
                  </span>
                </li>
              ))}
            </ul>
            {waiting && (
              <div className="sticky bottom-0 flex w-full flex-col items-center gap-2 border-2 border-primary bg-card p-3 text-center">
                <p className="font-pixel text-[9px] leading-5 text-primary">APERTE A NOVA TECLA</p>
                <p className="text-xs text-muted-foreground">Esc cancela{value.keys[waiting.action][waiting.slot] && value.keys[waiting.action].length > 1 ? " · Delete remove esta tecla" : ""}</p>
                <button className={BTN} onClick={() => { setWaiting(null); setNote(""); }}>CANCELAR</button>
              </div>
            )}
            <p role="status" className="min-h-4 text-center text-xs text-primary">{note}</p>
            <p className="text-center text-xs text-muted-foreground">Esc e P sempre pausam o jogo.</p>
            <button className={BTN} onClick={() => { onChange({ ...value, keys: structuredClone(DEFAULT_KEYS) }); setWaiting(null); setNote("Teclas padrão restauradas."); }}>RESTAURAR PADRÃO</button>
          </>
        ) : (
          <>
            <p className="max-w-sm text-center text-sm text-muted-foreground">Mude os botões de lugar, o tamanho de cada um e o quanto aparecem na tela.</p>
            <button className={BTN} onClick={() => { setNote(""); setEditing(true); }}>AJUSTAR BOTÕES</button>
            <p role="status" className="min-h-4 text-center text-xs text-primary">{note || (value.touch ? "Usando o seu layout." : "Usando o layout padrão.")}</p>
          </>
        )}
        <button className={BTN} onClick={onClose}>VOLTAR</button>
      </div>
    </div>
  );
}
