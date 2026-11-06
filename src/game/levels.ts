import bgWalls from "@/assets/bg-walls.jpg";
import bgMarket from "@/assets/bg-market.jpg";
import bgValley from "@/assets/bg-valley.jpg";
import bgCamp from "@/assets/bg-camp.jpg";
import bgFortress from "@/assets/bg-fortress.jpg";
import bgHarbor from "@/assets/bg-harbor.jpg";

export type EnemyKind = "soldier" | "archer" | "templar" | "heavy" | "order" | "paladin" | "bishop";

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
  bossName?: string;
  bossTint?: number;
  intro: string;
  act: 1 | 2;
  /** silhouette style for parallax buildings */
  skyline: "city" | "camp" | "fortress" | "harbor";
  crates: number[];
  houses: number[];
  merchant?: number;
}

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    act: 1, skyline: "city", crates: [420, 800, 1150, 1700, 2050], houses: [1050], merchant: 1800,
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
      { x: 2010, y: 140, w: 60 },
      { x: 2090, y: 110, w: 50 },
      { x: 1080, y: 150, w: 60 },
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
    act: 1, skyline: "city", crates: [380, 760, 1300, 1650, 2300, 2550], houses: [600, 2000], merchant: 1400,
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
      { x: 1250, y: 105, w: 60 },
      { x: 1350, y: 80, w: 50 },
      { x: 2520, y: 130, w: 70 },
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
    act: 1, skyline: "fortress", crates: [500, 900, 1450, 2000], houses: [1150], merchant: 2050, bossName: "O CARRASCO DE FERRO",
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
      { x: 720, y: 140, w: 60 },
      { x: 820, y: 112, w: 60 },
      { x: 1430, y: 130, w: 70 },
    ],
    waves: [
      { at: 300, enemies: ["templar", "archer", "soldier"] },
      { at: 1000, enemies: ["heavy", "archer", "archer"] },
      { at: 1700, enemies: ["order", "templar", "soldier"] },
    ],
  },
  {
    id: 4,
    act: 2, skyline: "camp",
    name: "O Acampamento de Cerco",
    subtitle: "Ato II · Fase 4",
    bg: bgCamp,
    length: 3200,
    tint: "#33261c",
    intro: "1291. Malik cruza as linhas inimigas diante de Acre. Catapultas rugem e as tendas guardam segredos de guerra.",
    crates: [350, 700, 1000, 1500, 1900, 2400, 2800],
    houses: [850, 2200],
    merchant: 1650,
    platforms: [
      { x: 450, y: 180, w: 80 }, { x: 560, y: 150, w: 70 }, { x: 660, y: 120, w: 70 },
      { x: 1200, y: 170, w: 100 }, { x: 1340, y: 140, w: 60 },
      { x: 2000, y: 175, w: 90 }, { x: 2120, y: 145, w: 70 }, { x: 2230, y: 115, w: 60 },
      { x: 2650, y: 165, w: 110 },
    ],
    waves: [
      { at: 300, enemies: ["soldier", "bishop", "soldier"] },
      { at: 950, enemies: ["paladin", "bishop", "templar"] },
      { at: 1550, enemies: ["paladin", "soldier", "soldier", "bishop"] },
      { at: 2300, enemies: ["paladin", "paladin", "heavy"] },
      { at: 2900, enemies: ["order", "bishop", "bishop"] },
    ],
  },
  {
    id: 5,
    act: 2, skyline: "fortress",
    name: "As Torres de Acre",
    subtitle: "Ato II · Fase 5",
    bg: bgFortress,
    length: 3300,
    tint: "#24232c",
    intro: "Sob a lua, as muralhas de Acre racham. Malik escala torres em ruínas enquanto os cavaleiros da Ordem defendem cada degrau.",
    crates: [400, 820, 1300, 1750, 2350, 2900],
    houses: [1100, 2600],
    merchant: 2000,
    platforms: [
      { x: 380, y: 175, w: 70 }, { x: 480, y: 145, w: 60 }, { x: 570, y: 115, w: 60 }, { x: 660, y: 85, w: 80 },
      { x: 1350, y: 170, w: 90 }, { x: 1470, y: 140, w: 60 },
      { x: 2100, y: 165, w: 80 }, { x: 2210, y: 130, w: 60 }, { x: 2310, y: 100, w: 60 },
      { x: 2750, y: 160, w: 120 },
    ],
    waves: [
      { at: 300, enemies: ["paladin", "bishop", "soldier"] },
      { at: 900, enemies: ["heavy", "paladin", "bishop"] },
      { at: 1600, enemies: ["order", "paladin", "bishop", "templar"] },
      { at: 2400, enemies: ["paladin", "paladin", "bishop"] },
      { at: 3000, enemies: ["heavy", "paladin", "paladin", "bishop"] },
    ],
  },
  {
    id: 6,
    act: 2, skyline: "harbor",
    name: "O Porto em Chamas",
    subtitle: "Ato II · Fase 6",
    bg: bgHarbor,
    length: 3100,
    tint: "#2c2020",
    boss: true,
    bossName: "O GRÃO-MESTRE DA ORDEM",
    bossTint: 0xb8c8ff,
    intro: "No cais de Acre, os últimos navios fogem. Diante deles, o Grão-Mestre da Ordem ergue seu machado. É a batalha final do Ato II.",
    crates: [450, 900, 1350, 1800, 2200],
    houses: [1150],
    merchant: 2150,
    platforms: [
      { x: 550, y: 175, w: 90 }, { x: 670, y: 145, w: 60 },
      { x: 1250, y: 165, w: 100 }, { x: 1380, y: 135, w: 60 }, { x: 1480, y: 105, w: 60 },
      { x: 2780, y: 165, w: 70 }, { x: 3000, y: 165, w: 70 },
    ],
    waves: [
      { at: 300, enemies: ["order", "bishop", "paladin"] },
      { at: 1000, enemies: ["heavy", "paladin", "bishop", "bishop"] },
      { at: 1700, enemies: ["order", "paladin", "paladin"] },
      { at: 2300, enemies: ["paladin", "paladin", "bishop"] },
    ],
  },
];
