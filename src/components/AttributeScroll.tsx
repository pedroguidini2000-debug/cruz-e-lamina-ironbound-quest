import { useEffect, useRef, useState } from "react";
import { ATTRIBUTE_IDS, ATTRIBUTES, MAX_RANK, type AttributeId, type Attributes } from "@/game/attributes";

/** Time the parchment takes to unroll / roll back up, in milliseconds. */
export const UNROLL_MS = 1600;
const ROLL_MS = 600;

const CSS = `
@keyframes scroll-open { from { grid-template-rows: 0fr } to { grid-template-rows: 1fr } }
@keyframes scroll-close { from { grid-template-rows: 1fr } to { grid-template-rows: 0fr } }
@keyframes scroll-veil { from { opacity: 0 } }
@keyframes scroll-ink { from { opacity: 0 } }
@keyframes scroll-seal { 0% { transform: scale(2.2); opacity: 0 } 60% { transform: scale(.92); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
.scroll-roller { position: relative; height: 16px; width: 100%; border-radius: 8px; z-index: 1;
  background: linear-gradient(#8a5a2b, #e9cf94 28%, #c79f63 55%, #6b421d); box-shadow: 0 3px 6px rgb(0 0 0 / .55); }
.scroll-roller::before, .scroll-roller::after { content: ""; position: absolute; top: -3px; width: 12px; height: 22px; border-radius: 4px;
  background: linear-gradient(90deg, #3b2008, #a8702f 45%, #3b2008); }
.scroll-roller::before { left: -10px } .scroll-roller::after { right: -10px }
.scroll-paper { color: #3b2008;
  background: radial-gradient(ellipse at center, #f3e2b4 45%, #dcc084 82%, #b8955a 100%);
  box-shadow: inset 10px 0 14px -10px #5a3a16, inset -10px 0 14px -10px #5a3a16; }
.scroll-card { border: 2px solid #8a6534; background: rgb(255 248 224 / .45); transition: transform .12s, background .12s, box-shadow .12s; }
.scroll-card:enabled:hover { background: rgb(255 250 232 / .85); }
.scroll-card[aria-pressed="true"] { border-color: #7a1f14; background: #fff6da; box-shadow: 0 0 0 2px #7a1f14, 0 3px 8px rgb(60 30 5 / .35); transform: translateY(-1px); }
.scroll-card:disabled[data-full="true"] { opacity: .5; }
.scroll-card:focus-visible, .scroll-confirm:focus-visible { outline: 2px dashed #7a1f14; outline-offset: 3px; }
.scroll-confirm { background: #7a1f14; color: #f8e8bd; border: 2px solid #3f0d07; box-shadow: 0 3px 0 #3f0d07; }
.scroll-confirm:disabled { background: #a8916a; border-color: #8a6534; box-shadow: none; color: #efe0b8; }
/* very short screens (phone on its side with the browser bar): the title gives its room to the list */
@media (max-height: 340px) { .scroll-paper h2 { display: none } }
`;

/** 9x9 pixel icons: "#" is the main colour, "+" the highlight. */
const ICONS: Record<AttributeId, { color: string; light: string; rows: string[] }> = {
  vida: { color: "#a8231a", light: "#f08a72", rows: [".........", ".##...##.", "#++#.####", "#+#######", "#########", ".#######.", "..#####..", "...###...", "....#...."] },
  forca: { color: "#4b5563", light: "#e5e7eb", rows: [".......++", "......++#", ".....++#.", "....++#..", ".#.++#...", "..#+#....", "..##.....", ".#..#....", "#........"] },
  defesa: { color: "#1e4f7a", light: "#7fc0e8", rows: ["#########", "#++++####", "#++++####", "#++++####", "#########", ".#######.", "..#####..", "...###...", "....#...."] },
  folego: { color: "#0e7490", light: "#67e8f9", rows: [".....##..", "....#+#..", "...#+#...", "..#+####.", ".####+#..", "....#+#..", "...#+#...", "...##....", "..#......"] },
  sabedoria: { color: "#5b2a86", light: "#f3e8ff", rows: [".........", "###...###", "#+++#+++#", "#+++#+++#", "#+++#+++#", "#+++#+++#", "#++###++#", "###.#.###", "........."] },
  fortuna: { color: "#a16207", light: "#fde047", rows: ["...###...", ".##+++##.", ".#++#++#.", "#++###++#", "#+++#+++#", "#++###++#", ".#++#++#.", ".##+++##.", "...###..."] },
};

function PixelIcon({ id }: { id: AttributeId }) {
  const { color, light, rows } = ICONS[id];
  return (
    <svg viewBox="0 0 9 9" className="h-6 w-6 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === "+" ? light : color} />))}
    </svg>
  );
}

type Props = {
  level: number;
  attrs: Attributes;
  /** Points still to spend. The scroll rolls up by itself when it reaches zero. */
  points: number;
  onChoose(id: AttributeId): void;
  onClose(): void;
  onRollUp?(): void;
};

