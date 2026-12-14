import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CarFront,
  CheckCircle2,
  Clock,
  Coffee,
  Construction,
  FileSignature,
  GitFork,
  MessageSquareQuote,
  Mountain,
  Navigation,
  Package,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Truck,
  Users,
  Utensils,
} from 'lucide-react';
import { BUS_MODELS, COLOMBIA_TERMINALS } from '../data/colombiaData';
import {
  ActiveRoute,
  ActiveTrip,
  Driver,
  DynamicEvent,
  FeedbackEntry,
  OwnedBus,
  OwnedOffice,
  PricingStrategy,
  SignedPlanilla,
} from '../types/sim';
import {
  computeClockAfterOffset,
  formatCOP,
  formatDuration,
  formatSimClock,
  getMealPeriodLabel,
  getRouteViaSummary,
} from '../utils/format';
import { buildPinbusRedbusSlots } from '../utils/pinbusSchedules';
import { ColombiaMap } from './ColombiaMap';
import { CompanyLogo } from './CompanyLogo';
import { computeCompanyProgress, computeGameMissions } from '../utils/gameProgression';

const TERMINAL_CITY_BY_ID: Record<string, string> = Object.fromEntries(
  COLOMBIA_TERMINALS.map((t) => [t.id, t.city.replace(' D.C.', '')])
);

const getTerminalCityName = (id: string) => TERMINAL_CITY_BY_ID[id] || id;

interface RoutesSchedulesPanelProps {
  routes: ActiveRoute[];
  fleet: OwnedBus[];
  onSelectRoute: (id: string) => void;
  onOpenDispatch: (routeId?: string, scheduleHHMM?: string) => void;
  onToggleRouteParcel: (routeId: string) => void;
  onToggleRouteSchedule: (routeId: string, scheduleHour: string) => void;
  onUpdateRoutePricing: (routeId: string, strategy: PricingStrategy) => void;
  onToggleAutoDispatch: (busId: string) => void;
  onNavigateTab: (tab: 'mineria' | 'terminales' | 'flota' | 'finanzas') => void;
}

