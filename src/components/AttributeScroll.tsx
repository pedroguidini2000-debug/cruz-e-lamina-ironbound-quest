import { useEffect, useRef, useState } from "react";
import { ATTRIBUTE_IDS, ATTRIBUTES, LEVELS_PER_POINT, MAX_RANK, type AttributeId, type Attributes } from "@/game/attributes";
import { MAX_LEVEL } from "@/game/xp";
import { ART, ICONS } from "./scrollArt";

const UNROLL_MS = 700;
const ROLL_MS = 320;

const CSS = `
.sc-veil { --px: 3px; position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; padding: 4px; background: rgb(8 3 1 / .78); outline: none; font-family: var(--font-pixel, "Press Start 2P"), monospace; color: #3a1f0a; animation: sc-fade .25s steps(4) both; }
.sc { width: 100%; max-width: 560px; max-height: 100%; display: flex; flex-direction: column; }
.sc-rod { position: relative; z-index: 1; display: flex; flex: none; height: calc(18 * var(--px)); }
.sc-rod i { display: block; background-size: 100% 100%; }
.sc-rod .l, .sc-rod .r { width: calc(14 * var(--px)); flex: none; }
.sc-rod .l { background-image: url("${ART.rodLeft}"); }
.sc-rod .r { background-image: url("${ART.rodRight}"); }
.sc-rod .m { flex: 1; background: url("${ART.rodMiddle}") repeat-x; background-size: calc(16 * var(--px)) 100%; }
.sc-unroll { display: grid; min-height: 0; margin: calc(-3 * var(--px)) calc(11 * var(--px)); animation: sc-open ${UNROLL_MS}ms steps(14) both; }
.sc-unroll[data-closing="true"] { animation: sc-close ${ROLL_MS}ms steps(8) both; }
.sc-clip { min-height: 0; overflow: hidden; display: flex; }
.sc-edge { flex: none; width: calc(8 * var(--px)); background-repeat: repeat-y; background-size: 100% calc(32 * var(--px)); }
.sc-paper { flex: 1; min-width: 0; overflow-y: auto; padding: calc(3 * var(--px) + 8px) 2px calc(3 * var(--px) + 4px); text-align: center;
  background: url("${ART.shade}") repeat-x 0 calc(3 * var(--px)) / calc(2 * var(--px)) calc(5 * var(--px)), url("${ART.paper}") repeat 0 0 / calc(64 * var(--px)) calc(64 * var(--px)); }
.sc-title { display: flex; align-items: center; justify-content: center; gap: 12px; margin: 0; font-size: 14px; line-height: 20px; color: #6d150d; text-shadow: 2px 2px 0 #fff3cc; }
.sc-title img { width: 18px; height: 18px; image-rendering: pixelated; }
.sc-status { margin: 6px 0 0; font-size: 8px; line-height: 14px; }
.sc-status b { display: inline-block; margin-left: 4px; padding: 0 5px; background: #9b1c12; color: #ffe9b0; box-shadow: 0 -2px #9b1c12, 0 2px #3f0703, -2px 0 #9b1c12, 2px 0 #9b1c12; }
.sc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px 10px; margin: 10px 4px 0; }
.sc-card { position: relative; display: flex; align-items: center; gap: 7px; min-height: 44px; padding: 3px 5px; border: 0; border-radius: 0; cursor: pointer; text-align: left; font: inherit; color: inherit; background: #f7e6b8;
  box-shadow: inset 0 -3px #d6b16c, 0 -2px #7c5226, 0 2px #7c5226, -2px 0 #7c5226, 2px 0 #7c5226; }
.sc-card:enabled:hover { background: #fff3cf; }
.sc-card[aria-pressed="true"] { background: #fff8e0; box-shadow: inset 0 -3px #f4c84a, 0 -3px #9b1c12, 0 3px #9b1c12, -3px 0 #9b1c12, 3px 0 #9b1c12; }
.sc-card[data-full="true"] { background: #e6cf98; }
.sc-card > img { flex: none; width: 24px; height: 24px; image-rendering: pixelated; }
.sc-info { display: block; min-width: 0; flex: 1; }
.sc-name, .sc-value { display: block; white-space: nowrap; overflow: hidden; }
.sc-name { font-size: 8px; line-height: 12px; }
.sc-value { font-size: 7px; line-height: 11px; color: #6b461f; }
.sc-pips { display: flex; gap: 4px; margin: 3px 0 2px 2px; }
.sc-pips i { width: 5px; height: 5px; background: #cdae70; box-shadow: 0 0 0 1px #5a3614; }
.sc-pips i[data-on="true"] { background: #c9321f; box-shadow: inset -1px -1px #7d140d, inset 1px 1px #ff9a80, 0 0 0 1px #2a1608; }
.sc-stamp { position: absolute; right: 4px; top: 50%; margin-top: -15px; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #ffe9b0; background: #9b1c12;
  box-shadow: 0 -3px #9b1c12, 0 3px #5e0d0a, -3px 0 #c9321f, 3px 0 #5e0d0a; animation: sc-seal .35s steps(4) both; }
.sc-detail { min-height: 24px; margin: 9px 2px 0; font-size: 7px; line-height: 12px; }
.sc-detail strong { display: block; font-weight: normal; color: #6d150d; }
.sc-actions { display: flex; justify-content: center; gap: 14px; margin-top: 5px; }
.sc-btn { min-width: 118px; padding: 8px 10px; border: 0; border-radius: 0; cursor: pointer; font: inherit; font-size: 9px; color: #3a1f0a; background: #d6b16c;
  box-shadow: inset 0 2px #f4dfa8, inset 0 -3px #b0813f, 0 -2px #2a1608, 0 2px #2a1608, -2px 0 #2a1608, 2px 0 #2a1608; }
.sc-btn[data-main] { color: #ffe9b0; background: #9b1c12; box-shadow: inset 0 2px #d3503a, inset 0 -3px #5e0d0a, 0 -2px #2a1608, 0 2px #2a1608, -2px 0 #2a1608, 2px 0 #2a1608; }
.sc-btn:disabled { cursor: default; color: #7c5a30; background: #d9bd83; box-shadow: 0 -2px #9a7440, 0 2px #9a7440, -2px 0 #9a7440, 2px 0 #9a7440; }
.sc-btn:enabled:active { transform: translateY(2px); }
.sc-card:focus-visible, .sc-btn:focus-visible { outline: 2px dashed #6d150d; outline-offset: 4px; }
@keyframes sc-fade { from { opacity: 0 } }
@keyframes sc-open { from { grid-template-rows: 0fr } to { grid-template-rows: 1fr } }
@keyframes sc-close { from { grid-template-rows: 1fr } to { grid-template-rows: 0fr } }
@keyframes sc-seal { from { transform: scale(2.2); opacity: 0 } }
/* phones: smaller art pixels, so everything fits without scrolling */
@media (max-height: 480px), (max-width: 480px) { .sc-veil { --px: 2px; } }
@media (max-height: 380px) {
  .sc-paper { padding-top: 10px; }
  .sc-title { font-size: 11px; line-height: 14px; }
  .sc-status { margin-top: 2px; }
  .sc-grid { margin-top: 6px; gap: 7px 10px; }
  .sc-card { min-height: 38px; }
  .sc-detail { margin-top: 5px; }
  .sc-actions { margin-top: 2px; }
  .sc-btn { padding: 6px 10px; }
}
@media (max-width: 380px) { .sc-card { gap: 4px; padding: 3px; } .sc-card > img { width: 18px; height: 18px; } .sc-name { font-size: 7px; } .sc-value { font-size: 6px; } }
@media (prefers-reduced-motion: reduce) { .sc-veil, .sc-unroll, .sc-unroll[data-closing="true"], .sc-stamp { animation: none; } }
`;

