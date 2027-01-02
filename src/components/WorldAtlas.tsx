import { useEffect, useState } from "react";
import map from "@/assets/world-map.png.asset.json";
import { REGIONS, type WorldProgress } from "@/game/world";
import "./world-atlas.css";

export function WorldAtlas({ world, onReveal, onClose, onBack, inGame }: { world: WorldProgress; onReveal: (id: number) => void; onClose: () => void; onBack: () => void; inGame: boolean }) {
  const [selected, setSelected] = useState(world.region);
  const [pending] = useState(() => world.discovered.filter(id => !world.revealed.includes(id)));
  const [animating, setAnimating] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setAnimating(true)); return () => cancelAnimationFrame(id); }, []);
  useEffect(() => {
    // Persist only after the visible reveal; interrupted animations replay on the next opening.
    const timer = window.setTimeout(() => pending.forEach(onReveal), 2300);
    return () => window.clearTimeout(timer);
  }, [pending, onReveal]);
  const region = REGIONS[selected] ?? REGIONS[0];
  return <section className="world-atlas" aria-label="Mapa do mundo">
    <header className="atlas-header"><span className="atlas-kicker">ENTRE A CRUZ E A ESPADA</span><h1>Terras da Nova Ordem</h1><span className="atlas-count">{world.discovered.length} / 7 regiões descobertas</span></header>
    <div className="atlas-art">
      <img src={map.url} alt="Mapa das terras de Malik, do Antigo Vilarejo ao Palácio Principal" width={1364} height={768} fetchPriority="high" />
      <svg className="atlas-clouds" viewBox="0 0 1364 768" aria-hidden="true">
        <defs><filter id="atlas-soft"><feGaussianBlur stdDeviation="7" /></filter><radialGradient id="atlas-fog"><stop offset="0" stopColor="#d7d4e7" /><stop offset=".7" stopColor="#a5a9c5" /><stop offset="1" stopColor="#757d9c" stopOpacity="0" /></radialGradient></defs>
        {REGIONS.map((r, i) => {
          const covered = !world.revealed.includes(i) || pending.includes(i);
          if (!covered) return null;
          const opening = pending.includes(i) && animating;
          return <g key={i} data-testid={`clouds-${i}`} className={opening ? "atlas-fog revealing" : "atlas-fog"} style={{ transformOrigin: `${r.x * 13.64}px ${r.y * 7.68}px` }}>
            <ellipse cx={r.x * 13.64} cy={r.y * 7.68} rx={i === 1 ? 155 : 235} ry={i === 1 ? 130 : 175} fill="url(#atlas-fog)" />
            {Array.from({ length: 13 }, (_, n) => <ellipse key={n} cx={r.x * 13.64 + Math.sin(n * 7.3) * (i === 1 ? 85 : 140)} cy={r.y * 7.68 + Math.cos(n * 4.1) * 90} rx={85 + n % 3 * 12} ry={43 + n % 4 * 7} fill={n % 2 ? "#c4c6da" : "#d8d4e3"} opacity=".92" filter="url(#atlas-soft)" />)}
          </g>;
        })}
      </svg>
      {REGIONS.map((r, i) => world.discovered.includes(i) && <button key={r.name} aria-label={r.name} onClick={() => setSelected(i)} className={`atlas-marker ${i === world.region ? "current" : ""} ${pending.includes(i) ? "new-region" : ""}`} style={{ left: `${r.x}%`, top: `${r.y}%` }}>
        <span className="atlas-name">{r.name}</span><span className="atlas-pin">{world.defeated.includes(i) ? "✓" : i === world.region ? "◆" : "◇"}</span>
        {i === world.region && <span className="atlas-you">MALIK</span>}
      </button>)}
      <span className="atlas-compass" aria-hidden="true">N<br />✥</span>
    </div>
    <footer className="atlas-footer"><div className="atlas-detail"><span className="atlas-kicker">{selected === world.region ? "VOCÊ ESTÁ AQUI" : "REGIÃO DESCOBERTA"}</span><h2>{region.name}</h2><p>{region.boss ? `${region.boss}${world.defeated.includes(selected) ? " · Derrotado" : ""}` : "Travessia · História e exploração"}</p></div>
      <div className="atlas-actions"><button onClick={onClose}>{inGame ? "VOLTAR AO MUNDO" : "CONTINUAR JORNADA"}</button><button onClick={onBack}>MENU PRINCIPAL</button></div>
    </footer>
    <p className="atlas-hint">Explore para afastar as nuvens. Esta primeira parte vai até o Conselheiro, no Deserto de Gaza.</p>
  </section>;
}