export function AttributeScroll({ level, attrs, points, onChoose, onClose, onRollUp }: Props) {
  // nothing can be pressed until the parchment is open, so a button mashed in combat never picks for the player
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<AttributeId | null>(null);
  const [stamped, setStamped] = useState<AttributeId | null>(null);
  const closing = points <= 0;
  const done = useRef({ onClose, onRollUp });
  done.current = { onClose, onRollUp };

  useEffect(() => { const t = window.setTimeout(() => setReady(true), UNROLL_MS); return () => window.clearTimeout(t); }, []);
  useEffect(() => {
    if (!closing) return;
    // a moment to see the seal, then roll up
    const a = window.setTimeout(() => done.current.onRollUp?.(), 550);
    const b = window.setTimeout(() => done.current.onClose(), 550 + ROLL_MS);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [closing]);
  useEffect(() => { if (!stamped || closing) return; const t = window.setTimeout(() => setStamped(null), 700); return () => window.clearTimeout(t); }, [stamped, closing]);

  const usable = ready && !closing && !stamped;
  const confirm = () => {
    if (!usable || !selected) return;
    setStamped(selected);
    setSelected(null);
    onChoose(selected);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const index = selected ? ATTRIBUTE_IDS.indexOf(selected) : -1;
      const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 } as Record<string, number>)[e.code];
      const digit = /^(Digit|Numpad)[1-6]$/.test(e.code) ? Number(e.code.slice(-1)) - 1 : undefined;
      if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); confirm(); return; }
      if (step === undefined && digit === undefined) return;
      e.preventDefault();
      if (!usable) return;
      const next = ATTRIBUTE_IDS[digit ?? (index < 0 ? 0 : (index + step! + ATTRIBUTE_IDS.length) % ATTRIBUTE_IDS.length)];
      if (next && attrs[next] < MAX_RANK) setSelected(next);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Evolução de atributos" className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 px-4 py-2" style={{ animation: "scroll-veil .5s ease-out" }}>
      <style>{CSS}</style>
      <div className="flex w-full max-w-xl flex-col items-center px-2">
        <div className="scroll-roller" />
        <div className="grid w-[95%]" style={{ animation: closing ? `scroll-close ${ROLL_MS}ms ease-in .55s both` : `scroll-open ${UNROLL_MS}ms cubic-bezier(.45,.05,.35,1) both` }}>
          <div className="scroll-paper min-h-0 overflow-hidden">
            <div className="max-h-[calc(100dvh-52px)] overflow-y-auto px-3 py-2 text-center sm:px-6">
              <h2 className="font-pixel text-sm sm:text-base">EVOLUÇÃO</h2>
              <p className="mt-1 text-[11px] font-semibold">
                Nível {level} · {closing ? "Malik está mais forte." : points > 1 ? `escolha um atributo (${points} pontos)` : "escolha um atributo"}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:gap-2" style={{ animation: "scroll-ink .6s ease-out 1s both" }}>
                {ATTRIBUTE_IDS.map((id) => {
                  const info = ATTRIBUTES[id];
                  const rank = attrs[id];
                  const full = rank >= MAX_RANK;
                  return (
                    <button key={id} type="button" className="scroll-card relative flex items-center gap-2 px-2 py-1 text-left" data-full={full}
                      aria-pressed={selected === id} disabled={!usable || full} onClick={() => setSelected(id)}>
                      <PixelIcon id={id} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-pixel text-[8px] leading-relaxed">{info.name}</span>
                        <span className="block text-[10px] font-medium leading-tight">{full ? "no máximo" : info.gain}</span>
                        <span className="mt-0.5 flex gap-0.5" aria-label={`${rank} de ${MAX_RANK} pontos`}>
                          {Array.from({ length: MAX_RANK }, (_, i) => <span key={i} className="h-1.5 w-1.5 border border-[#7a1f14]" style={{ background: i < rank ? "#7a1f14" : "transparent" }} />)}
                        </span>
                      </span>
                      {stamped === id && <span aria-hidden="true" className="absolute right-1 top-1/2 -mt-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#8d1f12] font-pixel text-[9px] text-[#f8e8bd]" style={{ animation: "scroll-seal .4s ease-out both" }}>+1</span>}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 min-h-4 text-[11px] font-semibold" aria-live="polite">
                {selected ? `${ATTRIBUTES[selected].name}: ${ATTRIBUTES[selected].total(attrs[selected])} → ${ATTRIBUTES[selected].total(attrs[selected] + 1)}` : closing || stamped ? "" : "Toque num atributo e depois confirme."}
              </p>
              <button type="button" className="scroll-confirm mb-1 mt-1 min-w-48 px-4 py-2 font-pixel text-[10px]" disabled={!usable || !selected} onClick={confirm}>CONFIRMAR</button>
            </div>
          </div>
        </div>
        <div className="scroll-roller" />
      </div>
    </div>
  );
}