const RoutesSchedulesPanel = memo<RoutesSchedulesPanelProps>(
  ({
    routes,
    fleet,
    onSelectRoute,
    onOpenDispatch,
    onToggleRouteParcel,
    onToggleRouteSchedule,
    onUpdateRoutePricing,
    onToggleAutoDispatch,
    onNavigateTab,
  }) => {
    const [showAllRoutesList, setShowAllRoutesList] = useState(false);

    const busesByRouteId = useMemo(() => {
      const map: Record<string, OwnedBus[]> = {};
      fleet.forEach((b) => {
        if (!b.assignedRouteId) return;
        if (!map[b.assignedRouteId]) map[b.assignedRouteId] = [];
        map[b.assignedRouteId].push(b);
      });
      return map;
    }, [fleet]);

    const visibleRoutes = useMemo(
      () => (showAllRoutesList ? routes : routes.slice(0, 18)),
      [routes, showAllRoutesList]
    );

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              Rutas y horarios reales Pinbus / RedBus ({routes.length})
            </h2>
            <p className="text-xs text-slate-500">
              Haz clic en un horario para firmar planilla de salida a esa hora
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('mineria')}
            className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Crear más rutas <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
          {visibleRoutes.map((route) => {
            const assignedBuses = busesByRouteId[route.id] || [];
            const slots = buildPinbusRedbusSlots(route).slice(0, 6);
            return (
              <div key={route.id} className="py-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectRoute(route.id)}
                      className="text-sm font-semibold text-slate-900 hover:text-blue-700 text-left inline-flex items-center gap-1.5"
                    >
                      {route.operatorName && <CompanyLogo name={route.operatorName} size="sm" />}
                      <span>
                        {getTerminalCityName(route.originId)} – {getTerminalCityName(route.destId)}
                        {route.operatorName ? ` (${route.operatorName})` : ''}
                      </span>
                    </button>
                    <p className="text-[11px] font-semibold text-blue-800 mt-0.5">
                      {getRouteViaSummary(route)}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {route.distanceKm} km · {formatDuration(route.durationMinutes)} ·{' '}
                      {route.peajes.length} peajes ({formatCOP(route.totalTollCop)})
                      {route.distanceKm > 300 && (
                        <span className="text-amber-800 font-semibold ml-1.5">
                          · <Users className="w-3 h-3 inline mr-0.5" />2 conductores
                        </span>
                      )}
                    </p>
                    {route.intermediateStops.length > 0 && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Pueblos: {route.intermediateStops.map((s) => s.name).join(' · ')}
                      </p>
                    )}
                    {(() => {
                      const mealStops = route.intermediateStops.filter((s) => s.isMealStop);
                      if (mealStops.length === 0) return null;
                      const refHour = route.selectedSchedules[0] || route.availableSchedules[0] || '06:00';
                      return (
                        <p className="text-[11px] text-amber-800 mt-0.5 flex items-center gap-1 flex-wrap">
                          <Utensils className="w-3 h-3 shrink-0" />
                          <span>
                            Paraderos comida:{' '}
                            {mealStops
                              .map((ms) => {
                                const mins = Math.round(ms.progressOnRoute * route.durationMinutes);
                                const clk = computeClockAfterOffset(refHour, mins);
                                return `${ms.name} (${getMealPeriodLabel(clk.hour)} ~${clk.timeStr})`;
                              })
                              .join(' · ')}
                          </span>
                        </p>
                      );
                    })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDispatch(route.id)}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Firmar planilla
                  </button>
                </div>

                {/* Real Pinbus / RedBus Schedules */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3" /> Salidas Pinbus / RedBus (clic para programar):
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleRouteParcel(route.id)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                        route.parcelEnabled
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Package className="w-3 h-3" />
                      Encomiendas {route.parcelEnabled ? 'Sí' : 'No'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {slots.map((slot) => {
                      const active = route.selectedSchedules.includes(slot.departureHHMM);
                      return (
                        <button
                          key={slot.departureHHMM}
                          type="button"
                          onClick={() => {
                            onToggleRouteSchedule(route.id, slot.departureHHMM);
                            onOpenDispatch(route.id, slot.departureHHMM);
                          }}
                          title={`${slot.platformSource} · ${slot.serviceTier} · ${formatCOP(
                            slot.fareCop
                          )}`}
                          className={`px-2 py-0.5 rounded font-mono text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-blue-500'
                          }`}
                        >
                          {slot.departureHHMM}→{slot.arrivalHHMM}{' '}
                          <span className="opacity-75 text-[10px]">
                            ({slot.platformSource === 'Pinbus' ? 'PB' : 'RB'})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pricing */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
                    {(['economica', 'estandar', 'ejecutiva'] as PricingStrategy[]).map((strat) => (
                      <button
                        key={strat}
                        type="button"
                        onClick={() => onUpdateRoutePricing(route.id, strat)}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                          route.pricingStrategy === strat
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {strat === 'economica'
                          ? 'Económica'
                          : strat === 'estandar'
                          ? 'Estándar'
                          : 'Ejecutiva'}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCOP(route.ticketPriceCop)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {route.competitors.slice(0, 4).map((comp) => (
                      <span key={comp} title={comp} className="inline-flex items-center">
                        <CompanyLogo name={comp} size="sm" />
                      </span>
                    ))}
                  </div>

                  {assignedBuses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {assignedBuses.map((bus) => {
                        const model = BUS_MODELS.find((m) => m.id === bus.modelId);
                        return (
                          <button
                            key={bus.id}
                            type="button"
                            onClick={() => onToggleAutoDispatch(bus.id)}
                            title={
                              bus.autoDispatch
                                ? 'Auto-despacho activo (clic para pasar a control manual)'
                                : 'Despacho manual (clic para activar auto)'
                            }
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                          >
                            {bus.autoDispatch ? (
                              <Play className="w-2.5 h-2.5 text-emerald-600" />
                            ) : (
                              <Pause className="w-2.5 h-2.5 text-slate-400" />
                            )}
                            <span className="font-mono">{bus.plate}</span>
                            <span className="text-slate-400">·</span>
                            <span>{model?.seats ?? 40}p</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {routes.length > 18 && (
          <div className="pt-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllRoutesList((v) => !v)}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              {showAllRoutesList
                ? 'Mostrar menos rutas (18)'
                : `Ver todas las ${routes.length} rutas`}
            </button>
          </div>
        )}
      </div>
    );
  }
);
RoutesSchedulesPanel.displayName = 'RoutesSchedulesPanel';

const FeedbackPanelCard = memo<{ feedbacks: FeedbackEntry[] }>(({ feedbacks }) => {
  const [feedbackFilter, setFeedbackFilter] = useState<'todos' | 'conductor' | 'pasajero'>('todos');

  const avgRating = useMemo(
    () =>
      feedbacks.length > 0
        ? (feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length).toFixed(1)
        : '5.0',
    [feedbacks]
  );

  const driverCount = useMemo(
    () => feedbacks.filter((f) => f.authorRole === 'conductor').length,
    [feedbacks]
  );

  const visibleFeedbacks = useMemo(
    () =>
      feedbacks
        .filter((f) => feedbackFilter === 'todos' || f.authorRole === feedbackFilter)
        .slice(0, 9),
    [feedbacks, feedbackFilter]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <MessageSquareQuote className="w-4 h-4 text-blue-700 shrink-0" />
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              Opiniones de conductores y pasajeros
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              Calificación promedio: <strong className="text-slate-900">{avgRating}/5.0</strong> ·{' '}
              {driverCount} reportes de conductores · {feedbacks.length - driverCount} reseñas de
              pasajeros
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'todos', label: 'Todas' },
              { id: 'conductor', label: 'Conductores' },
              { id: 'pasajero', label: 'Pasajeros' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFeedbackFilter(tab.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                feedbackFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        {visibleFeedbacks.map((fb) => (
          <div key={fb.id} className="p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CompanyLogo name={fb.operatorName} size="sm" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{fb.authorName}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {fb.authorRole === 'conductor' ? 'Conductor' : 'Pasajero'} · {fb.busPlate} ·{' '}
                    {fb.routeLabel}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-amber-600 shrink-0 tabular-nums">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                {fb.rating}/5
              </span>
            </div>

            <p className="text-slate-700 leading-relaxed">{fb.comment}</p>

            <p className="text-[11px] text-slate-400 tabular-nums">
              {fb.operatorName} · Día {fb.simDay} {fb.simTimeStr}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
});
FeedbackPanelCard.displayName = 'FeedbackPanelCard';

interface OperationsViewProps {
  companyName: string;
  reputation: number;
  offices: OwnedOffice[];
  fleet: OwnedBus[];
  drivers: Driver[];
  routes: ActiveRoute[];
  trips: ActiveTrip[];
  pendingPlanillas: SignedPlanilla[];
  feedbacks: FeedbackEntry[];
  activeEvents: DynamicEvent[];
  simMinutes: number;
  autoDetourEnabled: boolean;
  manualDispatchOnly: boolean;
  netProfitLossCop: number;
  totalOperationalIncomeCop: number;
  totalOperationalExpenseCop: number;
  claimedMissionIds: string[];
  lastArrivalBanner: string | null;
  selectedTerminalId: string | null;
  selectedRouteId: string | null;
  selectedTripId: string | null;
  onSelectTerminal: (id: string) => void;
  onSelectRoute: (id: string) => void;
  onSelectTrip: (tripId: string | null) => void;
  onOpenDispatch: (routeId?: string, scheduleHHMM?: string) => void;
  onLaunchPlanillaNow: (planillaId: string) => void;
  onCancelPlanilla: (planillaId: string) => void;
  onTriggerTripRest: (tripId: string, minutes: number) => void;
  onToggleAutoDispatch: (busId: string) => void;
  onToggleManualDispatchOnly: () => void;
  onActivateAllRoutes: () => void;
  onUpdateRoutePricing: (routeId: string, strategy: PricingStrategy) => void;
  onToggleRouteSchedule: (routeId: string, scheduleHour: string) => void;
  onToggleRouteParcel: (routeId: string) => void;
  onTriggerDynamicEvent: () => void;
  onToggleAutoDetour: () => void;
  onActivateDetour: (eventId: string) => void;
  onDispatchReliefBus: (eventId: string) => void;
  onCompensatePassengers: (eventId: string) => void;
  onShiftRouteSchedule: (routeId: string) => void;
  onClaimMission: (missionId: string, rewardCashCop: number, rewardReputation: number, title: string) => void;
  onNavigateTab: (tab: 'mineria' | 'terminales' | 'flota' | 'finanzas') => void;
}

export const OperationsView: React.FC<OperationsViewProps> = ({
  companyName,
  reputation,
  offices,
  fleet,
  drivers,
  routes,
  trips,
  pendingPlanillas,
  feedbacks,
  activeEvents,
  simMinutes,
  autoDetourEnabled,
  manualDispatchOnly,
  netProfitLossCop,
  totalOperationalIncomeCop,
  totalOperationalExpenseCop,
  claimedMissionIds,
  lastArrivalBanner,
  selectedTerminalId,
  selectedRouteId,
  selectedTripId,
  onSelectTerminal,
  onSelectRoute,
  onSelectTrip,
  onOpenDispatch,
  onLaunchPlanillaNow,
  onCancelPlanilla,
  onTriggerTripRest,
  onToggleAutoDispatch,
  onToggleManualDispatchOnly,
  onActivateAllRoutes,
  onUpdateRoutePricing,
  onToggleRouteSchedule,
  onToggleRouteParcel,
  onTriggerDynamicEvent,
  onToggleAutoDetour,
  onActivateDetour,
  onDispatchReliefBus,
  onCompensatePassengers,
  onShiftRouteSchedule,
  onClaimMission,
  onNavigateTab,
}) => {
  const getTerminalCity = useCallback((id: string) => getTerminalCityName(id), []);

  const routeById = useMemo(() => {
    const dict: Record<string, ActiveRoute> = {};
    routes.forEach((r) => {
      dict[r.id] = r;
    });
    return dict;
  }, [routes]);

  const busById = useMemo(() => {
    const dict: Record<string, OwnedBus> = {};
    fleet.forEach((b) => {
      dict[b.id] = b;
    });
    return dict;
  }, [fleet]);

  const driverById = useMemo(() => {
    const dict: Record<string, Driver> = {};
    drivers.forEach((d) => {
      dict[d.id] = d;
    });
    return dict;
  }, [drivers]);

  const { totalRevenue, totalPeajesPaid, totalTollsCop, totalFuelCop } = useMemo(
    () =>
      routes.reduce(
        (acc, r) => {
          acc.totalRevenue += r.totalRevenueCop;
          acc.totalPeajesPaid += r.totalPeajesPaidCount;
          acc.totalTollsCop += r.totalTollsPaidCop;
          acc.totalFuelCop += r.totalFuelPaidCop;
          return acc;
        },
        { totalRevenue: 0, totalPeajesPaid: 0, totalTollsCop: 0, totalFuelCop: 0 }
      ),
    [routes]
  );

  const { busesEnRuta, busesDisponibles } = useMemo(() => {
    let enRuta = 0;
    let disp = 0;
    for (const b of fleet) {
      if (b.status === 'en_ruta') enRuta += 1;
      else if (b.status === 'en_terminal') disp += 1;
    }
    return { busesEnRuta: enRuta, busesDisponibles: disp };
  }, [fleet]);

  const operatingRoutesCount = useMemo(
    () => new Set(trips.map((t) => t.routeId)).size,
    [trips]
  );
  const allRoutesOperating = routes.length > 0 && operatingRoutesCount >= routes.length;
  const isProfit = netProfitLossCop >= 0;

  const rankProgress = useMemo(
    () => computeCompanyProgress(routes, fleet, offices, reputation),
    [routes, fleet, offices, reputation]
  );
  const missions = useMemo(
    () => computeGameMissions(routes, fleet, offices, reputation, claimedMissionIds),
    [routes, fleet, offices, reputation, claimedMissionIds]
  );
  const readyToClaimCount = useMemo(
    () => missions.filter((m) => m.completed && !m.claimed).length,
    [missions]
  );

  return (
    <div className="space-y-6">
      {/* Tycoon Game Progress & Claimable Missions */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Progreso empresarial · Nivel {rankProgress.level}: {rankProgress.rankTitle}
                </h2>
                {readyToClaimCount > 0 && (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    ({readyToClaimCount} premio{readyToClaimCount > 1 ? 's' : ''} listo{readyToClaimCount > 1 ? 's' : ''} por reclamar)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                {rankProgress.xp} XP acumulados · Completa rutas, amplía tu flota y cobra bonos por metas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-[220px] tabular-nums">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all"
                style={{ width: `${rankProgress.progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700">
              {rankProgress.progressPct}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100 border-t border-slate-100">
          {missions.map((m) => (
            <div key={m.id} className="px-4 py-3 flex flex-col justify-between gap-2 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 truncate">{m.title}</p>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                    {m.current}/{m.target}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{m.description}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 tabular-nums">
                <span className="font-mono text-[11px] font-semibold text-emerald-700">
                  +{formatCOP(m.rewardCashCop)}
                </span>
                {m.claimed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Cobrada
                  </span>
                ) : m.completed ? (
                  <button
                    type="button"
                    onClick={() =>
                      onClaimMission(m.id, m.rewardCashCop, m.rewardReputation, m.title)
                    }
                    className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    Reclamar premio
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">En progreso</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic National Events & Road Incident Mitigation Center */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <h2 className="text-sm font-display font-semibold text-slate-900">
                Estado vial y mitigación de retrasos
              </h2>
              <p className="text-xs text-slate-500">
                Incidentes automáticos en carreteras nacionales con desvío alterno, bus de relevo y ajuste horario
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoDetour}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                autoDetourEnabled
                  ? 'bg-blue-700 border-blue-700 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Desvío automático: {autoDetourEnabled ? 'Activo' : 'Manual'}
            </button>
            <button
              type="button"
              onClick={onTriggerDynamicEvent}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Simular accidente / cierre vial
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {activeEvents.length > 0 ? (
            activeEvents.map((ev) => {
              const affectedRoute = ev.affectedRouteId
                ? routes.find((r) => r.id === ev.affectedRouteId)
                : undefined;
              const remainingMins = Math.max(0, Math.round(ev.expiresAtSimMinutes - simMinutes));
              const isAlert = ev.severity === 'alerta';
              const isTotalClosure = ev.roadClosureLevel === 'cierre_total' && !ev.detourActive;

              return (
                <div
                  key={ev.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-start gap-2.5 max-w-2xl">
                    {!isAlert ? (
                      <Sparkles className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : ev.detourActive ? (
                      <GitFork className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    ) : ev.incidentType === 'cierre_puente' ? (
                      <Ban className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                    ) : ev.incidentType === 'obra_vial' ? (
                      <Construction className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    ) : ev.incidentType === 'derrumbe' ? (
                      <Mountain className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                    ) : ev.incidentType === 'accidente' ? (
                      <CarFront
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isTotalClosure ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                    ) : (
                      <AlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isTotalClosure ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                    )}
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        {ev.title}{' '}
                        <span className="font-normal text-slate-500">
                          · {affectedRoute ? affectedRoute.corridorName : ev.affectedRegion} ·{' '}
                          {ev.detourActive
                            ? 'Desvío por vía alterna activo'
                            : isTotalClosure
                            ? 'Cierre total de vía'
                            : isAlert
                            ? 'Paso restringido'
                            : 'Demanda alta'}
                        </span>
                      </p>
                      <p className="text-slate-600">
                        {ev.description}{' '}
                        {isAlert && (
                          <span className="font-mono text-slate-500 tabular-nums">
                            (Despeje: {formatDuration(remainingMins)} · Retraso est.: +
                            {ev.delayMinutesEstimate ?? 60} min)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {isAlert && (
                    <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                      {affectedRoute && (
                        <button
                          type="button"
                          onClick={() => onSelectRoute(affectedRoute.id)}
                          className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                        >
                          Ver en mapa
                        </button>
                      )}
                      {!ev.detourActive ? (
                        <button
                          type="button"
                          onClick={() => onActivateDetour(ev.id)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <GitFork className="w-3 h-3" />
                          Activar desvío ($65k ACPM)
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-blue-700 px-2">
                          Desvío operando
                        </span>
                      )}
                      {!ev.reliefDispatched && (
                        <button
                          type="button"
                          onClick={() => onDispatchReliefBus(ev.id)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Truck className="w-3 h-3" />
                          Enviar relevo ($95k)
                        </button>
                      )}
                      {!ev.passengersCompensated && (
                        <button
                          type="button"
                          onClick={() => onCompensatePassengers(ev.id)}
                          className="px-2.5 py-1.5 text-[11px] font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                        >
                          Bono reputación ($40k)
                        </button>
                      )}
                      {affectedRoute && (
                        <button
                          type="button"
                          onClick={() => onShiftRouteSchedule(affectedRoute.id)}
                          className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
                        >
                          Ajustar horario +30m
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="px-5 py-3 text-xs text-slate-600">
              Operación nacional fluida en todas las troncales de Colombia sin accidentes ni cierres reportados.
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Buses en carretera</p>
          <p className="text-2xl font-display font-bold text-slate-900 mt-1">
            {busesEnRuta}{' '}
            <span className="text-sm font-normal text-slate-500">/ {fleet.length} total</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {busesDisponibles} en plataforma listos
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Peajes pagados en rutas</p>
          <p className="text-2xl font-display font-bold text-amber-700 mt-1">
            {totalPeajesPaid}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total peajes: {formatCOP(totalTollsCop)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Gasto acumulado ACPM</p>
          <p className="text-2xl font-display font-bold text-slate-900 mt-1">
            {formatCOP(totalFuelCop)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {offices.filter((o) => o.hasWorkshopBay).length} talleres propios activos
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Recaudo acumulado</p>
          <p className="text-2xl font-display font-bold text-emerald-700 mt-1">
            {formatCOP(totalRevenue)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {trips.reduce((acc, t) => acc + t.passengers, 0)} pasajeros viajando ahora
          </p>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">
            Ganancias y Pérdidas ({isProfit ? 'Utilidad' : 'Pérdida'})
          </p>
          <p
            className={`text-2xl font-display font-bold mt-1 ${
              isProfit ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {isProfit ? '+' : '-'}
            {formatCOP(Math.abs(netProfitLossCop))}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            Ing. {formatCOP(totalOperationalIncomeCop)} · Gto. {formatCOP(totalOperationalExpenseCop)}
          </p>
        </div>
      </div>

      {/* Real Road Map + Operations Board */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <ColombiaMap
            terminals={COLOMBIA_TERMINALS}
            offices={offices}
            routes={routes}
            trips={trips}
            fleet={fleet}
            activeEvents={activeEvents}
            simMinutes={simMinutes}
            companyName={companyName}
            selectedTerminalId={selectedTerminalId}
            selectedRouteId={selectedRouteId}
            selectedTripId={selectedTripId}
            lastArrivalBanner={lastArrivalBanner}
            onSelectTerminal={onSelectTerminal}
            onSelectRoute={onSelectRoute}
            onSelectTrip={onSelectTrip}
            onQuickNavigate={(tab) => onNavigateTab(tab)}
          />
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* Active Trips with Departure, Arrival ETA, Planilla & Driver Rest */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900">
                  Despachos en carretera ({trips.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Control de planilla, descanso de conductores y relevos (&gt;300 km)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onActivateAllRoutes}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                    allRoutesOperating
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  {allRoutesOperating
                    ? `Todas operando (${operatingRoutesCount}/${routes.length})`
                    : `Activar todas (${operatingRoutesCount}/${routes.length})`}
                </button>
                <button
                  type="button"
                  onClick={onToggleManualDispatchOnly}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    manualDispatchOnly
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {manualDispatchOnly ? 'Control manual: Yo decido salidas' : 'Modo mixto / Auto'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDispatch()}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  <FileSignature className="w-3.5 h-3.5" />
                  Firmar planilla
                </button>
              </div>
            </div>

            {pendingPlanillas.filter((p) => p.status === 'pendiente').length > 0 && (
              <div className="mt-3 mb-3 p-3 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2">
                <p className="text-xs font-semibold text-blue-950 flex items-center gap-1.5">
                  <FileSignature className="w-3.5 h-3.5 text-blue-700" />
                  Planillas firmadas esperando hora Pinbus / RedBus (
                  {pendingPlanillas.filter((p) => p.status === 'pendiente').length})
                </p>
                <div className="divide-y divide-blue-100">
                  {pendingPlanillas
                    .filter((p) => p.status === 'pendiente')
                    .map((pl) => {
                      const rt = routes.find((r) => r.id === pl.routeId);
                      const bs = fleet.find((b) => b.id === pl.busId);
                      return (
                        <div
                          key={pl.id}
                          className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums"
                        >
                          <div className="text-slate-800">
                            <span className="font-mono font-bold text-blue-800">{pl.planillaCode}</span>{' '}
                            · {bs?.plate || 'Bus'} ·{' '}
                            {rt ? `${getTerminalCity(rt.originId)} → ${getTerminalCity(rt.destId)}` : pl.routeId}{' '}
                            · Sale <strong className="font-mono">{pl.scheduledDepartureHHMM}</strong>
                            {pl.coDriverId ? ' · 2 cond.' : ''}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLaunchPlanillaNow(pl.id)}
                              className="px-2 py-0.5 text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded"
                            >
                              Salir ya
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelPlanilla(pl.id)}
                              className="px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:text-red-700"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {(() => {
              const activeSelectedTrip = selectedTripId
                ? trips.find((t) => t.id === selectedTripId) || null
                : null;
              if (!activeSelectedTrip) return null;
              const selRoute = routes.find((r) => r.id === activeSelectedTrip.routeId);
              const selBus = fleet.find((b) => b.id === activeSelectedTrip.busId);
              if (!selRoute || !selBus) return null;
              const selOrigin =
                activeSelectedTrip.direction === 'outbound'
                  ? getTerminalCity(selRoute.originId)
                  : getTerminalCity(selRoute.destId);
              const selDest =
                activeSelectedTrip.direction === 'outbound'
                  ? getTerminalCity(selRoute.destId)
                  : getTerminalCity(selRoute.originId);
              const selOperator = selBus.operatorName || selRoute.operatorName || companyName;
              const selModel = BUS_MODELS.find((m) => m.id === selBus.modelId);
              const selArr = formatSimClock(
                activeSelectedTrip.departureSimMinutes + activeSelectedTrip.estimatedTotalMinutes
              );
              return (
                <div className="mt-3 mb-3 p-3.5 rounded-lg bg-blue-50 border border-blue-300 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CompanyLogo name={selOperator} size="sm" />
                      <span className="text-xs font-bold text-blue-950 truncate">
                        Bus seleccionado · {selOperator} ({selBus.plate})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTrip(null)}
                      className="text-[11px] font-semibold text-blue-700 hover:text-blue-950 shrink-0"
                    >
                      Quitar aviso
                    </button>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {selOrigin} → {selDest}{' '}
                    <span className="text-xs font-medium text-slate-600">
                      ({activeSelectedTrip.direction === 'outbound' ? 'Ida' : 'Regreso'})
                    </span>
                  </p>
                  <p className="text-xs font-semibold text-blue-800">
                    {getRouteViaSummary(selRoute)}
                  </p>
                  <p className="text-[11px] text-slate-600 tabular-nums">
                    {selModel?.name || 'Bus'} · {activeSelectedTrip.passengers}/
                    {activeSelectedTrip.seatsTotal} pax · Avance{' '}
                    {Math.round(activeSelectedTrip.progress * 100)}% · Llegada est.{' '}
                    {selArr.timeStr} (Día {selArr.day})
                    {activeSelectedTrip.planillaCode
                      ? ` · ${activeSelectedTrip.planillaCode}`
                      : ''}
                  </p>
                </div>
              );
            })()}

            {trips.length === 0 ? (
              <div className="py-7 text-center">
                <p className="text-sm text-slate-600">No hay buses circulando en este minuto.</p>
                <button
                  type="button"
                  onClick={() => onOpenDispatch()}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  Firmar planilla y despachar bus
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[250px] overflow-y-auto">
                {trips.map((trip) => {
                  const route = routeById[trip.routeId];
                  const bus = busById[trip.busId];
                  if (!route || !bus) return null;
                  const origin =
                    trip.direction === 'outbound'
                      ? getTerminalCity(route.originId)
                      : getTerminalCity(route.destId);
                  const dest =
                    trip.direction === 'outbound'
                      ? getTerminalCity(route.destId)
                      : getTerminalCity(route.originId);
                  const pct = Math.round(trip.progress * 100);
                  const depClock = formatSimClock(trip.departureSimMinutes);
                  const arrClock = formatSimClock(
                    trip.departureSimMinutes + trip.estimatedTotalMinutes
                  );
                  const primaryDrv = bus.driverId ? driverById[bus.driverId] : undefined;
                  const coDrvId = trip.coDriverId || bus.coDriverId;
                  const coDrv = coDrvId ? driverById[coDrvId] : undefined;
                  const isResting = Boolean(
                    trip.restingUntilSimMinutes && trip.restingUntilSimMinutes > simMinutes
                  );
                  const restRem = isResting
                    ? Math.max(0, Math.round((trip.restingUntilSimMinutes || 0) - simMinutes))
                    : 0;
                  const isTripSelected = trip.id === selectedTripId;

                  const operator = bus.operatorName || route.operatorName || companyName;
                  return (
                    <div
                      key={trip.id}
                      onClick={() => onSelectTrip(trip.id)}
                      className={`py-2.5 px-2 -mx-2 rounded-lg cursor-pointer transition-colors ${
                        isTripSelected
                          ? 'bg-blue-50/90 ring-1 ring-blue-300'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5 min-w-0">
                          <CompanyLogo name={operator} size="sm" />
                          <span className="truncate">
                            {origin} → {dest}
                          </span>
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums shrink-0">
                          {bus.plate} · {trip.passengers}/{trip.seatsTotal} pax
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-blue-800 mt-0.5 truncate">
                        {getRouteViaSummary(route)}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 mt-1 tabular-nums">
                        <span>
                          Salió {trip.scheduledLabel || depClock.timeStr} → Llega {arrClock.timeStr}
                          {trip.planillaCode ? ` · ${trip.planillaCode}` : ''}
                          {trip.delayMinutes && trip.delayMinutes > 3 ? (
                            <span className="text-red-700 font-semibold ml-1.5">
                              (+{Math.round(trip.delayMinutes)}m retraso)
                            </span>
                          ) : null}
                          {trip.usingDetour ? (
                            <span className="text-blue-700 font-semibold ml-1.5">· Vía alterna</span>
                          ) : null}
                        </span>
                        <span>
                          Peajes: {trip.passedPeajesCount}/{route.peajes.length}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mt-1">
                        <span className="text-slate-600 truncate">
                          {primaryDrv ? primaryDrv.name.split(' ').slice(0, 2).join(' ') : 'Conductor'}
                          {coDrv
                            ? ` + ${coDrv.name.split(' ').slice(0, 2).join(' ')} (2 cond.)`
                            : route.distanceKm > 300
                            ? ' · Falta 2do conductor'
                            : ''}
                          {primaryDrv ? ` · Fatiga ${Math.round(primaryDrv.fatiguePct ?? 0)}%` : ''}
                        </span>
                        {isResting ? (
                          <span className="text-teal-700 font-semibold tabular-nums">
                            Descansando en {trip.restStopName || 'paradero'} ({restRem}m)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTriggerTripRest(trip.id, 30);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900"
                          >
                            <Coffee className="w-3 h-3" />
                            Dar descanso 30m
                          </button>
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isResting
                                ? 'bg-teal-600'
                                : trip.delayMinutes && trip.delayMinutes > 15
                                ? 'bg-red-600'
                                : 'bg-amber-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums w-10 text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <RoutesSchedulesPanel
            routes={routes}
            fleet={fleet}
            onSelectRoute={onSelectRoute}
            onOpenDispatch={onOpenDispatch}
            onToggleRouteParcel={onToggleRouteParcel}
            onToggleRouteSchedule={onToggleRouteSchedule}
            onUpdateRoutePricing={onUpdateRoutePricing}
            onToggleAutoDispatch={onToggleAutoDispatch}
            onNavigateTab={onNavigateTab}
          />

          <div className="bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-display font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                Atrae más pasajeros con web y descuentos
              </p>
              <p className="text-xs text-slate-300">
                Configura tu página web, pauta publicitaria y códigos promocionales.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('finanzas')}
              className="px-3.5 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3.5 h-3.5 inline mr-1" />
              Ir a Ventas
            </button>
          </div>
        </div>
      </div>

      {/* Driver & Passenger Opinions Panel */}
      <FeedbackPanelCard feedbacks={feedbacks} />
    </div>
  );
};
