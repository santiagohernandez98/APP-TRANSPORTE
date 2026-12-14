import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Pause, Play } from 'lucide-react';
import {
  ACPM_PRICE_PER_GALLON_COP,
  BUS_MODELS,
  COLOMBIA_TERMINALS,
  createInitialSimulationState,
  DYNAMIC_EVENT_POOL,
  OFFICE_LEVEL_INFO,
  ROAD_INCIDENT_TEMPLATES,
} from './data/colombiaData';
import {
  ActiveRoute,
  ActiveTrip,
  Driver,
  DynamicEvent,
  FeedbackEntry,
  LedgerEntry,
  MarketingState,
  MinedRouteIntel,
  NavTab,
  OwnedBus,
  PricingStrategy,
  SignedPlanilla,
  SimulationState,
  TerminalScrapedIntel,
  TicketClerk,
} from './types/sim';
import {
  computeClockAfterOffset,
  formatCOP,
  formatSimClock,
  generateColombianPlate,
  getRouteViaSummary,
} from './utils/format';
import { OperationsView } from './components/OperationsView';
import { MiningHub } from './components/MiningHub';
import { TerminalsView, WORKSHOP_BAY_COST_COP } from './components/TerminalsView';
import { estimateMaintenanceCost, FleetView, MaintenanceType } from './components/FleetView';
import { AD_CAMPAIGNS, FinanceView, WEBSITE_LEVELS } from './components/FinanceView';
import { DispatchModal, PlanillaDispatchPayload } from './components/DispatchModal';
import { CompanySelectorModal } from './components/CompanySelectorModal';
import { CompanyLogo, getCompanyBrandColors } from './components/CompanyLogo';
import { computeCompanyProgress } from './utils/gameProgression';
import { generateArrivalFeedbacks, INITIAL_FEEDBACKS } from './utils/pinbusSchedules';

const STORAGE_KEY = 'rutas_colombia_sim_v12';

const COLOMBIAN_DRIVER_NAMES = [
  'Hernán Darío Valencia',
  'Óscar Iván Castaño',
  'Luis Eduardo Quintero',
  'Wilson Albeiro Parra',
  'Héctor Fabio Bedoya',
  'Mauricio Alejandro Suárez',
  'Diego Armando Buitrago',
  'Fabián Andrés Salazar',
];

const COLOMBIAN_CLERK_NAMES = [
  'Laura Camila Restrepo',
  'Valentina Arias Mejía',
  'Cristian Camilo Pineda',
  'Natalia Andrea Morales',
  'Sebastián David Ortiz',
  'Paula Jiménez Hurtado',
];

function loadSavedState(): SimulationState {
  const initial = createInitialSimulationState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<SimulationState>;
    if (!parsed || !Array.isArray(parsed.offices) || !Array.isArray(parsed.fleet)) {
      return initial;
    }
    return {
      ...initial,
      ...parsed,
      offices: parsed.offices.map((o) => ({
        ...o,
        hasWorkshopBay: o.hasWorkshopBay ?? false,
      })),
      fleet: parsed.fleet.map((b, idx) => {
        const initBus = initial.fleet.find((ib) => ib.id === b.id) || initial.fleet[idx];
        return {
          ...b,
          operatorName: b.operatorName ?? initBus?.operatorName,
          markerColor: b.markerColor ?? initBus?.markerColor,
          markerAccent: b.markerAccent ?? initBus?.markerAccent,
          markerTextColor: b.markerTextColor ?? initBus?.markerTextColor,
          driverId: b.driverId !== undefined ? b.driverId : initial.drivers[idx]?.id ?? null,
          coDriverId: b.coDriverId !== undefined ? b.coDriverId : initBus?.coDriverId ?? null,
          autoDispatch: b.autoDispatch ?? true,
          totalFuelSpentCop: b.totalFuelSpentCop ?? 0,
          totalTollsPaidCop: b.totalTollsPaidCop ?? 0,
          totalMaintenanceSpentCop: b.totalMaintenanceSpentCop ?? 0,
          maintenanceProgress: b.maintenanceProgress ?? 0,
        };
      }),
      drivers:
        Array.isArray(parsed.drivers) && parsed.drivers.length > 0
          ? parsed.drivers.map((d) => ({
              ...d,
              fatiguePct: d.fatiguePct ?? 12,
              drivingMinutesSinceRest: d.drivingMinutesSinceRest ?? 0,
            }))
          : initial.drivers,
      clerks: Array.isArray(parsed.clerks) ? parsed.clerks : initial.clerks,
      marketing: parsed.marketing ? { ...initial.marketing, ...parsed.marketing } : initial.marketing,
      routes: Array.isArray(parsed.routes)
        ? parsed.routes.map((r) => {
            const initRoute = initial.routes.find((ir) => ir.id === r.id);
            return {
              ...r,
              operatorName: r.operatorName ?? initRoute?.operatorName,
              markerColor: r.markerColor ?? initRoute?.markerColor,
              markerAccent: r.markerAccent ?? initRoute?.markerAccent,
              markerTextColor: r.markerTextColor ?? initRoute?.markerTextColor,
              returnPath: r.returnPath ?? initRoute?.returnPath,
              returnViaWaypoints: r.returnViaWaypoints ?? initRoute?.returnViaWaypoints,
              viaLabel: r.viaLabel ?? initRoute?.viaLabel,
              peajes: Array.isArray(r.peajes) ? r.peajes : [],
              totalPeajesPaidCount: r.totalPeajesPaidCount ?? 0,
              totalTollsPaidCop: r.totalTollsPaidCop ?? 0,
              totalFuelPaidCop: r.totalFuelPaidCop ?? 0,
            };
          })
        : initial.routes,
      trips: Array.isArray(parsed.trips)
        ? parsed.trips.map((t) => ({
            ...t,
            passedPeajesCount: t.passedPeajesCount ?? 0,
            delayMinutes: t.delayMinutes ?? 0,
            usingDetour: t.usingDetour ?? false,
          }))
        : initial.trips,
      pendingPlanillas: Array.isArray(parsed.pendingPlanillas) ? parsed.pendingPlanillas : [],
      feedbacks:
        Array.isArray(parsed.feedbacks) && parsed.feedbacks.length > 0
          ? parsed.feedbacks
          : initial.feedbacks ?? INITIAL_FEEDBACKS,
      manualDispatchOnly: parsed.manualDispatchOnly ?? false,
      activeEvents: Array.isArray(parsed.activeEvents) ? parsed.activeEvents : initial.activeEvents,
      autoDetourEnabled: parsed.autoDetourEnabled ?? false,
      lastScheduledDispatchKey: parsed.lastScheduledDispatchKey || {},
      lastPayrollDay: parsed.lastPayrollDay ?? 1,
      claimedMissionIds: Array.isArray(parsed.claimedMissionIds) ? parsed.claimedMissionIds : [],
    };
  } catch {
    return initial;
  }
}

function computePassengerLoad(
  route: ActiveRoute,
  seats: number,
  comfortScore: number,
  officeBoardingBonus: number,
  clerkBoostPct: number,
  marketing: MarketingState,
  reputation: number,
  simMinutes: number,
  activeEvents: DynamicEvent[]
): number {
  const hour = Math.floor((simMinutes % 1440) / 60);
  const timeFactor =
    (hour >= 5 && hour <= 9) || (hour >= 16 && hour <= 21) ? 1.15 : hour < 5 ? 0.75 : 0.95;
  const priceElasticity =
    route.pricingStrategy === 'economica'
      ? 1.16
      : route.pricingStrategy === 'ejecutiva'
      ? 0.85
      : 1.0;
  const repFactor = 0.78 + (reputation / 100) * 0.3;
  const comfortFactor = 0.88 + (comfortScore / 100) * 0.2;
  const demandRatio = Math.min(1, route.dailyDemand / 180);

  const webBoost = 1 + WEBSITE_LEVELS[marketing.websiteLevel].demandBoostPct / 100;
  const activeCamp = AD_CAMPAIGNS.find((c) => c.id === marketing.activeAdCampaign);
  const adBoost =
    activeCamp && marketing.adExpiresAtSimMinutes > simMinutes
      ? 1 + activeCamp.boostPct / 100
      : 1;
  const discountBoost =
    marketing.discountCodePct === 25
      ? 1.34
      : marketing.discountCodePct === 15
      ? 1.22
      : marketing.discountCodePct === 10
      ? 1.12
      : 1.0;
  const clerkMult = 1 + clerkBoostPct / 100;

  const originTerm = COLOMBIA_TERMINALS.find((t) => t.id === route.originId);
  const eventMultiplier = activeEvents.reduce((acc, ev) => {
    if (ev.affectedRegion === 'Todas' || ev.affectedRegion === originTerm?.region) {
      return acc * ev.demandMultiplier;
    }
    return acc;
  }, 1);

  const rawLoad =
    seats *
    (0.5 + 0.34 * demandRatio) *
    timeFactor *
    priceElasticity *
    officeBoardingBonus *
    clerkMult *
    webBoost *
    adBoost *
    discountBoost *
    repFactor *
    comfortFactor *
    eventMultiplier;

  const jitter = 0.92 + Math.random() * 0.16;
  return Math.max(4, Math.min(seats, Math.round(rawLoad * jitter)));
}

function getEffectiveTicketPrice(basePriceCop: number, marketing: MarketingState): number {
  if (!marketing.discountCodePct) return basePriceCop;
  return Math.round((basePriceCop * (1 - marketing.discountCodePct / 100)) / 500) * 500;
}

