import { LEVELS, type LevelDef } from "./levels";

export const REGIONS = [
  { name: "Antigo Vilarejo", boss: "Carrasco da Ordem", x: 14, y: 43, playable: true },
  { name: "Floresta de Ruínas", boss: null, x: 32, y: 48, playable: true },
  { name: "Deserto de Gaza", boss: "O Conselheiro", x: 44, y: 69, playable: true },
  { name: "Montanha Gélida do Norte", boss: null, x: 47, y: 29, playable: false },
  { name: "Batalhão da Nova Ordem", boss: "General Dourado da Ordem", x: 64, y: 35, playable: false },
  { name: "Ponte das Cataratas", boss: null, x: 75, y: 65, playable: false },
  { name: "Palácio Principal", boss: "Bispo da Nova Ordem", x: 88, y: 29, playable: false },
] as const;
export type WorldProgress = { region: number; discovered: number[]; revealed: number[]; defeated: number[]; cleared: number[]; x: number; y: number; hp: number | null };
export type WorldSceneOptions = { x: number; y: number; hp: number | null; cleared: boolean; back: boolean };
export function newWorld(): WorldProgress {
  return { region: 0, discovered: [0], revealed: [0], defeated: [], cleared: [], x: 60, y: 236, hp: null };
}
const ids = (v: unknown, max = 6): number[] => Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= max))] : [];
export function readWorld(value: unknown, unlocked = 1): WorldProgress {
  if (!value || typeof value !== "object") {
    const world = newWorld();
    // Retain old journeys' upgrades and grant only locations their old progress reached.
    if (unlocked >= 4) Object.assign(world, { region: 1, discovered: [0, 1], revealed: [0, 1], defeated: [0], cleared: [0] });
    if (unlocked >= 6) Object.assign(world, { region: 2, discovered: [0, 1, 2], revealed: [0, 1, 2], cleared: [0, 1] });
    return world;
  }
  const v = value as Partial<WorldProgress>;
  const region = Number.isInteger(v.region) && (v.region ?? 0) >= 0 && (v.region ?? 0) <= 2 ? v.region! : 0;
  const discovered = [...new Set([0, region, ...ids(v.discovered, 2)])];
  return { region, discovered, revealed: [...new Set([0, ...ids(v.revealed, 2).filter(n => discovered.includes(n))])],
    defeated: ids(v.defeated, 2).filter(n => n === 0 || n === 2), cleared: ids(v.cleared, 2),
    x: typeof v.x === "number" && Number.isFinite(v.x) ? Math.max(20, Math.min(v.x, regionLevel(region).length - 40)) : 60,
    y: typeof v.y === "number" && Number.isFinite(v.y) ? Math.max(0, Math.min(236, v.y)) : 236,
    hp: typeof v.hp === "number" && Number.isFinite(v.hp) ? Math.max(1, v.hp) : null };
}
export function finishRegion(world: WorldProgress): WorldProgress {
  return { ...world, cleared: [...new Set([...world.cleared, world.region])],
    defeated: REGIONS[world.region]?.boss ? [...new Set([...world.defeated, world.region])] : world.defeated };
}
export function canCross(world: WorldProgress, direction: -1 | 1): boolean {
  const target = world.region + direction;
  return target >= 0 && target <= 2 && (direction === -1 || (world.region === 0 ? world.defeated.includes(0) : world.cleared.includes(world.region)));
}
export function crossRegion(world: WorldProgress, direction: -1 | 1): WorldProgress {
  if (!canCross(world, direction)) return world;
  const region = world.region + direction;
  return { ...world, region, discovered: [...new Set([...world.discovered, region])], x: direction === 1 ? 60 : regionLevel(region).length - 85, y: 236 };
}
export function revealRegion(world: WorldProgress, region: number): WorldProgress {
  if (!world.discovered.includes(region) || world.revealed.includes(region)) return world;
  return { ...world, revealed: [...world.revealed, region] };
}
// A guilhotina e o cepo do pátio de execução são montados sobre as plataformas do fim da fase do Carrasco.
const inYard = (p: { x: number }) => p.x >= 2420;
export function regionLevel(region: number, cleared = false): LevelDef {
  const base = LEVELS[region === 2 ? 5 : region === 1 ? 2 : 0]!;
  const name = REGIONS[region]?.name ?? REGIONS[0].name;
  const platforms = region === 0 ? [...base.platforms, ...LEVELS[2]!.platforms.filter(inYard)]
    : region === 1 ? base.platforms.filter(p => !inYard(p)) : base.platforms;
  const l: LevelDef = { ...base, name, platforms, subtitle: region === 1 ? "Região de transição" : "Território da Nova Ordem", boss: region !== 1 && !cleared,
    waves: cleared ? [] : region === 1 ? base.waves.slice(0, 2) : base.waves,
    length: region === 0 ? 2900 : base.length,
    skyline: region === 0 ? "fortress" : base.skyline,
    bossName: REGIONS[region]?.boss?.toUpperCase() ?? "", intro: region === 0 ? "Malik retorna ao vilarejo cuja localização revelou. O Carrasco da Ordem guarda o caminho." : region === 1 ? "Entre ruínas e árvores, o caminho de Malik segue até Gaza. Explore as casas e encontre o mercador." : "O Deserto de Gaza está sob o domínio do Conselheiro. Atravesse suas defesas e enfrente-o." };
  return l;
}
