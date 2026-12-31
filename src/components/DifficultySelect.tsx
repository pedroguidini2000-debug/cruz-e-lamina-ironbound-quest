import { useState } from "react";
import { DIFFICULTY, DIFFICULTY_IDS, type Difficulty } from "@/game/difficulty";

const PURPLE = "#c084fc";
const CSS = `@keyframes lock-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-7px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(2px)} }`;

/** Pixel-art padlock drawn on a 11x13 grid. */
function PixelLock() {
  return (
    <svg aria-hidden="true" viewBox="0 0 11 13" width="22" height="26" shapeRendering="crispEdges">
      <path fill="#1a0b26" d="M3 0h5v1h1v1h1v4h1v7H0V6h1V2h1V1h1z" />
      <path fill="#d8d0e8" d="M3 1h5v1h1v4H7V3H4v3H2V2h1z" />
      <path fill={PURPLE} d="M1 7h9v5H1z" />
      <path fill="#e9d5ff" d="M1 7h9v1H1z" />
      <path fill="#1a0b26" d="M4 8h3v2H6v2H5v-2H4z" />
    </svg>
  );
}

export function DifficultySelect({ onConfirm, onBack }: { onConfirm: (difficulty: Difficulty) => void; onBack: () => void }) {
  const [chosen, setChosen] = useState<Difficulty | null>(null);
  const [refusals, setRefusals] = useState(0);
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-background/95 p-4" style={{ animation: "fx-in .45s both" }}>
      <style>{CSS}</style>
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center gap-3 py-4 [@media(max-height:500px)]:max-w-2xl [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:py-0">
        <h2 className="text-center font-pixel text-lg text-primary sm:text-2xl">DIFICULDADE</h2>
        <div className="grid w-full gap-3 [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-2">
        {DIFFICULTY_IDS.map((id) => {
          const level = DIFFICULTY[id];
          const active = chosen === id;
          return (
            <button key={id} aria-pressed={active} onClick={() => setChosen(id)} className="w-full border-2 px-4 py-3 text-left transition"
              style={{ borderColor: level.color, backgroundColor: active ? `${level.color}33` : "transparent", boxShadow: active ? `0 0 14px ${level.color}88` : "none" }}>
              <span className="block font-pixel text-xs" style={{ color: level.color }}>{active ? "▶ " : ""}{level.label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{level.description}</span>
            </button>
          );
        })}
        <button key={refusals} aria-disabled="true" onClick={() => setRefusals((n) => n + 1)} className="flex w-full items-center justify-between border-2 px-4 py-3 text-left"
          style={{ borderColor: PURPLE, backgroundColor: `${PURPLE}14`, animation: refusals ? "lock-shake .4s" : "none" }}>
          <span>
            <span className="block font-pixel text-xs" style={{ color: PURPLE }}>IMPOSSÍVEL</span>
            <span className="mt-1 block text-xs text-muted-foreground">Bloqueado</span>
          </span>
          <PixelLock />
        </button>
        </div>
        <p role="status" className="min-h-4 text-center text-xs" style={{ color: PURPLE }}>{refusals ? "Você ainda não concluiu o jogo." : ""}</p>
        <p className="text-center text-xs text-muted-foreground">⚠ A dificuldade é permanente: não dá para mudar depois.</p>
        <button disabled={!chosen} onClick={() => chosen && onConfirm(chosen)} className="w-full border-2 border-primary bg-card px-5 py-3 font-pixel text-xs text-foreground transition hover:bg-primary hover:text-primary-foreground disabled:opacity-40">COMEÇAR JORNADA</button>
        <button onClick={onBack} className="p-2 font-pixel text-[9px] text-muted-foreground hover:text-foreground">VOLTAR</button>
      </div>
    </div>
  );
}