export default function App() {
  const [sim, setSim] = useState<SimulationState>(loadSavedState);
  const [activeTab, setActiveTab] = useState<NavTab>('operaciones');
  const [selectedTerminalId, setSelectedTerminalId] = useState<string | null>('bogota-salitre');
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>('route-bog-iba');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [gmpQuotaError, setGmpQuotaError] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [dispatchRouteId, setDispatchRouteId] = useState<string | null>(null);
  const [dispatchScheduleHHMM, setDispatchScheduleHHMM] = useState<string | null>(null);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastArrivalBanner, setLastArrivalBanner] = useState<string | null>(null);

  const latestSimRef = useRef(sim);
  latestSimRef.current = sim;
  const lastSavedAtRef = useRef(0);

  // Throttled localStorage persistence (every 3s instead of every 250ms tick) so map FPS stays smooth
  useEffect(() => {
    const now = Date.now();
    const elapsed = now - lastSavedAtRef.current;
    const waitMs = elapsed >= 3000 ? 400 : 3000 - elapsed;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestSimRef.current));
        lastSavedAtRef.current = Date.now();
      } catch {
        // Ignore storage quota errors
      }
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [sim]);

  useEffect(() => {
    const flushSave = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestSimRef.current));
      } catch {
        // Ignore storage quota errors
      }
    };
    window.addEventListener('beforeunload', flushSave);
    return () => window.removeEventListener('beforeunload', flushSave);
  }, []);

  // Hydrate initial routes (including distinct outbound/return corridors) with real curved OSRM Colombian highways on mount
  useEffect(() => {
    const routesToHydrate = sim.routes.filter(
      (r) => r.path.length < 25 || (r.returnViaWaypoints && (!r.returnPath || r.returnPath.length < 25))
    );
    if (routesToHydrate.length === 0) return;

    let cancelled = false;
    (async () => {
      const batchSize = 4;
      for (let i = 0; i < routesToHydrate.length; i += batchSize) {
        if (cancelled) break;
        const batch = routesToHydrate.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (route) => {
            const origin = COLOMBIA_TERMINALS.find((t) => t.id === route.originId);
            const dest = COLOMBIA_TERMINALS.find((t) => t.id === route.destId);
            if (!origin || !dest) return;
            try {
              let hydratedPath: [number, number][] | undefined;
              let hydratedReturnPath: [number, number][] | undefined;

              if (route.path.length < 25) {
                const res = await fetch('/api/osrm/path', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    originCoords: origin.coords,
                    destCoords: dest.coords,
                    waypoints: route.viaWaypoints,
                  }),
                });
                if (res.ok) {
                  const data = (await res.json()) as { path?: [number, number][] };
                  if (Array.isArray(data.path) && data.path.length > 20) {
                    hydratedPath = data.path;
                  }
                }
              }

              if (route.returnViaWaypoints && (!route.returnPath || route.returnPath.length < 25)) {
                const resRet = await fetch('/api/osrm/path', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    originCoords: dest.coords,
                    destCoords: origin.coords,
                    waypoints: route.returnViaWaypoints,
                  }),
                });
                if (resRet.ok) {
                  const dataRet = (await resRet.json()) as { path?: [number, number][] };
                  if (Array.isArray(dataRet.path) && dataRet.path.length > 20) {
                    hydratedReturnPath = dataRet.path;
                  }
                }
              }

              if (!cancelled && (hydratedPath || hydratedReturnPath)) {
                setSim((prev) => ({
                  ...prev,
                  routes: prev.routes.map((r) =>
                    r.id === route.id
                      ? {
                          ...r,
                          path: hydratedPath ?? r.path,
                          returnPath: hydratedReturnPath ?? r.returnPath,
                        }
                      : r
                  ),
                }));
              }
            } catch {
              // Keep default highway polyline if offline
            }
          })
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaError(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const handleSelectTrip = useCallback((tripId: string | null) => {
    setSelectedTripId(tripId);
    if (!tripId) return;
    const current = latestSimRef.current;
    const trip = current.trips.find((t) => t.id === tripId);
    if (!trip) return;
    const route = current.routes.find((r) => r.id === trip.routeId);
    if (!route) return;
    setSelectedRouteId(route.id);
    setSelectedTerminalId(null);

    const bus = current.fleet.find((b) => b.id === trip.busId);
    const originId = trip.direction === 'outbound' ? route.originId : route.destId;
    const destId = trip.direction === 'outbound' ? route.destId : route.originId;
    const originCity =
      COLOMBIA_TERMINALS.find((t) => t.id === originId)?.city.replace(' D.C.', '') || originId;
    const destCity =
      COLOMBIA_TERMINALS.find((t) => t.id === destId)?.city.replace(' D.C.', '') || destId;
    const operator = bus?.operatorName || route.operatorName || current.companyName;
    const viaText = getRouteViaSummary(route);
    setNotice(
      `Bus ${bus?.plate || ''} (${operator}): ${originCity} → ${destCity} · ${viaText}`
    );
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const latestTicket = [...sim.ledger].reverse().find((e) => e.category === 'tiquetes');
    if (!latestTicket || latestTicket.id.startsWith('led-init')) return;
    setLastArrivalBanner(
      `+${formatCOP(latestTicket.amountCop)} · ${latestTicket.description}`
    );
  }, [sim.ledger]);

  const handleSelectTerminalStable = useCallback((id: string) => {
    setSelectedTerminalId(id);
    setSelectedRouteId(null);
    setSelectedTripId(null);
  }, []);

  const handleSelectRouteStable = useCallback((id: string) => {
    setSelectedRouteId(id);
    setSelectedTripId((prevTripId) => {
      if (!prevTripId) return null;
      const prevTrip = latestSimRef.current.trips.find((t) => t.id === prevTripId);
      return prevTrip && prevTrip.routeId === id ? prevTripId : null;
    });
  }, []);

  const handleNavigateTabStable = useCallback(
    (tab: 'mineria' | 'terminales' | 'flota' | 'finanzas') => {
      setActiveTab(tab);
    },
    []
  );

  const handleOpenDispatchStable = useCallback((routeId?: string, scheduleHHMM?: string) => {
    setDispatchRouteId(routeId || null);
    setDispatchScheduleHHMM(scheduleHHMM || null);
    setDispatchOpen(true);
  }, []);

  const handleToggleAutoDispatchStable = useCallback((busId: string) => {
    setSim((prev) => ({
      ...prev,
      fleet: prev.fleet.map((b) =>
        b.id === busId ? { ...b, autoDispatch: !b.autoDispatch } : b
      ),
    }));
  }, []);

  useEffect(() => {
    if (!lastArrivalBanner) return;
    const t = setTimeout(() => setLastArrivalBanner(null), 6500);
    return () => clearTimeout(t);
  }, [lastArrivalBanner]);

  // Dynamic Real-Time Simulation Loop
  useEffect(() => {
    if (sim.speed === 0) return;

    const tickMs = 550;
    const interval = setInterval(() => {
      setSim((prev) => {
        if (prev.speed === 0) return prev;
        const deltaSimMins =
          prev.speed === 1 ? 3.3 : prev.speed === 5 ? 16.5 : prev.speed === 20 ? 48 : 120;
        const prevHour = Math.floor(prev.simMinutes / 60);
        const nextSimMinutes = prev.simMinutes + deltaSimMins;
        const nextHour = Math.floor(nextSimMinutes / 60);
        const { day, timeStr } = formatSimClock(nextSimMinutes);

        let nextCash = prev.cashCop;
        let nextRep = prev.reputation;
        let nextPayrollDay = prev.lastPayrollDay;
        const newLedger: LedgerEntry[] = [];
        const newFeedbacks: FeedbackEntry[] = [];

        let nextFleet = prev.fleet;
        let fleetCloned = false;
        const getWritableFleet = () => {
          if (!fleetCloned) {
            nextFleet = prev.fleet.map((b) => ({ ...b }));
            fleetCloned = true;
          }
          return nextFleet;
        };

        let nextDrivers = prev.drivers;
        let driversCloned = false;
        const getWritableDrivers = () => {
          if (!driversCloned) {
            nextDrivers = prev.drivers.map((d) => ({ ...d }));
            driversCloned = true;
          }
          return nextDrivers;
        };

        let nextRoutes = prev.routes;
        let routesCloned = false;
        const getWritableRoutes = () => {
          if (!routesCloned) {
            nextRoutes = prev.routes.map((r) => ({ ...r }));
            routesCloned = true;
          }
          return nextRoutes;
        };

        let nextOffices = prev.offices;
        let officesCloned = false;
        const getWritableOffices = () => {
          if (!officesCloned) {
            nextOffices = prev.offices.map((o) => ({ ...o }));
            officesCloned = true;
          }
          return nextOffices;
        };

        let nextScheduleKeys = prev.lastScheduledDispatchKey;
        let schedKeysCloned = false;
        const getWritableSchedKeys = () => {
          if (!schedKeysCloned) {
            nextScheduleKeys = { ...prev.lastScheduledDispatchKey };
            schedKeysCloned = true;
          }
          return nextScheduleKeys;
        };

        let nextPendingPlanillas = prev.pendingPlanillas;
        let planillasCloned = false;
        const getWritablePlanillas = () => {
          if (!planillasCloned) {
            nextPendingPlanillas = (prev.pendingPlanillas || []).map((p) => ({ ...p }));
            planillasCloned = true;
          }
          return nextPendingPlanillas!;
        };

        const shouldUpdateDriverFatigue =
          Math.floor(nextSimMinutes / 10) > Math.floor(prev.simMinutes / 10);
        const fatigueElapsedMins = shouldUpdateDriverFatigue
          ? Math.max(10, deltaSimMins)
          : 0;

        // Driver rest & fatigue recovery when idle in terminal (throttled to 10 sim-min buckets)
        if (
          shouldUpdateDriverFatigue ||
          nextDrivers.some((d) => d.restingUntilSimMinutes && nextSimMinutes >= d.restingUntilSimMinutes)
        ) {
          const activeDriverIds = new Set<string>();
          for (const t of prev.trips) {
            const b = prev.fleet.find((fb) => fb.id === t.busId);
            if (b?.driverId) activeDriverIds.add(b.driverId);
            const coId = t.coDriverId ?? b?.coDriverId;
            if (coId) activeDriverIds.add(coId);
          }
          const writableDrivers = getWritableDrivers();
          for (const drv of writableDrivers) {
            if (drv.restingUntilSimMinutes && nextSimMinutes >= drv.restingUntilSimMinutes) {
              drv.restingUntilSimMinutes = undefined;
              drv.fatiguePct = 0;
              drv.drivingMinutesSinceRest = 0;
            } else if (fatigueElapsedMins > 0 && !activeDriverIds.has(drv.id)) {
              const recoveryRate = drv.restingUntilSimMinutes ? 0.55 : 0.14;
              drv.fatiguePct = Math.max(
                0,
                (drv.fatiguePct ?? 0) - fatigueElapsedMins * recoveryRate
              );
              if ((drv.fatiguePct ?? 0) <= 5) {
                drv.drivingMinutesSinceRest = 0;
              }
            }
          }
        }

        // Daily Payroll Deduction (Conductores + Auxiliares de Taquilla)
        if (day > nextPayrollDay) {
          const driverPayroll = prev.drivers.reduce((a, d) => a + d.dailySalaryCop, 0);
          const clerkPayroll = prev.clerks.reduce((a, c) => a + c.dailySalaryCop, 0);
          const totalPayroll = driverPayroll + clerkPayroll;
          nextPayrollDay = day;
          if (totalPayroll > 0) {
            nextCash -= totalPayroll;
            newLedger.push({
              id: `led-nom-${Date.now()}-${day}`,
              day,
              timeLabel: timeStr,
              category: 'nomina',
              description: `Nómina diaria (${prev.drivers.length} conductores y ${prev.clerks.length} auxiliares)`,
              amountCop: -totalPayroll,
            });
          }
        }

        // Workshop Maintenance Progress (only clone fleet if any bus is in mantenimiento)
        if (nextFleet.some((b) => b.status === 'mantenimiento')) {
          const writableFleet = getWritableFleet();
          for (const bus of writableFleet) {
            if (bus.status === 'mantenimiento') {
              const homeOffice = nextOffices.find((o) => o.terminalId === bus.homeTerminalId);
              const hasWorkshop =
                homeOffice?.hasWorkshopBay || nextOffices.some((o) => o.hasWorkshopBay);
              const baseMinsNeeded =
                bus.maintenanceType === 'overhaul'
                  ? 240
                  : bus.maintenanceType === 'frenos_llantas'
                  ? 130
                  : 75;
              const speedFactor = hasWorkshop ? 2.0 : 1.0;
              const nextProg =
                bus.maintenanceProgress + (deltaSimMins * speedFactor) / baseMinsNeeded;
              if (nextProg >= 1) {
                const gain =
                  bus.maintenanceType === 'overhaul'
                    ? 100
                    : bus.maintenanceType === 'frenos_llantas'
                    ? 45
                    : 20;
                bus.condition = Math.min(100, bus.condition + gain);
                bus.status = 'en_terminal';
                bus.maintenanceProgress = 0;
                bus.maintenanceType = undefined;
              } else {
                bus.maintenanceProgress = nextProg;
              }
            }
          }
        }

        // Expire old dynamic events & automatically spawn alternating Colombian road incidents or demand events
        let nextEvents = prev.activeEvents.some((ev) => ev.expiresAtSimMinutes <= nextSimMinutes)
          ? prev.activeEvents.filter((ev) => ev.expiresAtSimMinutes > nextSimMinutes)
          : prev.activeEvents;
        if (nextHour > prevHour && Math.random() < 0.22 && nextEvents.length < 3 && nextRoutes.length > 0) {
          const shouldSpawnRoadIncident = Math.random() < 0.72;
          if (shouldSpawnRoadIncident) {
            const tpl =
              ROAD_INCIDENT_TEMPLATES[Math.floor(Math.random() * ROAD_INCIDENT_TEMPLATES.length)];
            const activeRouteIds = new Set(prev.trips.map((t) => t.routeId));
            const candidateRoutes = nextRoutes.filter((r) => activeRouteIds.has(r.id));
            const targetRoute =
              candidateRoutes.length > 0
                ? candidateRoutes[Math.floor(Math.random() * candidateRoutes.length)]
                : nextRoutes[Math.floor(Math.random() * nextRoutes.length)];
            const originTerm = COLOMBIA_TERMINALS.find((t) => t.id === targetRoute.originId);
            const prog = 0.25 + Math.random() * 0.5;
            const pathIdx =
              targetRoute.path.length > 1
                ? Math.min(
                    targetRoute.path.length - 1,
                    Math.max(0, Math.round(prog * (targetRoute.path.length - 1)))
                  )
                : 0;
            const coords = targetRoute.path[pathIdx] ?? originTerm?.coords;
            const autoBypass =
              Boolean(prev.autoDetourEnabled) && tpl.roadClosureLevel === 'cierre_total' && nextCash >= 65000;

            if (!nextEvents.some((e) => e.affectedRouteId === targetRoute.id)) {
              if (autoBypass) {
                nextCash -= 65000;
                newLedger.push({
                  id: `led-autodet-${Date.now()}`,
                  day,
                  timeLabel: timeStr,
                  category: 'mitigacion_vial',
                  description: `Desvío automático activado en ${targetRoute.corridorName} (ACPM vía alterna)`,
                  amountCop: -65000,
                });
              }
              nextEvents = [
                ...nextEvents,
                {
                  id: `evt-road-${Date.now()}`,
                  title: tpl.title,
                  description: tpl.description,
                  affectedRegion: originTerm?.region ?? 'Andina',
                  demandMultiplier: tpl.demandMultiplier,
                  speedMultiplier: tpl.speedMultiplier,
                  severity: 'alerta',
                  expiresAtSimMinutes: nextSimMinutes + (tpl.roadClosureLevel === 'cierre_total' ? 420 : 300),
                  incidentType: tpl.incidentType,
                  roadClosureLevel: tpl.roadClosureLevel,
                  affectedRouteId: targetRoute.id,
                  coords,
                  progressOnRoute: prog,
                  detourActive: autoBypass,
                  delayMinutesEstimate: tpl.delayMinutesEstimate,
                },
              ];
            }
          } else {
            const pick = DYNAMIC_EVENT_POOL[Math.floor(Math.random() * DYNAMIC_EVENT_POOL.length)];
            if (!nextEvents.some((e) => e.title === pick.title)) {
              nextEvents = [
                ...nextEvents,
                {
                  ...pick,
                  id: `evt-${Date.now()}`,
                  expiresAtSimMinutes: nextSimMinutes + 720,
                },
              ];
            }
          }
        }

        // Passive hourly concession income from fully owned terminals
        if (nextHour > prevHour && nextOffices.some((o) => o.ownsTerminalConcession)) {
          const writableOffices = getWritableOffices();
          for (const off of writableOffices) {
            if (off.ownsTerminalConcession) {
              const term = COLOMBIA_TERMINALS.find((t) => t.id === off.terminalId);
              const hourlyFeeIncome = Math.round(
                (term?.platformsCount ?? 30) * (term?.tasaUsoCop ?? 4500) * 0.42
              );
              nextCash += hourlyFeeIncome;
              off.totalRevenueGeneratedCop += hourlyFeeIncome;
              newLedger.push({
                id: `led-conc-${Date.now()}-${off.terminalId}`,
                day,
                timeLabel: timeStr,
                category: 'concesion_terminal',
                description: `Recaudo tasas de uso en Terminal ${
                  term?.city.replace(' D.C.', '') || off.terminalId
                }`,
                amountCop: hourlyFeeIncome,
              });
            }
          }
        }

        const remainingTrips: ActiveTrip[] = [];

        for (const trip of prev.trips) {
          const routeIdx = nextRoutes.findIndex((r) => r.id === trip.routeId);
          const busIdx = nextFleet.findIndex((b) => b.id === trip.busId);
          if (routeIdx === -1 || busIdx === -1) continue;

          const routeReadOnly = nextRoutes[routeIdx];
          const busReadOnly = nextFleet[busIdx];
          const coDriverId = trip.coDriverId ?? busReadOnly.coDriverId ?? null;

          // Check if trip is currently stopped for driver rest
          if (trip.restingUntilSimMinutes && trip.restingUntilSimMinutes > nextSimMinutes) {
            if (fatigueElapsedMins > 0) {
              const writableDrivers = getWritableDrivers();
              const driver = busReadOnly.driverId
                ? writableDrivers.find((d) => d.id === busReadOnly.driverId)
                : undefined;
              const coDriver = coDriverId
                ? writableDrivers.find((d) => d.id === coDriverId)
                : undefined;
              if (driver) {
                driver.fatiguePct = Math.max(0, (driver.fatiguePct ?? 20) - fatigueElapsedMins * 0.65);
                driver.drivingMinutesSinceRest = 0;
              }
              if (coDriver) {
                coDriver.fatiguePct = Math.max(0, (coDriver.fatiguePct ?? 15) - fatigueElapsedMins * 0.65);
                coDriver.drivingMinutesSinceRest = 0;
              }
            }
            remainingTrips.push(trip);
            continue;
          }

          if (fatigueElapsedMins > 0) {
            const writableDrivers = getWritableDrivers();
            const driver = busReadOnly.driverId
              ? writableDrivers.find((d) => d.id === busReadOnly.driverId)
              : undefined;
            const coDriver = coDriverId
              ? writableDrivers.find((d) => d.id === coDriverId)
              : undefined;
            const hasTwoDrivers = Boolean(driver && coDriver);
            if (driver) {
              const fatGain = fatigueElapsedMins * (hasTwoDrivers ? 0.042 : 0.095);
              driver.fatiguePct = Math.min(100, (driver.fatiguePct ?? 10) + fatGain);
              driver.drivingMinutesSinceRest =
                (driver.drivingMinutesSinceRest ?? 0) + fatigueElapsedMins;
            }
            if (coDriver) {
              coDriver.fatiguePct = Math.min(
                100,
                (coDriver.fatiguePct ?? 8) + fatigueElapsedMins * 0.038
              );
              coDriver.drivingMinutesSinceRest =
                (coDriver.drivingMinutesSinceRest ?? 0) + fatigueElapsedMins;
            }
          }

          const route = routeReadOnly;

          const originTerm = COLOMBIA_TERMINALS.find((t) => t.id === route.originId);
          let usingDetour = Boolean(trip.usingDetour);
          const speedMult = nextEvents.reduce((acc, ev) => {
            const matchesRoute = ev.affectedRouteId
              ? ev.affectedRouteId === route.id
              : ev.affectedRegion === 'Todas' || ev.affectedRegion === originTerm?.region;
            if (!matchesRoute) return acc;
            if (ev.detourActive) {
              usingDetour = true;
              return acc * 0.82;
            }
            return acc * ev.speedMultiplier;
          }, 1);

          const accumulatedDelay =
            (trip.delayMinutes ?? 0) +
            (speedMult < 1 ? deltaSimMins * (1 - speedMult) : 0);

          const newProgress =
            trip.progress + (deltaSimMins * speedMult) / trip.estimatedTotalMinutes;

          // Trigger planned midpoint rest if planilla specified rest minutes
          if (
            trip.progress < 0.5 &&
            newProgress >= 0.5 &&
            trip.restStopName &&
            !trip.restingUntilSimMinutes
          ) {
            const minMatch = trip.restStopName.match(/\((\d+)\s*min\)/);
            const restMins = minMatch ? Number(minMatch[1]) : 30;
            remainingTrips.push({
              ...trip,
              progress: 0.5,
              restingUntilSimMinutes: nextSimMinutes + restMins,
              delayMinutes: Math.round(accumulatedDelay),
              usingDetour,
            });
            continue;
          }

          // Live Peaje Counting as the bus crosses each real toll booth
          const orderedPeajes =
            trip.direction === 'outbound'
              ? route.peajes
              : [...route.peajes]
                  .map((p) => ({ ...p, progressOnRoute: 1 - (p.progressOnRoute ?? 0.5) }))
                  .sort((a, b) => (a.progressOnRoute ?? 0) - (b.progressOnRoute ?? 0));

          const crossedNow = orderedPeajes.filter(
            (p) => (p.progressOnRoute ?? 0.5) <= Math.min(1, newProgress)
          ).length;

          let nextPassedPeajes = trip.passedPeajesCount || 0;
          if (crossedNow > nextPassedPeajes) {
            const newlyCrossed = orderedPeajes.slice(nextPassedPeajes, crossedNow);
            const deltaTollCop = newlyCrossed.reduce((a, p) => a + p.busFeeCop, 0);
            nextCash -= deltaTollCop;
            const writableRoute = getWritableRoutes()[routeIdx];
            const writableBus = getWritableFleet()[busIdx];
            writableRoute.totalPeajesPaidCount += newlyCrossed.length;
            writableRoute.totalTollsPaidCop += deltaTollCop;
            writableBus.totalTollsPaidCop += deltaTollCop;
            nextPassedPeajes = crossedNow;
          }

          if (newProgress < 1) {
            remainingTrips.push({
              ...trip,
              progress: newProgress,
              passedPeajesCount: nextPassedPeajes,
              delayMinutes: Math.round(accumulatedDelay),
              usingDetour,
              restingUntilSimMinutes:
                trip.restingUntilSimMinutes && trip.restingUntilSimMinutes <= nextSimMinutes
                  ? undefined
                  : trip.restingUntilSimMinutes,
            });
            continue;
          }

          // Trip arrived at destination
          const writableRoutes = getWritableRoutes();
          const writableFleet = getWritableFleet();
          const writableOffices = getWritableOffices();
          const writableRoute = writableRoutes[routeIdx];
          const writableBus = writableFleet[busIdx];
          const driver = writableBus.driverId
            ? nextDrivers.find((d) => d.id === writableBus.driverId)
            : undefined;
          const coDriver = coDriverId
            ? nextDrivers.find((d) => d.id === coDriverId)
            : undefined;

          const model = BUS_MODELS.find((m) => m.id === writableBus.modelId);
          const originId = trip.direction === 'outbound' ? writableRoute.originId : writableRoute.destId;
          const destId = trip.direction === 'outbound' ? writableRoute.destId : writableRoute.originId;
          const oTerm = COLOMBIA_TERMINALS.find((t) => t.id === originId);
          const dTerm = COLOMBIA_TERMINALS.find((t) => t.id === destId);
          const originOffice = writableOffices.find((o) => o.terminalId === originId);

          const ticketRevenue = trip.passengers * trip.ticketPriceCop;
          const parcelBonus = writableRoute.parcelEnabled
            ? Math.round(ticketRevenue * (originOffice?.hasOperationSite ? 0.22 : 0.14))
            : 0;

          let energyCost = 0;
          if (model?.fuelType === 'Eléctrico') {
            energyCost = Math.round(writableRoute.distanceKm * (model.electricCostPerKmCop ?? 280));
          } else {
            const gallons = writableRoute.distanceKm / (model?.kmPerGallon ?? 13);
            let rawDiesel = gallons * ACPM_PRICE_PER_GALLON_COP;
            if (originOffice?.hasOperationSite) rawDiesel *= 0.86;
            if (driver?.fuelSavingsPct) rawDiesel *= 1 - driver.fuelSavingsPct / 100;
            energyCost = Math.round(rawDiesel);
          }

          const remainingPeajesCount = Math.max(0, writableRoute.peajes.length - nextPassedPeajes);
          const remainingTollCop =
            remainingPeajesCount > 0
              ? orderedPeajes.slice(nextPassedPeajes).reduce((a, p) => a + p.busFeeCop, 0)
              : 0;

          if (remainingPeajesCount > 0) {
            writableRoute.totalPeajesPaidCount += remainingPeajesCount;
            writableRoute.totalTollsPaidCop += remainingTollCop;
            writableBus.totalTollsPaidCop += remainingTollCop;
          }

          const tasaUso = originOffice?.ownsTerminalConcession ? 0 : oTerm?.tasaUsoCop ?? 4800;

          nextCash += ticketRevenue + parcelBonus - energyCost - remainingTollCop - tasaUso;

          const terrainWear = writableRoute.terrainType === 'Montaña Andina' ? 1.6 : 1.0;
          writableBus.odometerKm += writableRoute.distanceKm;
          writableBus.condition = Math.max(15, writableBus.condition - terrainWear);
          writableBus.totalRevenueCop += ticketRevenue + parcelBonus;
          writableBus.totalFuelSpentCop += energyCost;
          writableBus.status = 'en_terminal';

          writableRoute.totalTripsCompleted += 1;
          writableRoute.totalFuelPaidCop += energyCost;
          writableRoute.totalRevenueCop += ticketRevenue + parcelBonus;

          if (originOffice) {
            originOffice.dailyPassengersHandled += trip.passengers;
            originOffice.totalRevenueGeneratedCop += ticketRevenue + parcelBonus;
          }

          const tripDelayedPenalty = (trip.delayMinutes ?? 0) > 45;
          nextRep = tripDelayedPenalty
            ? Math.max(20, Number((nextRep - 0.3).toFixed(1)))
            : Math.min(100, Number((nextRep + 0.15).toFixed(1)));

          const originCity = oTerm?.city.replace(' D.C.', '') || originId;
          const destCity = dTerm?.city.replace(' D.C.', '') || destId;

          newFeedbacks.push(
            ...generateArrivalFeedbacks({
              bus: writableBus,
              route: writableRoute,
              driver,
              coDriver,
              routeLabel: `${originCity} → ${destCity}`,
              passengers: trip.passengers,
              seatsTotal: trip.seatsTotal,
              delayMinutes: trip.delayMinutes ?? 0,
              simMinutes: nextSimMinutes,
              hadRestStop: Boolean(trip.restStopName),
            })
          );

          newLedger.push(
            {
              id: `led-tik-${Date.now()}-${Math.random()}`,
              day,
              timeLabel: timeStr,
              category: 'tiquetes',
              description: `${writableBus.plate}: ${trip.passengers} tiquetes ${originCity} → ${destCity}`,
              amountCop: ticketRevenue,
            },
            ...(parcelBonus > 0
              ? [
                  {
                    id: `led-enc-${Date.now()}-${Math.random()}`,
                    day,
                    timeLabel: timeStr,
                    category: 'encomiendas' as const,
                    description: `Encomiendas ${originCity} → ${destCity}`,
                    amountCop: parcelBonus,
                  },
                ]
              : []),
            {
              id: `led-acpm-${Date.now()}-${Math.random()}`,
              day,
              timeLabel: timeStr,
              category: 'acpm',
              description: `${
                model?.fuelType === 'Eléctrico' ? 'Carga eléctrica' : 'ACPM'
              } ${writableBus.plate} (${writableRoute.distanceKm} km)`,
              amountCop: -energyCost,
            },
            {
              id: `led-peaje-${Date.now()}-${Math.random()}`,
              day,
              timeLabel: timeStr,
              category: 'peajes',
              description: `${writableRoute.peajes.length} peajes + tasa (${originCity} → ${destCity})`,
              amountCop: -(writableRoute.totalTollCop + tasaUso),
            }
          );

          // Auto-dispatch return trip ONLY if manualDispatchOnly is false and bus.autoDispatch is enabled
          const needsTwoDrivers = writableRoute.distanceKm > 300;
          const crewReady =
            Boolean(writableBus.driverId) && (!needsTwoDrivers || Boolean(writableBus.coDriverId));
          if (
            prev.manualDispatchOnly === false &&
            writableBus.autoDispatch &&
            writableBus.assignedRouteId === writableRoute.id &&
            writableBus.condition >= 25 &&
            crewReady
          ) {
            const nextDir = trip.direction === 'outbound' ? 'inbound' : 'outbound';
            const nextOriginId = nextDir === 'outbound' ? writableRoute.originId : writableRoute.destId;
            const nextOffice = writableOffices.find((o) => o.terminalId === nextOriginId);
            const bonus = nextOffice ? OFFICE_LEVEL_INFO[nextOffice.level].boardingBonus : 0.92;
            const clerkBoost = prev.clerks
              .filter((c) => c.assignedTerminalId === nextOriginId)
              .reduce((a, c) => a + c.boardingBoostPct, 0);
            const seats = model?.seats ?? 40;
            const pax = computePassengerLoad(
              writableRoute,
              seats,
              model?.comfortScore ?? 80,
              bonus,
              clerkBoost,
              prev.marketing,
              nextRep,
              nextSimMinutes,
              nextEvents
            );
            writableBus.status = 'en_ruta';
            remainingTrips.push({
              id: `trip-auto-${Date.now()}-${Math.random()}`,
              busId: writableBus.id,
              routeId: writableRoute.id,
              direction: nextDir,
              progress: 0.01,
              passengers: pax,
              seatsTotal: seats,
              ticketPriceCop: getEffectiveTicketPrice(writableRoute.ticketPriceCop, prev.marketing),
              departureSimMinutes: nextSimMinutes,
              estimatedTotalMinutes: writableRoute.durationMinutes,
              passedPeajesCount: 0,
              coDriverId: writableBus.coDriverId ?? null,
            });
          }
        }

        // Dispatch user-signed Pending Planillas whose Pinbus/RedBus departure time has arrived
        if ((nextPendingPlanillas || []).some((pl) => pl.status === 'pendiente' && nextSimMinutes >= pl.scheduledDepartureSimMinutes)) {
          const writablePlanillas = getWritablePlanillas();
          const writableFleet = getWritableFleet();
          for (const pl of writablePlanillas) {
            if (pl.status !== 'pendiente' || nextSimMinutes < pl.scheduledDepartureSimMinutes) continue;
            const bus = writableFleet.find((b) => b.id === pl.busId);
            const route = nextRoutes.find((r) => r.id === pl.routeId);
            if (!bus || !route || bus.status !== 'en_terminal') continue;
            const drv = nextDrivers.find((d) => d.id === pl.driverId);
            if (drv?.restingUntilSimMinutes && drv.restingUntilSimMinutes > nextSimMinutes) continue;

            const model = BUS_MODELS.find((m) => m.id === bus.modelId);
            const originId = pl.direction === 'outbound' ? route.originId : route.destId;
            const office = nextOffices.find((o) => o.terminalId === originId);
            const bonus = office ? OFFICE_LEVEL_INFO[office.level].boardingBonus : 0.92;
            const clerkBoost = prev.clerks
              .filter((c) => c.assignedTerminalId === originId)
              .reduce((a, c) => a + c.boardingBoostPct, 0);
            const seats = model?.seats ?? 40;
            const pax = computePassengerLoad(
              route,
              seats,
              model?.comfortScore ?? 80,
              bonus,
              clerkBoost,
              prev.marketing,
              nextRep,
              nextSimMinutes,
              nextEvents
            );

            bus.status = 'en_ruta';
            bus.assignedRouteId = route.id;
            bus.driverId = pl.driverId;
            bus.coDriverId = pl.coDriverId ?? null;
            pl.status = 'despachada';

            remainingTrips.push({
              id: `trip-pl-${Date.now()}-${Math.random()}`,
              busId: bus.id,
              routeId: route.id,
              direction: pl.direction,
              progress: 0.01,
              passengers: pax,
              seatsTotal: seats,
              ticketPriceCop: getEffectiveTicketPrice(route.ticketPriceCop, prev.marketing),
              scheduledLabel: pl.scheduledDepartureHHMM,
              departureSimMinutes: nextSimMinutes,
              estimatedTotalMinutes: route.durationMinutes,
              passedPeajesCount: 0,
              coDriverId: pl.coDriverId ?? null,
              planillaCode: pl.planillaCode,
              planillaSignedBy: pl.signedBy,
              restStopName:
                pl.plannedRestMinutes > 0
                  ? `${pl.plannedRestStop || 'Paradero en ruta'} (${pl.plannedRestMinutes} min)`
                  : undefined,
            });
          }
        }

        // Scheduled Real Departures Check (only when user disables manualDispatchOnly & there are buses in terminal)
        if (
          prev.manualDispatchOnly === false &&
          nextFleet.some((b) => b.status === 'en_terminal' && b.condition >= 25 && b.driverId)
        ) {
          const currentMinsInDay = Math.floor(nextSimMinutes % 1440);
          for (const route of nextRoutes) {
            for (const sched of route.selectedSchedules) {
              const [hhStr, mmStr] = sched.split(':');
              const schedMins = Number(hhStr) * 60 + Number(mmStr);
              const schedKey = `${day}-${sched}`;
              if (
                Math.abs(currentMinsInDay - schedMins) <= deltaSimMins &&
                nextScheduleKeys[route.id] !== schedKey
              ) {
                const needsTwoDrivers = route.distanceKm > 300;
                const idleBusIdx = nextFleet.findIndex(
                  (b) =>
                    b.status === 'en_terminal' &&
                    b.assignedRouteId === route.id &&
                    b.condition >= 25 &&
                    Boolean(b.driverId) &&
                    (!needsTwoDrivers || Boolean(b.coDriverId))
                );
                if (idleBusIdx !== -1) {
                  const writableSchedKeys = getWritableSchedKeys();
                  const writableFleet = getWritableFleet();
                  const idleBus = writableFleet[idleBusIdx];
                  writableSchedKeys[route.id] = schedKey;
                  const model = BUS_MODELS.find((m) => m.id === idleBus.modelId);
                  const office = nextOffices.find((o) => o.terminalId === route.originId);
                  const bonus = office ? OFFICE_LEVEL_INFO[office.level].boardingBonus : 0.92;
                  const clerkBoost = prev.clerks
                    .filter((c) => c.assignedTerminalId === route.originId)
                    .reduce((a, c) => a + c.boardingBoostPct, 0);
                  const seats = model?.seats ?? 40;
                  const pax = computePassengerLoad(
                    route,
                    seats,
                    model?.comfortScore ?? 80,
                    bonus,
                    clerkBoost,
                    prev.marketing,
                    nextRep,
                    nextSimMinutes,
                    nextEvents
                  );
                  idleBus.status = 'en_ruta';
                  remainingTrips.push({
                    id: `trip-sched-${Date.now()}-${Math.random()}`,
                    busId: idleBus.id,
                    routeId: route.id,
                    direction: 'outbound',
                    progress: 0.01,
                    passengers: pax,
                    seatsTotal: seats,
                    ticketPriceCop: getEffectiveTicketPrice(route.ticketPriceCop, prev.marketing),
                    scheduledLabel: sched,
                    departureSimMinutes: nextSimMinutes,
                    estimatedTotalMinutes: route.durationMinutes,
                    passedPeajesCount: 0,
                    coDriverId: idleBus.coDriverId ?? null,
                  });
                }
              }
            }
          }
        }

        const combinedLedger =
          newLedger.length > 0
            ? [...prev.ledger, ...newLedger].slice(-200)
            : prev.ledger;

        const combinedFeedbacks =
          newFeedbacks.length > 0
            ? [...newFeedbacks, ...(prev.feedbacks || INITIAL_FEEDBACKS)].slice(0, 42)
            : prev.feedbacks;

        return {
          ...prev,
          cashCop: nextCash,
          reputation: nextRep,
          simMinutes: nextSimMinutes,
          fleet: nextFleet,
          drivers: nextDrivers,
          routes: nextRoutes,
          offices: nextOffices,
          trips: remainingTrips,
          pendingPlanillas: nextPendingPlanillas,
          feedbacks: combinedFeedbacks,
          activeEvents: nextEvents,
          ledger: combinedLedger,
          lastScheduledDispatchKey: nextScheduleKeys,
          lastPayrollDay: nextPayrollDay,
        };
      });
    }, tickMs);

    return () => clearInterval(interval);
  }, [sim.speed]);

  const handleSignPlanillaAndDispatch = (payload: PlanillaDispatchPayload) => {
    const bus = sim.fleet.find((b) => b.id === payload.busId);
    const route = sim.routes.find((r) => r.id === payload.routeId);
    if (!bus || !route || bus.status !== 'en_terminal') {
      showNotice('Este bus no está disponible en terminal.');
      return;
    }
    if (!payload.driverId) {
      showNotice('Asigna un conductor principal en la planilla.');
      return;
    }
    if (route.distanceKm > 300 && (!payload.coDriverId || payload.coDriverId === payload.driverId)) {
      showNotice('Las rutas de más de 300 km requieren obligatoriamente 2 conductores distintos.');
      return;
    }

    const { day } = formatSimClock(sim.simMinutes);
    const planillaCode = `PL-${day}${String(Math.floor(1000 + Math.random() * 8999))}`;
    const [hh, mm] = payload.scheduledDepartureHHMM.split(':').map(Number);
    const dayIndex = Math.floor(sim.simMinutes / 1440);
    let scheduledSimMins = dayIndex * 1440 + (hh || 0) * 60 + (mm || 0);
    if (scheduledSimMins <= sim.simMinutes) {
      scheduledSimMins += 1440;
    }

    setSim((prev) => {
      const targetBus = prev.fleet.find((b) => b.id === payload.busId);
      const targetRoute = prev.routes.find((r) => r.id === payload.routeId);
      if (!targetBus || !targetRoute || targetBus.status !== 'en_terminal') return prev;

      const updatedDrivers = prev.drivers.map((d) => {
        if (d.id === payload.driverId) return { ...d, assignedBusId: targetBus.id };
        if (d.assignedBusId === targetBus.id && d.id !== payload.coDriverId) {
          return { ...d, assignedBusId: null };
        }
        return d;
      });

      const signedRecord: SignedPlanilla = {
        id: `pl-${Date.now()}`,
        planillaCode,
        busId: targetBus.id,
        routeId: targetRoute.id,
        direction: payload.direction,
        driverId: payload.driverId,
        coDriverId: payload.coDriverId,
        scheduledDepartureHHMM: payload.scheduledDepartureHHMM,
        scheduledDepartureSimMinutes: payload.launchImmediately ? prev.simMinutes : scheduledSimMins,
        plannedRestMinutes: payload.plannedRestMinutes,
        plannedRestStop: payload.plannedRestStop,
        signedBy: payload.signedBy,
        signedAtSimMinutes: prev.simMinutes,
        status: payload.launchImmediately ? 'despachada' : 'pendiente',
        checks: payload.checks,
      };

      if (!payload.launchImmediately) {
        return {
          ...prev,
          drivers: updatedDrivers,
          fleet: prev.fleet.map((b) =>
            b.id === targetBus.id
              ? {
                  ...b,
                  assignedRouteId: targetRoute.id,
                  driverId: payload.driverId,
                  coDriverId: payload.coDriverId,
                }
              : b
          ),
          pendingPlanillas: [signedRecord, ...(prev.pendingPlanillas || [])].slice(0, 25),
        };
      }

      const model = BUS_MODELS.find((m) => m.id === targetBus.modelId);
      const originId = payload.direction === 'outbound' ? targetRoute.originId : targetRoute.destId;
      const office = prev.offices.find((o) => o.terminalId === originId);
      const bonus = office ? OFFICE_LEVEL_INFO[office.level].boardingBonus : 0.9;
      const clerkBoost = prev.clerks
        .filter((c) => c.assignedTerminalId === originId)
        .reduce((a, c) => a + c.boardingBoostPct, 0);
      const seats = model?.seats ?? 40;
      const pax = computePassengerLoad(
        targetRoute,
        seats,
        model?.comfortScore ?? 80,
        bonus,
        clerkBoost,
        prev.marketing,
        prev.reputation,
        prev.simMinutes,
        prev.activeEvents
      );

      const newTrip: ActiveTrip = {
        id: `trip-${Date.now()}`,
        busId: targetBus.id,
        routeId: targetRoute.id,
        direction: payload.direction,
        progress: 0.01,
        passengers: pax,
        seatsTotal: seats,
        ticketPriceCop: getEffectiveTicketPrice(targetRoute.ticketPriceCop, prev.marketing),
        scheduledLabel: payload.scheduledDepartureHHMM,
        departureSimMinutes: prev.simMinutes,
        estimatedTotalMinutes: targetRoute.durationMinutes,
        passedPeajesCount: 0,
        coDriverId: payload.coDriverId,
        planillaCode,
        planillaSignedBy: payload.signedBy,
        restStopName:
          payload.plannedRestMinutes > 0
            ? `${payload.plannedRestStop || 'Paradero en ruta'} (${payload.plannedRestMinutes} min)`
            : undefined,
      };

      return {
        ...prev,
        drivers: updatedDrivers,
        fleet: prev.fleet.map((b) =>
          b.id === targetBus.id
            ? {
                ...b,
                status: 'en_ruta',
                assignedRouteId: targetRoute.id,
                driverId: payload.driverId,
                coDriverId: payload.coDriverId,
              }
            : b
        ),
        trips: [...prev.trips, newTrip],
        pendingPlanillas: [signedRecord, ...(prev.pendingPlanillas || [])].slice(0, 25),
      };
    });

    showNotice(
      payload.launchImmediately
        ? `Planilla ${planillaCode} firmada por ${payload.signedBy}. ${bus.plate} salió a carretera.`
        : `Planilla ${planillaCode} firmada. Salida programada a las ${payload.scheduledDepartureHHMM}.`
    );
  };

  const handleLaunchPlanillaNow = (planillaId: string) => {
    const pl = sim.pendingPlanillas?.find((p) => p.id === planillaId && p.status === 'pendiente');
    if (!pl) return;
    const bus = sim.fleet.find((b) => b.id === pl.busId);
    const route = sim.routes.find((r) => r.id === pl.routeId);
    if (!bus || !route || bus.status !== 'en_terminal') {
      showNotice('El bus de esta planilla ya se encuentra en ruta o en taller.');
      return;
    }
    setSim((prev) => {
      const targetBus = prev.fleet.find((b) => b.id === pl.busId);
      const targetRoute = prev.routes.find((r) => r.id === pl.routeId);
      if (!targetBus || !targetRoute || targetBus.status !== 'en_terminal') return prev;
      const model = BUS_MODELS.find((m) => m.id === targetBus.modelId);
      const originId = pl.direction === 'outbound' ? targetRoute.originId : targetRoute.destId;
      const office = prev.offices.find((o) => o.terminalId === originId);
      const bonus = office ? OFFICE_LEVEL_INFO[office.level].boardingBonus : 0.92;
      const clerkBoost = prev.clerks
        .filter((c) => c.assignedTerminalId === originId)
        .reduce((a, c) => a + c.boardingBoostPct, 0);
      const seats = model?.seats ?? 40;
      const pax = computePassengerLoad(
        targetRoute,
        seats,
        model?.comfortScore ?? 80,
        bonus,
        clerkBoost,
        prev.marketing,
        prev.reputation,
        prev.simMinutes,
        prev.activeEvents
      );
      const trip: ActiveTrip = {
        id: `trip-now-${Date.now()}`,
        busId: targetBus.id,
        routeId: targetRoute.id,
        direction: pl.direction,
        progress: 0.01,
        passengers: pax,
        seatsTotal: seats,
        ticketPriceCop: getEffectiveTicketPrice(targetRoute.ticketPriceCop, prev.marketing),
        scheduledLabel: pl.scheduledDepartureHHMM,
        departureSimMinutes: prev.simMinutes,
        estimatedTotalMinutes: targetRoute.durationMinutes,
        passedPeajesCount: 0,
        coDriverId: pl.coDriverId ?? targetBus.coDriverId ?? null,
        planillaCode: pl.planillaCode,
        planillaSignedBy: pl.signedBy,
        restStopName:
          pl.plannedRestMinutes > 0
            ? `${pl.plannedRestStop || 'Paradero en ruta'} (${pl.plannedRestMinutes} min)`
            : undefined,
      };
      return {
        ...prev,
        fleet: prev.fleet.map((b) =>
          b.id === targetBus.id
            ? {
                ...b,
                status: 'en_ruta',
                assignedRouteId: targetRoute.id,
                driverId: pl.driverId,
                coDriverId: pl.coDriverId ?? b.coDriverId,
              }
            : b
        ),
        trips: [...prev.trips, trip],
        pendingPlanillas: (prev.pendingPlanillas || []).map((item) =>
          item.id === planillaId ? { ...item, status: 'despachada' } : item
        ),
      };
    });
    showNotice(`Planilla ${pl.planillaCode} despachada de inmediato.`);
  };

  const handleCancelPlanilla = (planillaId: string) => {
    setSim((prev) => ({
      ...prev,
      pendingPlanillas: (prev.pendingPlanillas || []).map((p) =>
        p.id === planillaId ? { ...p, status: 'cancelada' } : p
      ),
    }));
    showNotice('Planilla cancelada antes de abordar.');
  };

  const handleTriggerTripRest = (tripId: string, minutes: number) => {
    setSim((prev) => {
      const trip = prev.trips.find((t) => t.id === tripId);
      const bus = trip ? prev.fleet.find((b) => b.id === trip.busId) : undefined;
      const route = trip ? prev.routes.find((r) => r.id === trip.routeId) : undefined;
      if (!trip || !bus || !route) return prev;
      const nearestStop =
        route.intermediateStops.length > 0
          ? route.intermediateStops[
              Math.min(
                route.intermediateStops.length - 1,
                Math.floor(trip.progress * route.intermediateStops.length)
              )
            ]?.name || 'Paradero de descanso'
          : 'Paradero de descanso';
      const { day, timeStr } = formatSimClock(prev.simMinutes);
      const drv = prev.drivers.find((d) => d.id === bus.driverId);
      const coDrvId = trip.coDriverId ?? bus.coDriverId;

      const restFeedback: FeedbackEntry | null = drv
        ? {
            id: `fb-rest-${Date.now()}`,
            authorName: drv.name,
            authorRole: 'conductor',
            busId: bus.id,
            busPlate: bus.plate,
            operatorName: bus.operatorName || route.operatorName || prev.companyName,
            routeId: route.id,
            routeLabel: route.corridorName,
            rating: 5,
            comment: `Parada de descanso de ${minutes} min en ${nearestStop}. Fatiga recuperada para continuar el viaje con seguridad.`,
            category: 'descanso',
            simDay: day,
            simTimeStr: timeStr,
          }
        : null;

      return {
        ...prev,
        drivers: prev.drivers.map((d) => {
          if (d.id === bus.driverId || d.id === coDrvId) {
            return {
              ...d,
              fatiguePct: Math.max(0, (d.fatiguePct ?? 25) - 35),
              drivingMinutesSinceRest: 0,
            };
          }
          return d;
        }),
        trips: prev.trips.map((t) =>
          t.id === tripId
            ? {
                ...t,
                restingUntilSimMinutes: prev.simMinutes + minutes,
                restStopName: nearestStop,
              }
            : t
        ),
        feedbacks: restFeedback
          ? [restFeedback, ...(prev.feedbacks || INITIAL_FEEDBACKS)].slice(0, 42)
          : prev.feedbacks,
      };
    });
    showNotice(`Descanso de ${minutes} min activado en paradero para la tripulación.`);
  };

  const handleRestDriverInTerminal = (driverId: string, hours: number) => {
    setSim((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId
          ? {
              ...d,
              fatiguePct: 0,
              drivingMinutesSinceRest: 0,
              restingUntilSimMinutes: prev.simMinutes + hours * 60,
            }
          : d
      ),
    }));
    showNotice(`Conductor programado en descanso reglamentario de ${hours}h en terminal.`);
  };

  const handleToggleManualDispatchOnly = () => {
    setSim((prev) => {
      const next = !(prev.manualDispatchOnly ?? true);
      return { ...prev, manualDispatchOnly: next };
    });
    showNotice(
      sim.manualDispatchOnly !== false
        ? 'Salidas automáticas Pinbus/RedBus activadas en horarios.'
        : 'Control manual activo: tú decides cuándo sale cada bus.'
    );
  };

  const handleBuyOffice = (terminalId: string) => {
    const term = COLOMBIA_TERMINALS.find((t) => t.id === terminalId);
    if (!term) return;
    if (sim.offices.some((o) => o.terminalId === terminalId)) return;
    if (sim.cashCop < term.officePurchasePriceCop) {
      showNotice('Saldo insuficiente para adquirir esta taquilla.');
      return;
    }

    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - term.officePurchasePriceCop,
      offices: [
        ...prev.offices,
        {
          terminalId,
          level: 1,
          hasOperationSite: false,
          ownsTerminalConcession: false,
          hasWorkshopBay: false,
          purchasedAtDay: day,
          dailyPassengersHandled: 0,
          totalRevenueGeneratedCop: 0,
        },
      ],
      ledger: [
        ...prev.ledger,
        {
          id: `led-off-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'oficina_terminal',
          description: `Compra de taquilla en ${term.name} (${term.city})`,
          amountCop: -term.officePurchasePriceCop,
        },
      ],
    }));
    showNotice(`Taquilla adquirida en ${term.city.replace(' D.C.', '')}.`);
  };

  const handleUpgradeOffice = (terminalId: string) => {
    const term = COLOMBIA_TERMINALS.find((t) => t.id === terminalId);
    const office = sim.offices.find((o) => o.terminalId === terminalId);
    if (!term || !office || office.level >= 3) return;
    const nextLevel = (office.level + 1) as 2 | 3;
    const cost = Math.round(
      term.officePurchasePriceCop * OFFICE_LEVEL_INFO[nextLevel].upgradeCostMultiplier
    );
    if (sim.cashCop < cost) return;

    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - cost,
      offices: prev.offices.map((o) =>
        o.terminalId === terminalId ? { ...o, level: nextLevel } : o
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-upg-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'oficina_terminal',
          description: `Ampliación a Nivel ${nextLevel} en ${term.city}`,
          amountCop: -cost,
        },
      ],
    }));
    showNotice(`Oficina en ${term.city.replace(' D.C.', '')} mejorada a Nivel ${nextLevel}.`);
  };

  const handleBuyOperationSite = (terminalId: string) => {
    const term = COLOMBIA_TERMINALS.find((t) => t.id === terminalId);
    const office = sim.offices.find((o) => o.terminalId === terminalId);
    if (!term || !office || office.hasOperationSite || sim.cashCop < term.sitePurchasePriceCop) {
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - term.sitePurchasePriceCop,
      offices: prev.offices.map((o) =>
        o.terminalId === terminalId ? { ...o, hasOperationSite: true } : o
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-site-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'oficina_terminal',
          description: `Compra de sitio de operación y patio en ${term.city}`,
          amountCop: -term.sitePurchasePriceCop,
        },
      ],
    }));
    showNotice(`Sitio de operación adquirido en ${term.city.replace(' D.C.', '')}.`);
  };

  const handleBuyWorkshopBay = (terminalId: string) => {
    const term = COLOMBIA_TERMINALS.find((t) => t.id === terminalId);
    const office = sim.offices.find((o) => o.terminalId === terminalId);
    if (!term || !office || office.hasWorkshopBay || sim.cashCop < WORKSHOP_BAY_COST_COP) {
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - WORKSHOP_BAY_COST_COP,
      offices: prev.offices.map((o) =>
        o.terminalId === terminalId ? { ...o, hasWorkshopBay: true } : o
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-wshop-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'mantenimiento',
          description: `Instalación de Bahía de Taller Propia en ${term.city}`,
          amountCop: -WORKSHOP_BAY_COST_COP,
        },
      ],
    }));
    showNotice(`Bahía de taller instalada en ${term.city.replace(' D.C.', '')}.`);
  };

  const handleBuyTerminalConcession = (terminalId: string) => {
    const term = COLOMBIA_TERMINALS.find((t) => t.id === terminalId);
    const office = sim.offices.find((o) => o.terminalId === terminalId);
    if (
      !term ||
      !office ||
      office.ownsTerminalConcession ||
      sim.cashCop < term.terminalBuyoutPriceCop
    ) {
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - term.terminalBuyoutPriceCop,
      offices: prev.offices.map((o) =>
        o.terminalId === terminalId
          ? { ...o, ownsTerminalConcession: true, hasOperationSite: true, hasWorkshopBay: true }
          : o
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-termbuy-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'oficina_terminal',
          description: `Adquisición total de concesión: ${term.name}`,
          amountCop: -term.terminalBuyoutPriceCop,
        },
      ],
    }));
    showNotice(`¡Ahora eres concesionario de ${term.name}!`);
  };

  const handleHireClerk = (terminalId: string, role: TicketClerk['role']) => {
    const existingCount = sim.clerks.filter((c) => c.assignedTerminalId === terminalId).length;
    if (existingCount >= 2) return;
    const name =
      COLOMBIAN_CLERK_NAMES[(sim.clerks.length + Math.floor(Math.random() * 5)) % COLOMBIAN_CLERK_NAMES.length];
    const newClerk: TicketClerk = {
      id: `clk-${Date.now()}`,
      name,
      role,
      dailySalaryCop: role === 'Despachador Senior' ? 95000 : 72000,
      boardingBoostPct: role === 'Despachador Senior' ? 12 : 7,
      assignedTerminalId: terminalId,
    };
    setSim((prev) => ({ ...prev, clerks: [...prev.clerks, newClerk] }));
    showNotice(`${name} contratado como ${role}.`);
  };

  const handleFireClerk = (clerkId: string) => {
    setSim((prev) => ({
      ...prev,
      clerks: prev.clerks.filter((c) => c.id !== clerkId),
    }));
    showNotice('Personal de taquilla desvinculado.');
  };

  const handleBuyBus = (modelId: string, homeTerminalId: string, nickname: string) => {
    const model = BUS_MODELS.find((m) => m.id === modelId);
    if (!model || sim.cashCop < model.priceCop) return;
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    const plate = generateColombianPlate();
    const freeDriver = sim.drivers.find((d) => !d.assignedBusId);
    const busId = `bus-${Date.now()}`;
    const newBus: OwnedBus = {
      id: busId,
      plate,
      nickname,
      operatorName: sim.companyName,
      modelId,
      homeTerminalId,
      assignedRouteId: sim.routes[0]?.id ?? null,
      driverId: freeDriver?.id ?? null,
      coDriverId: null,
      status: 'en_terminal',
      condition: 100,
      odometerKm: 0,
      totalRevenueCop: 0,
      totalFuelSpentCop: 0,
      totalTollsPaidCop: 0,
      totalMaintenanceSpentCop: 0,
      maintenanceProgress: 0,
      autoDispatch: false,
    };

    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - model.priceCop,
      fleet: [...prev.fleet, newBus],
      drivers: freeDriver
        ? prev.drivers.map((d) => (d.id === freeDriver.id ? { ...d, assignedBusId: busId } : d))
        : prev.drivers,
      ledger: [
        ...prev.ledger,
        {
          id: `led-bus-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'compra_bus',
          description: `Compra ${model.name} (${plate})`,
          amountCop: -model.priceCop,
        },
      ],
    }));
    showNotice(
      freeDriver
        ? `Unidad ${nickname} (${plate}) incorporada con conductor ${freeDriver.name}.`
        : `Unidad ${nickname} (${plate}) incorporada. Recuerda asignarle un conductor en Flota.`
    );
  };

  const handleAssignDriver = (busId: string, driverId: string | null) => {
    setSim((prev) => {
      const nextDrivers = prev.drivers.map((d) => {
        if (d.id === driverId) return { ...d, assignedBusId: busId };
        if (d.assignedBusId === busId) return { ...d, assignedBusId: null };
        return d;
      });
      const nextFleet = prev.fleet.map((b) => {
        if (b.id === busId) return { ...b, driverId };
        if (driverId && b.driverId === driverId) return { ...b, driverId: null };
        return b;
      });
      return { ...prev, drivers: nextDrivers, fleet: nextFleet };
    });
  };

  const handleAssignCoDriver = (busId: string, coDriverId: string | null) => {
    setSim((prev) => ({
      ...prev,
      fleet: prev.fleet.map((b) => {
        if (b.id === busId) {
          if (coDriverId && coDriverId === b.driverId) return b;
          return { ...b, coDriverId };
        }
        if (coDriverId && b.coDriverId === coDriverId) return { ...b, coDriverId: null };
        return b;
      }),
    }));
  };

  const handleHireDriver = (licenseType: 'C2' | 'C3') => {
    const name =
      COLOMBIAN_DRIVER_NAMES[
        (sim.drivers.length + Math.floor(Math.random() * 6)) % COLOMBIAN_DRIVER_NAMES.length
      ];
    const newDriver: Driver = {
      id: `drv-${Date.now()}`,
      name,
      licenseType,
      experienceYears: licenseType === 'C3' ? 10 : 5,
      dailySalaryCop: licenseType === 'C3' ? 135000 : 105000,
      fuelSavingsPct: licenseType === 'C3' ? 9 : 4,
      assignedBusId: null,
      fatiguePct: 0,
      drivingMinutesSinceRest: 0,
    };
    setSim((prev) => ({ ...prev, drivers: [...prev.drivers, newDriver] }));
    showNotice(`Conductor ${name} (${licenseType}) contratado.`);
  };

  const handleFireDriver = (driverId: string) => {
    setSim((prev) => ({
      ...prev,
      drivers: prev.drivers.filter((d) => d.id !== driverId),
      fleet: prev.fleet.map((b) => ({
        ...b,
        driverId: b.driverId === driverId ? null : b.driverId,
        coDriverId: b.coDriverId === driverId ? null : b.coDriverId,
      })),
    }));
    showNotice('Contrato de conductor finalizado.');
  };

  const handleSendToWorkshop = (busId: string, type: MaintenanceType) => {
    const bus = sim.fleet.find((b) => b.id === busId);
    const model = BUS_MODELS.find((m) => m.id === bus?.modelId);
    if (!bus || !model || bus.status !== 'en_terminal') return;
    const cost = estimateMaintenanceCost(bus, model, sim.offices, type);
    if (sim.cashCop < cost) {
      showNotice('Saldo insuficiente para ingresar este bus al taller.');
      return;
    }

    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - cost,
      fleet: prev.fleet.map((b) =>
        b.id === busId
          ? {
              ...b,
              status: 'mantenimiento',
              maintenanceProgress: 0.05,
              maintenanceType: type,
              totalMaintenanceSpentCop: b.totalMaintenanceSpentCop + cost,
            }
          : b
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-mnt-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'mantenimiento',
          description: `Ingreso a taller (${type}) para ${bus.plate}`,
          amountCop: -cost,
        },
      ],
    }));
    showNotice(`${bus.plate} ingresó al taller mecánico.`);
  };

  const handleSellBus = (busId: string) => {
    const bus = sim.fleet.find((b) => b.id === busId);
    const model = BUS_MODELS.find((m) => m.id === bus?.modelId);
    if (!bus || !model || bus.status === 'en_ruta' || sim.fleet.length <= 1) return;
    const resale = Math.round(model.priceCop * 0.62);
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop + resale,
      fleet: prev.fleet.filter((b) => b.id !== busId),
      drivers: prev.drivers.map((d) =>
        d.assignedBusId === busId ? { ...d, assignedBusId: null } : d
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-sell-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'compra_bus',
          description: `Venta de unidad ${bus.plate} (${model.name})`,
          amountCop: resale,
        },
      ],
    }));
    showNotice(`Unidad ${bus.plate} vendida por ${formatCOP(resale)}.`);
  };

  const handleSaveMinedRoute = (intel: MinedRouteIntel) => {
    setSim((prev) => ({
      ...prev,
      minedLibrary: [
        intel,
        ...prev.minedLibrary.filter(
          (m) => !(m.originId === intel.originId && m.destId === intel.destId)
        ),
      ],
    }));
    showNotice(`Corredor ${intel.corridorName} guardado en Minería de Datos.`);
  };

  const handleActivateRoute = (intel: MinedRouteIntel, chosenSchedules: string[]) => {
    const alreadyExists = sim.routes.some(
      (r) =>
        (r.originId === intel.originId && r.destId === intel.destId) ||
        (r.originId === intel.destId && r.destId === intel.originId)
    );
    if (alreadyExists) {
      setActiveTab('operaciones');
      return;
    }

    const newRoute: ActiveRoute = {
      id: `route-${intel.originId}-${intel.destId}-${Date.now()}`,
      originId: intel.originId,
      destId: intel.destId,
      corridorName: intel.corridorName,
      operatorName: intel.operators[0] || sim.companyName,
      terrainType: intel.terrainType,
      distanceKm: intel.distanceKm,
      durationMinutes: intel.durationMinutes,
      path: intel.path,
      ticketPriceCop: intel.avgTicketCop,
      pricingStrategy: 'estandar',
      peajes: intel.peajes,
      tollsCount: intel.estimatedTollsCount,
      totalTollCop: intel.estimatedTotalTollCop,
      dailyDemand: intel.dailyDemandEstimate,
      competitors: intel.operators,
      intermediateStops: intel.intermediateStops,
      viaWaypoints: intel.viaWaypoints,
      availableSchedules: intel.availableSchedules,
      selectedSchedules: chosenSchedules,
      parcelEnabled: true,
      totalTripsCompleted: 0,
      totalPeajesPaidCount: 0,
      totalTollsPaidCop: 0,
      totalFuelPaidCop: 0,
      totalRevenueCop: 0,
      isMinedFromWeb: true,
    };

    setSim((prev) => ({
      ...prev,
      routes: [...prev.routes, newRoute],
    }));
    setSelectedRouteId(newRoute.id);
    setActiveTab('operaciones');
    showNotice(`Ruta abierta: ${intel.corridorName} (${chosenSchedules.length} horarios)`);
  };

  const handleActivateAllRoutes = () => {
    const newMinedCount = sim.minedLibrary.filter(
      (intel) =>
        !sim.routes.some(
          (r) =>
            (r.originId === intel.originId && r.destId === intel.destId) ||
            (r.originId === intel.destId && r.destId === intel.originId)
        )
    ).length;
    const currentActiveRouteIds = new Set(sim.trips.map((t) => t.routeId));
    const idleRoutesCount = sim.routes.filter((r) => !currentActiveRouteIds.has(r.id)).length;
    const expectedLaunched = newMinedCount + idleRoutesCount;
    const expectedTotal = sim.routes.length + newMinedCount;

    setSim((prev) => {
      const nextRoutes: ActiveRoute[] = [...prev.routes];

      for (const intel of prev.minedLibrary) {
        const exists = nextRoutes.some(
          (r) =>
            (r.originId === intel.originId && r.destId === intel.destId) ||
            (r.originId === intel.destId && r.destId === intel.originId)
        );
        if (!exists) {
          const operator = intel.operators[0] || prev.companyName;
          const brand = getCompanyBrandColors(operator);
          nextRoutes.push({
            id: `route-${intel.originId}-${intel.destId}-${Date.now()}-${nextRoutes.length}`,
            originId: intel.originId,
            destId: intel.destId,
            corridorName: intel.corridorName,
            operatorName: operator,
            markerColor: brand.bg,
            markerAccent: brand.accent,
            markerTextColor: brand.text,
            terrainType: intel.terrainType,
            distanceKm: intel.distanceKm,
            durationMinutes: intel.durationMinutes,
            path: intel.path,
            viaWaypoints: intel.viaWaypoints,
            ticketPriceCop: intel.avgTicketCop,
            pricingStrategy: 'estandar',
            peajes: intel.peajes,
            tollsCount: intel.estimatedTollsCount,
            totalTollCop: intel.estimatedTotalTollCop,
            dailyDemand: intel.dailyDemandEstimate,
            competitors: intel.operators,
            intermediateStops: intel.intermediateStops,
            availableSchedules: intel.availableSchedules,
            selectedSchedules: intel.availableSchedules,
            parcelEnabled: true,
            totalTripsCompleted: 0,
            totalPeajesPaidCount: 0,
            totalTollsPaidCop: 0,
            totalFuelPaidCop: 0,
            totalRevenueCop: 0,
            isMinedFromWeb: true,
          });
        }
      }

      const nextFleet: OwnedBus[] = prev.fleet.map((b) => ({
        ...b,
        autoDispatch: b.assignedRouteId ? true : b.autoDispatch,
      }));
      const nextDrivers: Driver[] = [...prev.drivers];
      const nextTrips: ActiveTrip[] = [...prev.trips];

      const busyDriverIds = new Set<string>();
      for (const t of nextTrips) {
        const bus = nextFleet.find((b) => b.id === t.busId);
        if (bus?.driverId) busyDriverIds.add(bus.driverId);
        const coId = t.coDriverId ?? bus?.coDriverId;
        if (coId) busyDriverIds.add(coId);
      }

      const acquireDriver = (busId: string, excludeId?: string | null): Driver => {
        const idle = nextDrivers.find(
          (d) =>
            d.id !== excludeId &&
            !busyDriverIds.has(d.id) &&
            (!d.restingUntilSimMinutes || d.restingUntilSimMinutes <= prev.simMinutes)
        );
        if (idle) {
          busyDriverIds.add(idle.id);
          if (!idle.assignedBusId) idle.assignedBusId = busId;
          return idle;
        }
        const idx = nextDrivers.length;
        const created: Driver = {
          id: `drv-all-${Date.now()}-${idx}`,
          name: COLOMBIAN_DRIVER_NAMES[idx % COLOMBIAN_DRIVER_NAMES.length],
          licenseType: 'C3',
          experienceYears: 5 + (idx % 12),
          dailySalaryCop: 135000,
          fuelSavingsPct: 4 + (idx % 6),
          assignedBusId: busId,
          fatiguePct: 8,
          drivingMinutesSinceRest: 0,
        };
        nextDrivers.push(created);
        busyDriverIds.add(created.id);
        return created;
      };

      const activeRouteIds = new Set(nextTrips.map((t) => t.routeId));
      const existingPlates = new Set(nextFleet.map((b) => b.plate));

      nextRoutes.forEach((route, rIdx) => {
        if (activeRouteIds.has(route.id)) return;

        let candidateBus =
          nextFleet.find(
            (b) => b.status === 'en_terminal' && b.assignedRouteId === route.id
          ) ||
          nextFleet.find(
            (b) =>
              b.status === 'en_terminal' &&
              (!b.assignedRouteId || activeRouteIds.has(b.assignedRouteId))
          );

        if (!candidateBus) {
          const operator = route.operatorName || prev.companyName;
          const brand = getCompanyBrandColors(operator);
          const model =
            route.distanceKm > 420
              ? BUS_MODELS.find((m) => m.busClass === 'Doble Piso G8') || BUS_MODELS[0]
              : BUS_MODELS.find((m) => m.busClass === 'Preferencial Más') ||
                BUS_MODELS.find((m) => m.busClass === 'Intermunicipal Ejecutivo') ||
                BUS_MODELS[0];
          let plate = generateColombianPlate();
          let plateAttempts = 0;
          while (existingPlates.has(plate) && plateAttempts < 12) {
            plate = generateColombianPlate();
            plateAttempts += 1;
          }
          existingPlates.add(plate);
          candidateBus = {
            id: `bus-all-${Date.now()}-${rIdx}`,
            plate,
            nickname: `${operator.split(' ')[0]} ${100 + nextFleet.length}`,
            operatorName: operator,
            markerColor: route.markerColor || brand.bg,
            markerAccent: route.markerAccent || brand.accent,
            markerTextColor: route.markerTextColor || brand.text,
            modelId: model.id,
            homeTerminalId: route.originId,
            assignedRouteId: route.id,
            driverId: null,
            coDriverId: null,
            status: 'en_terminal',
            condition: 98,
            odometerKm: 12000 + rIdx * 450,
            totalRevenueCop: 0,
            totalFuelSpentCop: 0,
            totalTollsPaidCop: 0,
            totalMaintenanceSpentCop: 0,
            maintenanceProgress: 0,
            autoDispatch: true,
          };
          nextFleet.push(candidateBus);
        }

        const needsTwoDrivers = route.distanceKm > 300;
        if (!candidateBus.driverId || busyDriverIds.has(candidateBus.driverId)) {
          const drv = acquireDriver(candidateBus.id);
          candidateBus.driverId = drv.id;
        } else {
          busyDriverIds.add(candidateBus.driverId);
        }

        if (needsTwoDrivers) {
          if (
            !candidateBus.coDriverId ||
            candidateBus.coDriverId === candidateBus.driverId ||
            busyDriverIds.has(candidateBus.coDriverId)
          ) {
            const coDrv = acquireDriver(candidateBus.id, candidateBus.driverId);
            candidateBus.coDriverId = coDrv.id;
          } else {
            busyDriverIds.add(candidateBus.coDriverId);
          }
        }

        candidateBus.status = 'en_ruta';
        candidateBus.assignedRouteId = route.id;
        candidateBus.autoDispatch = true;
        candidateBus.condition = Math.max(85, candidateBus.condition);

        const model = BUS_MODELS.find((m) => m.id === candidateBus.modelId);
        const office = prev.offices.find((o) => o.terminalId === route.originId);
        const bonus = office ? OFFICE_LEVEL_INFO[office.level].boardingBonus : 0.92;
        const clerkBoost = prev.clerks
          .filter((c) => c.assignedTerminalId === route.originId)
          .reduce((a, c) => a + c.boardingBoostPct, 0);
        const seats = model?.seats ?? 40;
        const pax = computePassengerLoad(
          route,
          seats,
          model?.comfortScore ?? 80,
          bonus,
          clerkBoost,
          prev.marketing,
          prev.reputation,
          prev.simMinutes,
          prev.activeEvents
        );

        nextTrips.push({
          id: `trip-all-${Date.now()}-${rIdx}`,
          busId: candidateBus.id,
          routeId: route.id,
          direction: rIdx % 2 === 0 ? 'outbound' : 'inbound',
          progress: 0.04 + (rIdx % 9) * 0.04,
          passengers: pax,
          seatsTotal: seats,
          ticketPriceCop: getEffectiveTicketPrice(route.ticketPriceCop, prev.marketing),
          scheduledLabel: route.selectedSchedules[0] || '06:00',
          departureSimMinutes: prev.simMinutes,
          estimatedTotalMinutes: route.durationMinutes,
          passedPeajesCount: 0,
          coDriverId: needsTwoDrivers ? candidateBus.coDriverId ?? null : null,
        });
        activeRouteIds.add(route.id);
      });

      return {
        ...prev,
        manualDispatchOnly: false,
        routes: nextRoutes,
        fleet: nextFleet,
        drivers: nextDrivers,
        trips: nextTrips,
      };
    });

    showNotice(
      expectedLaunched > 0
        ? `${expectedLaunched} rutas despachadas. Red completa operando (${expectedTotal}/${expectedTotal} corredores activos).`
        : `Todas las rutas están activas y operando en carretera (${expectedTotal}/${expectedTotal}).`
    );
  };

  const handleUpdateRoutePricing = useCallback((routeId: string, strategy: PricingStrategy) => {
    setSim((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => {
        if (r.id !== routeId) return r;
        const basePrice = Math.max(24000, r.distanceKm * 245);
        const mult = strategy === 'economica' ? 0.85 : strategy === 'ejecutiva' ? 1.25 : 1.0;
        return {
          ...r,
          pricingStrategy: strategy,
          ticketPriceCop: Math.round((basePrice * mult) / 1000) * 1000,
        };
      }),
    }));
  }, []);

  const handleToggleRouteSchedule = useCallback((routeId: string, scheduleHour: string) => {
    setSim((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => {
        if (r.id !== routeId) return r;
        const exists = r.selectedSchedules.includes(scheduleHour);
        const next = exists
          ? r.selectedSchedules.filter((h) => h !== scheduleHour)
          : [...r.selectedSchedules, scheduleHour].sort();
        return { ...r, selectedSchedules: next };
      }),
    }));
  }, []);

  const handleToggleRouteParcel = useCallback((routeId: string) => {
    setSim((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId ? { ...r, parcelEnabled: !r.parcelEnabled } : r
      ),
    }));
  }, []);

  const handleUpgradeWebsite = () => {
    if (sim.marketing.websiteLevel >= 3) return;
    const nextLvl = (sim.marketing.websiteLevel + 1) as 1 | 2 | 3;
    const info = WEBSITE_LEVELS[nextLvl];
    if (sim.cashCop < info.costCop) return;
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - info.costCop,
      marketing: { ...prev.marketing, websiteLevel: nextLvl },
      ledger: [
        ...prev.ledger,
        {
          id: `led-web-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'marketing',
          description: `Mejora digital: ${info.name}`,
          amountCop: -info.costCop,
        },
      ],
    }));
    showNotice(`Página web actualizada a ${info.name} (+${info.demandBoostPct}% pasajeros).`);
  };

  const handleLaunchAdCampaign = (
    id: Exclude<MarketingState['activeAdCampaign'], 'ninguna'>
  ) => {
    const camp = AD_CAMPAIGNS.find((c) => c.id === id);
    if (!camp || sim.cashCop < camp.costCop) return;
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - camp.costCop,
      marketing: {
        ...prev.marketing,
        activeAdCampaign: id,
        adExpiresAtSimMinutes: prev.simMinutes + camp.durationDays * 1440,
      },
      ledger: [
        ...prev.ledger,
        {
          id: `led-ads-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'marketing',
          description: `Publicidad: ${camp.name}`,
          amountCop: -camp.costCop,
        },
      ],
    }));
    showNotice(`Campaña ${camp.name} activa por ${camp.durationDays} días.`);
  };

  const handleSetDiscount = (pct: MarketingState['discountCodePct']) => {
    setSim((prev) => ({
      ...prev,
      marketing: { ...prev.marketing, discountCodePct: pct },
    }));
    showNotice(pct === 0 ? 'Tarifas comerciales sin descuento.' : `Código ${pct}% OFF activado.`);
  };

  const handleTriggerDynamicEvent = () => {
    const activeRouteIds = new Set(sim.trips.map((t) => t.routeId));
    const candidateRoutes = sim.routes.filter((r) => activeRouteIds.has(r.id));
    const poolRoutes = candidateRoutes.length > 0 ? candidateRoutes : sim.routes;
    const targetRoute = poolRoutes[Math.floor(Math.random() * poolRoutes.length)];
    const tpl =
      ROAD_INCIDENT_TEMPLATES[Math.floor(Math.random() * ROAD_INCIDENT_TEMPLATES.length)];

    if (targetRoute) {
      const originTerm = COLOMBIA_TERMINALS.find((t) => t.id === targetRoute.originId);
      const prog = 0.25 + Math.random() * 0.5;
      const pathIdx =
        targetRoute.path.length > 1
          ? Math.min(
              targetRoute.path.length - 1,
              Math.max(0, Math.round(prog * (targetRoute.path.length - 1)))
            )
          : 0;
      const coords = targetRoute.path[pathIdx] ?? originTerm?.coords;
      const { day, timeStr } = formatSimClock(sim.simMinutes);
      const autoBypass =
        Boolean(sim.autoDetourEnabled) && tpl.roadClosureLevel === 'cierre_total' && sim.cashCop >= 65000;

      const newEvt: DynamicEvent = {
        id: `evt-manual-${Date.now()}`,
        title: tpl.title,
        description: tpl.description,
        affectedRegion: originTerm?.region ?? 'Andina',
        demandMultiplier: tpl.demandMultiplier,
        speedMultiplier: tpl.speedMultiplier,
        severity: 'alerta',
        expiresAtSimMinutes: sim.simMinutes + (tpl.roadClosureLevel === 'cierre_total' ? 420 : 300),
        incidentType: tpl.incidentType,
        roadClosureLevel: tpl.roadClosureLevel,
        affectedRouteId: targetRoute.id,
        coords,
        progressOnRoute: prog,
        detourActive: autoBypass,
        delayMinutesEstimate: tpl.delayMinutesEstimate,
      };

      setSim((prev) => ({
        ...prev,
        cashCop: autoBypass ? prev.cashCop - 65000 : prev.cashCop,
        activeEvents: [newEvt, ...prev.activeEvents.filter((e) => e.affectedRouteId !== targetRoute.id)].slice(
          0,
          3
        ),
        ledger: autoBypass
          ? [
              ...prev.ledger,
              {
                id: `led-autodet-man-${Date.now()}`,
                day,
                timeLabel: timeStr,
                category: 'mitigacion_vial',
                description: `Desvío automático en ${targetRoute.corridorName} (ACPM vía alterna)`,
                amountCop: -65000,
              },
            ]
          : prev.ledger,
      }));
      setSelectedRouteId(targetRoute.id);
      showNotice(
        autoBypass
          ? `Incidente en ${targetRoute.corridorName}: desvío automático activado.`
          : `Alerta vial en ${targetRoute.corridorName}: ${tpl.title}`
      );
      return;
    }

    const pick = DYNAMIC_EVENT_POOL[Math.floor(Math.random() * DYNAMIC_EVENT_POOL.length)];
    const newEvt: DynamicEvent = {
      ...pick,
      id: `evt-manual-${Date.now()}`,
      expiresAtSimMinutes: sim.simMinutes + 720,
    };
    setSim((prev) => ({
      ...prev,
      activeEvents: [newEvt, ...prev.activeEvents.filter((e) => e.title !== pick.title)].slice(
        0,
        3
      ),
    }));
    showNotice(`Novedad nacional: ${pick.title}`);
  };

  const handleToggleAutoDetour = () => {
    setSim((prev) => {
      const next = !prev.autoDetourEnabled;
      return { ...prev, autoDetourEnabled: next };
    });
    showNotice(
      !sim.autoDetourEnabled
        ? 'Desvío automático activado ante cierres totales ($65.000 COP ACPM).'
        : 'Desvío automático desactivado (modo manual).'
    );
  };

  const handleActivateDetour = (eventId: string) => {
    const ev = sim.activeEvents.find((e) => e.id === eventId);
    if (!ev || ev.detourActive) return;
    if (sim.cashCop < 65000) {
      showNotice('Saldo insuficiente para costear ACPM de vía alterna ($65.000 COP).');
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - 65000,
      activeEvents: prev.activeEvents.map((e) =>
        e.id === eventId
          ? {
              ...e,
              detourActive: true,
              delayMinutesEstimate: Math.max(15, Math.round((e.delayMinutesEstimate ?? 60) * 0.4)),
            }
          : e
      ),
      trips: prev.trips.map((t) =>
        ev.affectedRouteId && t.routeId === ev.affectedRouteId ? { ...t, usingDetour: true } : t
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-det-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'mitigacion_vial',
          description: `Desvío por vía alterna: ${ev.title}`,
          amountCop: -65000,
        },
      ],
    }));
    showNotice('Desvío por vía alterna activado; la flota continúa al 82% de velocidad.');
  };

  const handleDispatchReliefBus = (eventId: string) => {
    const ev = sim.activeEvents.find((e) => e.id === eventId);
    if (!ev || ev.reliefDispatched) return;
    if (sim.cashCop < 95000) {
      showNotice('Saldo insuficiente para enviar bus de relevo ($95.000 COP).');
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - 95000,
      activeEvents: prev.activeEvents.map((e) =>
        e.id === eventId
          ? {
              ...e,
              reliefDispatched: true,
              delayMinutesEstimate: Math.max(10, Math.round((e.delayMinutesEstimate ?? 60) * 0.45)),
              expiresAtSimMinutes: Math.max(
                prev.simMinutes + 45,
                e.expiresAtSimMinutes - 140
              ),
            }
          : e
      ),
      trips: prev.trips.map((t) =>
        ev.affectedRouteId && t.routeId === ev.affectedRouteId
          ? {
              ...t,
              delayMinutes: Math.round((t.delayMinutes ?? 0) * 0.4),
              progress: Math.min(0.96, t.progress + 0.08),
            }
          : t
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-rel-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'mitigacion_vial',
          description: `Despacho de bus de relevo / asistencia: ${ev.title}`,
          amountCop: -95000,
        },
      ],
    }));
    showNotice('Bus de relevo despachado desde terminal cercana. Retraso reducido 60%.');
  };

  const handleCompensatePassengers = (eventId: string) => {
    const ev = sim.activeEvents.find((e) => e.id === eventId);
    if (!ev || ev.passengersCompensated) return;
    if (sim.cashCop < 40000) {
      showNotice('Saldo insuficiente para emitir bonos de compensación ($40.000 COP).');
      return;
    }
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - 40000,
      reputation: Math.min(100, Number((prev.reputation + 1.5).toFixed(1))),
      activeEvents: prev.activeEvents.map((e) =>
        e.id === eventId ? { ...e, passengersCompensated: true } : e
      ),
      ledger: [
        ...prev.ledger,
        {
          id: `led-comp-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'mitigacion_vial',
          description: `Bono de refrigerio y compensación a viajeros: ${ev.title}`,
          amountCop: -40000,
        },
      ],
    }));
    showNotice('Bono de compensación entregado a pasajeros (+1.5 reputación).');
  };

  const handleShiftRouteSchedule = (routeId: string) => {
    setSim((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => {
        if (r.id !== routeId) return r;
        const shifted = r.selectedSchedules
          .map((hhmm) => computeClockAfterOffset(hhmm, 30).timeStr)
          .sort();
        return { ...r, selectedSchedules: shifted };
      }),
    }));
    showNotice('Salidas programadas ajustadas +30 min para evitar congestión en vía.');
  };

  const handleTakeLoan = (amountCop: number) => {
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop + amountCop,
      debtCop: prev.debtCop + amountCop,
      ledger: [
        ...prev.ledger,
        {
          id: `led-loan-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'credito',
          description: 'Desembolso crédito de expansión empresarial',
          amountCop,
        },
      ],
    }));
    showNotice(`Crédito aprobado por ${formatCOP(amountCop)}.`);
  };

  const handleRepayLoan = (amountCop: number) => {
    if (sim.cashCop < amountCop || sim.debtCop <= 0) return;
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop - amountCop,
      debtCop: Math.max(0, prev.debtCop - amountCop),
      ledger: [
        ...prev.ledger,
        {
          id: `led-repay-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'credito',
          description: 'Abono a crédito empresarial',
          amountCop: -amountCop,
        },
      ],
    }));
    showNotice(`Abono realizado por ${formatCOP(amountCop)}.`);
  };

  const handleSelectCompany = (companyName: string, unlockHqTerminalId?: string) => {
    setSim((prev) => {
      let nextOffices = prev.offices;
      if (unlockHqTerminalId && !prev.offices.some((o) => o.terminalId === unlockHqTerminalId)) {
        nextOffices = [
          ...prev.offices,
          {
            terminalId: unlockHqTerminalId,
            level: 1,
            hasOperationSite: false,
            ownsTerminalConcession: false,
            hasWorkshopBay: false,
            purchasedAtDay: Math.floor(prev.simMinutes / 1440) + 1,
            dailyPassengersHandled: 0,
            totalRevenueGeneratedCop: 0,
          },
        ];
      }
      return {
        ...prev,
        companyName,
        offices: nextOffices,
      };
    });
    showNotice(`Operando ahora como ${companyName}`);
  };

  const handleClaimMission = (
    missionId: string,
    rewardCashCop: number,
    rewardReputation: number,
    title: string
  ) => {
    if (sim.claimedMissionIds?.includes(missionId)) return;
    const { day, timeStr } = formatSimClock(sim.simMinutes);
    setSim((prev) => ({
      ...prev,
      cashCop: prev.cashCop + rewardCashCop,
      reputation: Math.min(100, Number((prev.reputation + rewardReputation).toFixed(1))),
      claimedMissionIds: [...(prev.claimedMissionIds || []), missionId],
      ledger: [
        ...prev.ledger,
        {
          id: `led-mis-${Date.now()}`,
          day,
          timeLabel: timeStr,
          category: 'premio_mision',
          description: `Premio de misión cumplida: ${title}`,
          amountCop: rewardCashCop,
        },
      ],
    }));
    showNotice(
      `Misión "${title}" cobrada: +${formatCOP(rewardCashCop)} y +${rewardReputation} reputación.`
    );
  };

  const clock = formatSimClock(sim.simMinutes);
  const companyProgress = useMemo(
    () => computeCompanyProgress(sim.routes, sim.fleet, sim.offices, sim.reputation),
    [sim.routes, sim.fleet, sim.offices, sim.reputation]
  );

  const operationalTotals = useMemo(
    () =>
      sim.ledger.reduce(
        (acc, entry) => {
          if (
            entry.category === 'tiquetes' ||
            entry.category === 'encomiendas' ||
            entry.category === 'concesion_terminal' ||
            entry.category === 'premio_mision'
          ) {
            acc.income += entry.amountCop;
          } else if (
            entry.category === 'acpm' ||
            entry.category === 'peajes' ||
            entry.category === 'tasa_terminal' ||
            entry.category === 'mantenimiento' ||
            entry.category === 'nomina' ||
            entry.category === 'marketing' ||
            entry.category === 'mitigacion_vial'
          ) {
            acc.expense += Math.abs(entry.amountCop);
          }
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [sim.ledger]
  );
  const netProfitLossCop = operationalTotals.income - operationalTotals.expense;
  const isNetProfit = netProfitLossCop >= 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {gmpQuotaError && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Bar Contract: 3 zones */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('operaciones')}
            className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Rutas de Colombia
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium text-slate-600">
            {(
              [
                { id: 'operaciones', label: 'Operaciones' },
                { id: 'mineria', label: 'Rutas y Minería' },
                { id: 'terminales', label: 'Terminales' },
                { id: 'flota', label: 'Flota y Taller' },
                { id: 'finanzas', label: 'Finanzas y Web' },
              ] as Array<{ id: NavTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-blue-700 text-slate-950 font-semibold'
                    : 'border-transparent hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setDispatchRouteId(null);
                setDispatchScheduleHHMM(null);
                setDispatchOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Firmar Planilla y Salir
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Simulation Control Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setCompanyModalOpen(true)}
              className="inline-flex items-center gap-2.5 px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <CompanyLogo name={sim.companyName} size="sm" />
              <span className="font-semibold text-slate-900">{sim.companyName}</span>
              <span className="text-blue-700 font-medium">Cambiar empresa</span>
            </button>

            <div className="flex items-center gap-2 text-slate-600 tabular-nums">
              <span className="font-semibold text-slate-900">Día {clock.day}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-slate-900">{clock.timeStr}</span>
              <span aria-hidden="true">·</span>
              <span>{clock.periodLabel}</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {([0, 1, 5, 20, 60] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSim((prev) => ({ ...prev, speed: spd }))}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors inline-flex items-center gap-1 ${
                    sim.speed === spd
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {spd === 0 ? (
                    <>
                      <Pause className="w-3 h-3" /> Pausa
                    </>
                  ) : spd === 1 ? (
                    <>
                      <Play className="w-3 h-3" /> 1x
                    </>
                  ) : (
                    <>
                      <FastForward className="w-3 h-3" /> {spd}x
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 tabular-nums">
            <div>
              <span className="text-slate-500 mr-1.5">Rango:</span>
              <span className="font-semibold text-amber-700">
                Nv.{companyProgress.level} · {companyProgress.rankTitle}
              </span>
            </div>
            <div>
              <span className="text-slate-500 mr-1.5">Caja disponible:</span>
              <span className="font-mono font-bold text-slate-900 text-sm">
                {formatCOP(sim.cashCop)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 mr-1.5">Ganancias / Pérdidas:</span>
              <span
                className={`font-mono font-bold text-sm ${
                  isNetProfit ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {isNetProfit ? 'Utilidad +' : 'Pérdida -'}
                {formatCOP(Math.abs(netProfitLossCop))}
              </span>
            </div>
            <div>
              <span className="text-slate-500 mr-1.5">Reputación:</span>
              <span className="font-mono font-semibold text-blue-700">
                {Math.round(sim.reputation)}/100
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'operaciones' && (
          <OperationsView
            companyName={sim.companyName}
            reputation={sim.reputation}
            offices={sim.offices}
            fleet={sim.fleet}
            drivers={sim.drivers}
            routes={sim.routes}
            trips={sim.trips}
            pendingPlanillas={sim.pendingPlanillas || []}
            feedbacks={sim.feedbacks || INITIAL_FEEDBACKS}
            activeEvents={sim.activeEvents}
            simMinutes={sim.simMinutes}
            autoDetourEnabled={Boolean(sim.autoDetourEnabled)}
            manualDispatchOnly={sim.manualDispatchOnly ?? false}
            netProfitLossCop={netProfitLossCop}
            totalOperationalIncomeCop={operationalTotals.income}
            totalOperationalExpenseCop={operationalTotals.expense}
            claimedMissionIds={sim.claimedMissionIds || []}
            lastArrivalBanner={lastArrivalBanner}
            selectedTerminalId={selectedTerminalId}
            selectedRouteId={selectedRouteId}
            selectedTripId={selectedTripId}
            onSelectTerminal={handleSelectTerminalStable}
            onSelectRoute={handleSelectRouteStable}
            onSelectTrip={handleSelectTrip}
            onOpenDispatch={handleOpenDispatchStable}
            onLaunchPlanillaNow={handleLaunchPlanillaNow}
            onCancelPlanilla={handleCancelPlanilla}
            onTriggerTripRest={handleTriggerTripRest}
            onToggleAutoDispatch={handleToggleAutoDispatchStable}
            onToggleManualDispatchOnly={handleToggleManualDispatchOnly}
            onActivateAllRoutes={handleActivateAllRoutes}
            onUpdateRoutePricing={handleUpdateRoutePricing}
            onToggleRouteSchedule={handleToggleRouteSchedule}
            onToggleRouteParcel={handleToggleRouteParcel}
            onTriggerDynamicEvent={handleTriggerDynamicEvent}
            onToggleAutoDetour={handleToggleAutoDetour}
            onActivateDetour={handleActivateDetour}
            onDispatchReliefBus={handleDispatchReliefBus}
            onCompensatePassengers={handleCompensatePassengers}
            onShiftRouteSchedule={handleShiftRouteSchedule}
            onClaimMission={handleClaimMission}
            onNavigateTab={handleNavigateTabStable}
          />
        )}

        {activeTab === 'mineria' && (
          <MiningHub
            minedLibrary={sim.minedLibrary}
            activeRoutes={sim.routes}
            offices={sim.offices}
            cashCop={sim.cashCop}
            onSaveMinedRoute={handleSaveMinedRoute}
            onActivateRoute={handleActivateRoute}
            onBuyOffice={handleBuyOffice}
          />
        )}

        {activeTab === 'terminales' && (
          <TerminalsView
            offices={sim.offices}
            clerks={sim.clerks}
            cashCop={sim.cashCop}
            terminalIntel={sim.terminalIntel}
            onBuyOffice={handleBuyOffice}
            onUpgradeOffice={handleUpgradeOffice}
            onBuyOperationSite={handleBuyOperationSite}
            onBuyTerminalConcession={handleBuyTerminalConcession}
            onBuyWorkshopBay={handleBuyWorkshopBay}
            onHireClerk={handleHireClerk}
            onFireClerk={handleFireClerk}
            onSaveTerminalIntel={(intel: TerminalScrapedIntel) =>
              setSim((prev) => ({
                ...prev,
                terminalIntel: { ...prev.terminalIntel, [intel.terminalId]: intel },
              }))
            }
          />
        )}

        {activeTab === 'flota' && (
          <FleetView
            fleet={sim.fleet}
            routes={sim.routes}
            offices={sim.offices}
            drivers={sim.drivers}
            feedbacks={sim.feedbacks || INITIAL_FEEDBACKS}
            simMinutes={sim.simMinutes}
            cashCop={sim.cashCop}
            onBuyBus={handleBuyBus}
            onAssignRoute={(busId, routeId) =>
              setSim((prev) => ({
                ...prev,
                fleet: prev.fleet.map((b) =>
                  b.id === busId ? { ...b, assignedRouteId: routeId } : b
                ),
              }))
            }
            onAssignDriver={handleAssignDriver}
            onAssignCoDriver={handleAssignCoDriver}
            onRestDriver={handleRestDriverInTerminal}
            onToggleAutoDispatch={(busId) =>
              setSim((prev) => ({
                ...prev,
                fleet: prev.fleet.map((b) =>
                  b.id === busId ? { ...b, autoDispatch: !b.autoDispatch } : b
                ),
              }))
            }
            onSendToWorkshop={handleSendToWorkshop}
            onBuyWorkshopBay={handleBuyWorkshopBay}
            onHireDriver={handleHireDriver}
            onFireDriver={handleFireDriver}
            onSellBus={handleSellBus}
          />
        )}

        {activeTab === 'finanzas' && (
          <FinanceView
            cashCop={sim.cashCop}
            debtCop={sim.debtCop}
            routes={sim.routes}
            ledger={sim.ledger}
            marketing={sim.marketing}
            drivers={sim.drivers}
            clerks={sim.clerks}
            simMinutes={sim.simMinutes}
            onUpgradeWebsite={handleUpgradeWebsite}
            onLaunchAdCampaign={handleLaunchAdCampaign}
            onSetDiscount={handleSetDiscount}
            onTakeLoan={handleTakeLoan}
            onRepayLoan={handleRepayLoan}
            onResetSimulation={() => {
              const fresh = createInitialSimulationState();
              setSim(fresh);
              showNotice('Empresa reiniciada con capital inicial de $2.850.000.000 COP.');
            }}
          />
        )}
      </main>

      {/* Modals */}
      <DispatchModal
        isOpen={dispatchOpen}
        routes={sim.routes}
        fleet={sim.fleet}
        drivers={sim.drivers}
        simMinutes={sim.simMinutes}
        preselectedRouteId={dispatchRouteId}
        preselectedScheduleHHMM={dispatchScheduleHHMM}
        onClose={() => setDispatchOpen(false)}
        onSignPlanillaAndDispatch={handleSignPlanillaAndDispatch}
        onRestDriverInTerminal={handleRestDriverInTerminal}
      />

      <CompanySelectorModal
        isOpen={companyModalOpen}
        currentCompanyName={sim.companyName}
        onClose={() => setCompanyModalOpen(false)}
        onSelectCompany={handleSelectCompany}
      />

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg border border-slate-700">
          {notice}
        </div>
      )}
    </div>
  );
}
