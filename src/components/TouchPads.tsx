import { useEffect, useState } from "react";
import { ACTIONS, defaultTouch, type Action, type Pad, type TouchLayout } from "@/game/controls";

export const PAD_CSS = `
.pad-area { position: absolute; top: 0; bottom: 0; left: calc(max(12px, env(safe-area-inset-left)) - 12px); right: calc(max(12px, env(safe-area-inset-right)) - 12px); pointer-events: none; z-index: 5; }
.pad { position: absolute; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; border-radius: 9999px; border: 2px solid var(--primary); background: color-mix(in oklab, var(--card) 70%, transparent); color: var(--foreground); font-family: var(--font-pixel); font-size: 10px; }
.pad:active { opacity: 0.95 !important; background: color-mix(in oklab, var(--primary) 45%, transparent); }
.pad-area.play { display: none; }
@media (pointer: coarse), (hover: none) { .pad-area.play { display: block; } }
`;

/** Space kept free at the top of the screen for the health bars and the pause button. */
export const HUD_HEIGHT = 56;

export function padStyle(pad: Pad, opacity: number): React.CSSProperties {
  const x = `clamp(0px, ${pad.dx - pad.size / 2}px, calc(100% - ${pad.size}px))`;
  return {
    width: pad.size, height: pad.size, opacity, fontSize: pad.size < 48 ? 8 : pad.size > 72 ? 13 : 10,
    bottom: `clamp(0px, ${pad.dy - pad.size / 2}px, calc(100% - ${pad.size + HUD_HEIGHT}px))`,
    ...(pad.side === "left" ? { left: x } : { right: x }),
  };
}

export function useLandscape() {
  const [landscape, setLandscape] = useState(() => window.matchMedia("(orientation: landscape)").matches);
  useEffect(() => {
    const query = window.matchMedia("(orientation: landscape)");
    const update = () => setLandscape(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return landscape;
}

/** The buttons used while playing. */
export function TouchPads({ layout, onPress }: { layout: TouchLayout | null; onPress: (action: Action, down: boolean) => void }) {
  const landscape = useLandscape();
  const { pads, opacity } = layout ?? defaultTouch(landscape);
  return (
    <div className="pad-area play">
      {ACTIONS.map(({ id, pad }) => (
        <button key={id} data-pad={id} className="pad" style={padStyle(pads[id], opacity)}
          onPointerDown={(e) => { e.preventDefault(); onPress(id, true); }}
          onPointerUp={() => onPress(id, false)} onPointerCancel={() => onPress(id, false)} onPointerLeave={() => onPress(id, false)}
          onContextMenu={(e) => e.preventDefault()}>{pad}</button>
      ))}
    </div>
  );
}
