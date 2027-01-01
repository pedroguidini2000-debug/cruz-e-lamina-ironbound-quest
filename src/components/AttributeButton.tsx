import { ART } from "./scrollArt";

const CSS = `
.attr-alert { position: absolute; width: 14px; height: 22px; image-rendering: pixelated; pointer-events: none; animation: attr-hop .9s infinite; }
@keyframes attr-hop { 0%, 100% { transform: translateY(0); animation-timing-function: steps(3) } 30% { transform: translateY(-8px); animation-timing-function: steps(3) } 55% { transform: translateY(0) } 68% { transform: translateY(-3px) } 80% { transform: translateY(0) } }
.attr-tip { position: absolute; right: 0; top: calc(100% + 14px); white-space: nowrap; padding: 6px 8px; font-size: 8px; color: #3a1f0a; background: #f4dfa8; box-shadow: 0 -2px #2a1608, 0 2px #2a1608, -2px 0 #2a1608, 2px 0 #2a1608; animation: attr-tip .3s steps(4) both; }
.attr-tip::before { content: ""; position: absolute; right: 12px; bottom: 100%; width: 6px; height: 6px; margin-bottom: 2px; background: #2a1608; }
@keyframes attr-tip { from { opacity: 0; transform: translateY(-6px) } }
@media (prefers-reduced-motion: reduce) { .attr-alert, .attr-tip { animation: none; } }
`;

/** Red "!" that hops while there are points to spend. Put it inside a `relative` parent. */
export function PointsAlert({ className = "-right-2 -top-2" }: { className?: string }) {
  return (
    <>
      <style>{CSS}</style>
      <img src={ART.alert} alt="" className={`attr-alert ${className}`} />
    </>
  );
}

/** The scroll button on the fight screen. `gained` briefly announces new points under it. */
export function AttributeButton({ points, gained, onClick }: { points: number; gained: number | null; onClick(): void }) {
  return (
    <div className="relative">
      <button type="button" className="flex h-full min-h-8 items-center border-2 border-primary bg-card px-2"
        aria-label={points ? `Atributos: ${points} para gastar` : "Atributos"}
        onClick={(e) => { e.currentTarget.blur(); onClick(); }}>
        <img src={ART.scroll} alt="" className="h-6 w-6 [image-rendering:pixelated]" />
      </button>
      {points > 0 && <PointsAlert className="-right-2 top-0.5" />}
      {points > 0 && gained !== null && (
        <span role="status" className="attr-tip pointer-events-none font-pixel">+{gained} {gained > 1 ? "PONTOS" : "PONTO"} DE ATRIBUTO!</span>
      )}
    </div>
  );
}
