import { useEffect, useState } from "react";
import map from "@/assets/world-map.png.asset.json";
import { REGIONS, type WorldProgress } from "@/game/world";
import { AtlasClouds } from "./AtlasClouds";
import "./world-atlas.css";
import "./world-atlas-theme.css";

export function WorldAtlas({ world, onReveal, onClose, onBack, inGame }: { world: WorldProgress; onReveal: (id: number) => void; onClose: () => void; onBack: () => void; inGame: boolean }) {
  const [selected, setSelected] = useState(world.region);
  const [pending] = useState(() => world.discovered.filter(id => !world.revealed.includes(id)));
  // fixado na abertura, para a animação não reiniciar quando a descoberta é salva
  const [hidden] = useState(() => REGIONS.map((_, i) => i).filter(i => !world.revealed.includes(i)));
  useEffect(() => {
    // Persist only after the visible reveal; interrupted animations replay on the next opening.
    const timer = window.setTimeout(() => pending.forEach(onReveal), 2300);
    return () => window.clearTimeout(timer);
  }, [pending, onReveal]);
  const region = REGIONS[selected] ?? REGIONS[0];
  return <section className="world-atlas" aria-label="Mapa do mundo">
    <header className="atlas-header"><h1>Terras da Nova Ordem</h1></header>
    <div className="atlas-art">
      <img src={map.url} alt="Mapa das terras de Malik" width={1364} height={768} fetchPriority="high" />
      <AtlasClouds hidden={hidden} opening={pending} />
      {REGIONS.map((r, i) => world.discovered.includes(i) && <button key={r.name} aria-label={r.name} onClick={() => setSelected(i)} className={`atlas-marker ${i === world.region ? "current" : ""} ${pending.includes(i) ? "new-region" : ""}`} style={{ left: `${r.x}%`, top: `${r.y}%` }}>
        <span className="atlas-name">{r.name}</span><span className="atlas-pin">{world.defeated.includes(i) ? "✓" : i === world.region ? "◆" : "◇"}</span>
        {i === world.region && <span className="atlas-you">Malik</span>}
      </button>)}
      <span className="atlas-compass" aria-hidden="true">N<br />✥</span>
    </div>
    <footer className="atlas-footer"><div className="atlas-detail"><h2>{region.name}</h2></div>
      <div className="atlas-actions"><button onClick={onClose}>{inGame ? "Voltar ao mundo" : "Continuar jornada"}</button><button onClick={onBack}>Menu principal</button></div>
    </footer>
  </section>;
}
