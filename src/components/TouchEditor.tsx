import { useEffect, useRef, useState } from "react";
import { ACTIONS, defaultTouch, OPACITY_MIN, PAD_MAX, PAD_MIN, type Action, type Pad, type TouchLayout } from "@/game/controls";
import { HUD_HEIGHT, PAD_CSS, padStyle, useLandscape } from "@/components/TouchPads";

const BTN = "border-2 border-primary bg-card px-3 py-2 font-pixel text-[9px] text-foreground hover:bg-primary hover:text-primary-foreground";
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Where a button's center really lands on an area of this size (same limits as `padStyle`). */
function center(p: Pad, w: number, h: number) {
  const fromSide = clamp(p.dx, p.size / 2, w - p.size / 2);
  const fromBottom = clamp(p.dy, p.size / 2, h - HUD_HEIGHT - p.size / 2);
  return { x: p.side === "left" ? fromSide : w - fromSide, y: h - fromBottom };
}

function overlapping(layout: TouchLayout, w: number, h: number) {
  const hit = new Set<Action>();
  ACTIONS.forEach(({ id: a }, i) => ACTIONS.slice(i + 1).forEach(({ id: b }) => {
    const p = center(layout.pads[a], w, h), q = center(layout.pads[b], w, h);
    if (Math.hypot(p.x - q.x, p.y - q.y) < (layout.pads[a].size + layout.pads[b].size) / 2 - 2) { hit.add(a); hit.add(b); }
  }));
  return hit;
}

/** Full-screen editor: drag each button where the thumb wants it, then set its size. */
export function TouchEditor({ initial, onSave, onCancel }: { initial: TouchLayout | null; onSave: (layout: TouchLayout | null) => void; onCancel: () => void }) {
  const landscape = useLandscape();
  // null = the original layout; it only becomes a custom one after the first change
  const [custom, setCustom] = useState<TouchLayout | null>(initial);
  const layout = custom ?? defaultTouch(landscape);
  const [selected, setSelected] = useState<Action>("atk");
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const area = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: Action; pointer: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const measure = () => { if (area.current) setSize({ w: area.current.clientWidth, h: area.current.clientHeight }); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const change = (id: Action, patch: Partial<Pad>) => setCustom((current) => {
    const base = current ?? defaultTouch(landscape);
    return { ...base, pads: { ...base.pads, [id]: { ...base.pads[id], ...patch } } };
  });
  const resizeAll = (delta: number) => setCustom((current) => {
    const base = current ?? defaultTouch(landscape);
    return { ...base, pads: Object.fromEntries(ACTIONS.map(({ id }) => [id, { ...base.pads[id], size: clamp(base.pads[id].size + delta, PAD_MIN, PAD_MAX) }])) as TouchLayout["pads"] };
  });

  const down = (id: Action) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setSelected(id);
    if (grab.current) return; // one button at a time
    const rect = e.currentTarget.getBoundingClientRect();
    grab.current = { id, pointer: e.pointerId, x: e.clientX - (rect.left + rect.width / 2), y: e.clientY - (rect.top + rect.height / 2) };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g || g.pointer !== e.pointerId || !area.current) return;
    const rect = area.current.getBoundingClientRect();
    const half = layout.pads[g.id].size / 2;
    const x = clamp(e.clientX - g.x - rect.left, half, rect.width - half);
    const y = clamp(e.clientY - g.y - rect.top, HUD_HEIGHT + half, rect.height - half);
    const side = x < rect.width / 2 ? "left" : "right";
    setDragging(true);
    change(g.id, { side, dx: Math.round(side === "left" ? x : rect.width - x), dy: Math.round(rect.height - y) });
  };
  const up = (e: React.PointerEvent) => {
    if (grab.current?.pointer !== e.pointerId) return;
    grab.current = null;
    setDragging(false);
  };

  const clashes = overlapping(layout, size.w, size.h);
  const info = ACTIONS.find((a) => a.id === selected)!;

  return (
    <div role="dialog" aria-label="Ajustar botões" className="absolute inset-0 z-40 select-none overflow-hidden bg-background">
      <style>{PAD_CSS}</style>
      <div className="absolute left-1/2 top-2 flex max-h-[calc(100%-1rem)] w-[min(94%,26rem)] -translate-x-1/2 flex-col gap-2 overflow-y-auto border-2 border-primary bg-card p-3 text-center" style={{ opacity: dragging ? 0.25 : 1 }}>
        <p className="font-pixel text-[9px] text-primary">ARRASTE OS BOTÕES</p>
        <label className="flex items-center gap-2 font-pixel text-[8px]">
          <span className="w-28 text-left">TAMANHO {info.pad}</span>
          <input type="range" min={PAD_MIN} max={PAD_MAX} step={2} value={layout.pads[selected].size} onChange={(e) => change(selected, { size: Number(e.target.value) })} className="min-w-0 flex-1 accent-primary" />
        </label>
        <label className="flex items-center gap-2 font-pixel text-[8px]">
          <span className="w-28 text-left">VISIBILIDADE {Math.round(layout.opacity * 100)}%</span>
          <input type="range" min={OPACITY_MIN} max={1} step={0.05} value={layout.opacity} onChange={(e) => setCustom({ ...layout, opacity: Number(e.target.value) })} className="min-w-0 flex-1 accent-primary" />
        </label>
        <div className="flex items-center justify-center gap-2 font-pixel text-[8px]">
          <span>TODOS</span>
          <button className={BTN} aria-label="Diminuir todos" onClick={() => resizeAll(-4)}>−</button>
          <button className={BTN} aria-label="Aumentar todos" onClick={() => resizeAll(4)}>+</button>
          <button className={BTN} onClick={() => setCustom(null)}>PADRÃO</button>
        </div>
        {clashes.size > 0 && <p role="status" className="text-xs text-destructive">Há botões um em cima do outro.</p>}
        {!landscape && <p className="text-xs text-muted-foreground">Deite o celular para ajustar do jeito que vai jogar.</p>}
        <div className="flex justify-center gap-3">
          <button className={BTN} onClick={onCancel}>CANCELAR</button>
          <button className={`${BTN} bg-primary text-primary-foreground`} onClick={() => onSave(custom)}>SALVAR</button>
        </div>
      </div>
      <div ref={area} className="pad-area" style={{ zIndex: 10 }}>
        {ACTIONS.map(({ id, pad }) => (
          <button key={id} data-pad={id} aria-label={`Botão ${pad}`} aria-pressed={selected === id} className="pad cursor-move"
            onPointerDown={down(id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
            style={{
              ...padStyle(layout.pads[id], Math.max(layout.opacity, selected === id ? 0.9 : OPACITY_MIN)),
              ...(clashes.has(id) ? { borderColor: "var(--destructive)" } : {}),
              ...(selected === id ? { outline: "3px dashed var(--foreground)", outlineOffset: 2 } : {}),
            }}>{pad}</button>
        ))}
      </div>
    </div>
  );
}
