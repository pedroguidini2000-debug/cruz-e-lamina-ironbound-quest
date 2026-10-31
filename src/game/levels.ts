import bgWalls from "@/assets/bg-walls.jpg";
import bgMarket from "@/assets/bg-market.jpg";
import bgValley from "@/assets/bg-valley.jpg";

export type EnemyKind = "soldier" | "archer" | "templar" | "heavy" | "order";

export interface Wave {
  at: number; // player x that triggers the wave
  enemies: EnemyKind[];
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  bg: string;
  length: number;
  tint: string; // ground tint
  platforms: { x: number; y: number; w: number }[];
  waves: Wave[];
  boss?: boolean;
  intro: string;
}

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: "As Muralhas em Chamas",
    subtitle: "Fase 1",
    bg: bgWalls,
    length: 2600,
    tint: "#3a2a24",
    intro: "As muralhas de Al-Qadir ardem. Os cruzados romperam o portão leste. Malik ergue sua cimitarra.",
    platforms: [
      { x: 520, y: 180, w: 90 },
      { x: 680, y: 150, w: 80 },
      { x: 1250, y: 175, w: 120 },
      { x: 1900, y: 170, w: 100 },
    ],
    waves: [
      { at: 300, enemies: ["soldier", "soldier"] },
      { at: 900, enemies: ["soldier", "archer", "soldier"] },
      { at: 1500, enemies: ["templar", "soldier", "archer"] },
      { at: 2200, enemies: ["heavy", "soldier", "soldier"] },
    ],
  },
  {
    id: 2,
    name: "O Mercado Incendiado",
    subtitle: "Fase 2",
    bg: bgMarket,
    length: 3000,
    tint: "#3b2a1c",
    intro: "O grande bazar virou cinzas. Entre as tendas em chamas, os templários caçam os sobreviventes.",
    platforms: [
      { x: 420, y: 175, w: 110 },
      { x: 1000, y: 165, w: 90 },
      { x: 1140, y: 135, w: 80 },
      { x: 1750, y: 175, w: 130 },
      { x: 2400, y: 160, w: 100 },
    ],
    waves: [
      { at: 300, enemies: ["soldier", "archer", "soldier"] },
      { at: 900, enemies: ["templar", "templar"] },
      { at: 1500, enemies: ["archer", "archer", "soldier", "heavy"] },
      { at: 2100, enemies: ["templar", "soldier", "soldier", "archer"] },
      { at: 2650, enemies: ["order", "templar"] },
    ],
  },
  {
    id: 3,
    name: "O Vale dos Mortos",
    subtitle: "Fase 3",
    bg: bgValley,
    length: 2900,
    tint: "#2a2226",
    boss: true,
    intro: "No vale onde repousam os caídos, espera o executor das cruzadas: O Carrasco de Ferro.",
    platforms: [
      { x: 600, y: 170, w: 100 },
      { x: 1300, y: 160, w: 110 },
      { x: 2580, y: 165, w: 70 },
      { x: 2850, y: 165, w: 70 },
    ],
    waves: [
      { at: 300, enemies: ["templar", "archer", "soldier"] },
      { at: 1000, enemies: ["heavy", "archer", "archer"] },
      { at: 1700, enemies: ["order", "templar", "soldier"] },
    ],
  },
];