type Props = {
  level: number;
  attrs: Attributes;
  /** Points still to spend (zero is fine: the scroll also works as a record of Malik's attributes). */
  points: number;
  onChoose(id: AttributeId): void;
  onClose(): void;
  onRollUp?(): void;
};

export function AttributeScroll({ level, attrs, points, onChoose, onClose, onRollUp }: Props) {
  const [selected, setSelected] = useState<AttributeId | null>(null);
  const [stamped, setStamped] = useState<AttributeId | null>(null);
  const [closing, setClosing] = useState(false);
  // a moment before anything can be pressed, so a tap meant for the fight never picks for the player
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onClose);
  done.current = onClose;

  useEffect(() => {
    root.current?.focus();
    const t = window.setTimeout(() => setReady(true), UNROLL_MS);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => { if (!closing) return; const t = window.setTimeout(() => done.current(), ROLL_MS); return () => window.clearTimeout(t); }, [closing]);
  useEffect(() => { if (!stamped) return; const t = window.setTimeout(() => setStamped(null), 650); return () => window.clearTimeout(t); }, [stamped]);

  const usable = ready && !closing && !stamped;
  const canConfirm = usable && points > 0 && !!selected && attrs[selected] < MAX_RANK;
  const confirm = () => {
    if (!canConfirm || !selected) return;
    setStamped(selected);
    setSelected(null);
    onChoose(selected);
  };
  const close = () => {
    if (closing) return;
    setClosing(true);
    onRollUp?.();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyI") { e.preventDefault(); if (!e.repeat) close(); return; }
      if (e.code === "Enter" || e.code === "NumpadEnter") {
        if ((e.target as HTMLElement | null)?.dataset?.["action"] === "close") return; // the focused button handles it
        e.preventDefault();
        if (!e.repeat) confirm();
        return;
      }
      const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 } as Record<string, number>)[e.code];
      const digit = /^(Digit|Numpad)[1-6]$/.test(e.code) ? Number(e.code.slice(-1)) - 1 : undefined;
      if (step === undefined && digit === undefined) return;
      e.preventDefault();
      if (!usable) return;
      const index = selected ? ATTRIBUTE_IDS.indexOf(selected) : -1;
      const next = ATTRIBUTE_IDS[digit ?? (index < 0 ? 0 : (index + step! + ATTRIBUTE_IDS.length) % ATTRIBUTE_IDS.length)];
      if (next) setSelected(next);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const nextPoint = (Math.floor(level / LEVELS_PER_POINT) + 1) * LEVELS_PER_POINT;
  const info = selected ? ATTRIBUTES[selected] : null;
  const rank = selected ? attrs[selected] : 0;
  const rod = <div className="sc-rod" aria-hidden="true"><i className="l" /><i className="m" /><i className="r" /></div>;

  return (
    <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Atributos de Malik" className="sc-veil">
      <style>{CSS}</style>
      <div className="sc">
        {rod}
        <div className="sc-unroll" data-closing={closing}>
          <div className="sc-clip">
            <div className="sc-edge" style={{ backgroundImage: `url("${ART.edgeLeft}")` }} />
            <div className="sc-paper">
              <h2 className="sc-title"><img src={ART.cross} alt="" />ATRIBUTOS<img src={ART.cross} alt="" /></h2>
              <p className="sc-status">
                Nível {level} · {points > 0 ? <>Pontos<b>{points}</b></> : nextPoint <= MAX_LEVEL ? `Próximo ponto: nível ${nextPoint}` : "Todos os pontos usados"}
              </p>
              <div className="sc-grid">
                {ATTRIBUTE_IDS.map((id) => {
                  const a = ATTRIBUTES[id];
                  const r = attrs[id];
                  return (
                    <button key={id} type="button" className="sc-card" data-full={r >= MAX_RANK} aria-pressed={selected === id} disabled={!ready || closing} onClick={() => setSelected(id)}>
                      <img src={ICONS[id]} alt="" />
                      <span className="sc-info">
                        <span className="sc-name">{a.name}</span>
                        <span className="sc-value">{a.total(r)}</span>
                        <span className="sc-pips" role="img" aria-label={`${r} de ${MAX_RANK} pontos`}>
                          {Array.from({ length: MAX_RANK }, (_, i) => <i key={i} data-on={i < r} />)}
                        </span>
                      </span>
                      {stamped === id && <span className="sc-stamp" aria-hidden="true">+1</span>}
                    </button>
                  );
                })}
              </div>
              <p className="sc-detail" aria-live="polite">
                {info ? (
                  <><strong>{info.gain}</strong>{rank >= MAX_RANK ? "Já está no máximo." : `${info.total(rank)} > ${info.total(rank + 1)}`}</>
                ) : points > 0 ? "Escolha um atributo e confirme." : "Toque num atributo para ver o efeito."}
              </p>
              <div className="sc-actions">
                <button type="button" className="sc-btn" data-action="close" onClick={close}>FECHAR</button>
                <button type="button" className="sc-btn" data-main disabled={!canConfirm} onClick={confirm}>CONFIRMAR</button>
              </div>
            </div>
            <div className="sc-edge" style={{ backgroundImage: `url("${ART.edgeRight}")` }} />
          </div>
        </div>
        {rod}
      </div>
    </div>
  );
}
