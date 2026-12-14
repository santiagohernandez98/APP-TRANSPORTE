import { COLOMBIA_TERMINALS } from '../data/colombiaData';
import { ActiveRoute, OwnedBus, OwnedOffice } from '../types/sim';

export interface GameMission {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  rewardCashCop: number;
  rewardReputation: number;
  completed: boolean;
  claimed: boolean;
}

export interface CompanyRankProgress {
  xp: number;
  level: number;
  rankTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

const RANK_TITLES: Array<{ minLevel: number; title: string }> = [
  { minLevel: 1, title: 'Transportador Local' },
  { minLevel: 2, title: 'Operador Regional' },
  { minLevel: 3, title: 'Línea Intermunicipal' },
  { minLevel: 4, title: 'Consorcio Andino' },
  { minLevel: 6, title: 'Flota Nacional' },
  { minLevel: 8, title: 'Potencia Vial' },
  { minLevel: 10, title: 'Imperio del Transporte' },
];

const CARIBBEAN_TERMINAL_IDS = new Set([
  'cartagena-terminal',
  'barranquilla-terminal',
  'santamarta-terminal',
  'riohacha-terminal',
  'maicao-terminal',
  'valledupar-terminal',
  'monteria-terminal',
  'sincelejo-terminal',
  'tolu-pueblo',
  'covenas-pueblo',
  'galapa-pueblo',
]);

export function computeCompanyProgress(
  routes: ActiveRoute[],
  fleet: OwnedBus[],
  offices: OwnedOffice[],
  reputation: number
): CompanyRankProgress {
  const tripsCompleted = routes.reduce((acc, r) => acc + r.totalTripsCompleted, 0);
  const xp =
    tripsCompleted * 45 +
    routes.length * 50 +
    fleet.length * 40 +
    offices.length * 35 +
    Math.round(reputation * 3);

  const levelStep = 450;
  const level = Math.max(1, Math.min(12, Math.floor(xp / levelStep) + 1));
  const currentLevelXp = (level - 1) * levelStep;
  const nextLevelXp = level * levelStep;
  const progressPct =
    level >= 12 ? 100 : Math.min(100, Math.round(((xp - currentLevelXp) / levelStep) * 100));

  let rankTitle = RANK_TITLES[0].title;
  for (const item of RANK_TITLES) {
    if (level >= item.minLevel) rankTitle = item.title;
  }

  return {
    xp,
    level,
    rankTitle,
    currentLevelXp,
    nextLevelXp,
    progressPct,
  };
}

export function computeGameMissions(
  routes: ActiveRoute[],
  fleet: OwnedBus[],
  offices: OwnedOffice[],
  reputation: number,
  claimedMissionIds: string[] = []
): GameMission[] {
  const claimedSet = new Set(claimedMissionIds);

  const caribbeanRoutesCount = routes.filter(
    (r) => CARIBBEAN_TERMINAL_IDS.has(r.originId) || CARIBBEAN_TERMINAL_IDS.has(r.destId)
  ).length;

  const tripsDone = routes.reduce((acc, r) => acc + r.totalTripsCompleted, 0);
  const distinctOperators = new Set(
    [...routes.map((r) => r.operatorName), ...fleet.map((b) => b.operatorName)].filter(Boolean)
  ).size;
  const workshopOffices = offices.filter((o) => o.hasWorkshopBay).length;
  const targetRegions = new Set(
    offices
      .map((o) => COLOMBIA_TERMINALS.find((t) => t.id === o.terminalId)?.region)
      .filter(Boolean)
  ).size;

  const defs: Array<Omit<GameMission, 'completed' | 'claimed'>> = [
    {
      id: 'mision-caribe',
      title: 'Dominio del Caribe',
      description: 'Opera al menos 6 rutas con destino u origen en la Costa Caribe',
      current: Math.min(6, caribbeanRoutesCount),
      target: 6,
      rewardCashCop: 85000000,
      rewardReputation: 3,
    },
    {
      id: 'mision-flota',
      title: 'Consorcio Multimarcas',
      description: 'Opera con al menos 8 empresas colombianas distintas en tu red',
      current: Math.min(8, distinctOperators),
      target: 8,
      rewardCashCop: 75000000,
      rewardReputation: 3,
    },
    {
      id: 'mision-taquillas',
      title: 'Red Nacional de Taquillas',
      description: 'Mantén presencia operativa en 6 regiones de Colombia',
      current: Math.min(6, targetRegions),
      target: 6,
      rewardCashCop: 65000000,
      rewardReputation: 2,
    },
    {
      id: 'mision-talleres',
      title: 'Infraestructura de Taller',
      description: 'Equipa 2 o más terminales con bahía de taller propia',
      current: Math.min(2, workshopOffices),
      target: 2,
      rewardCashCop: 55000000,
      rewardReputation: 2,
    },
    {
      id: 'mision-viajes',
      title: 'Campeón en Carretera',
      description: 'Completa 12 viajes totales o supera 85 de reputación',
      current: reputation >= 85 ? 12 : Math.min(12, tripsDone),
      target: 12,
      rewardCashCop: 110000000,
      rewardReputation: 4,
    },
  ];

  return defs.map((m) => ({
    ...m,
    completed: m.current >= m.target,
    claimed: claimedSet.has(m.id),
  }));
}
