import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Coffee, FileSignature, ShieldAlert, Users, X } from 'lucide-react';
import { BUS_MODELS, COLOMBIA_TERMINALS } from '../data/colombiaData';
import { ActiveRoute, Driver, OwnedBus } from '../types/sim';
import { formatCOP, formatDuration, formatSimClock } from '../utils/format';
import { buildPinbusRedbusSlots } from '../utils/pinbusSchedules';
import { CompanyLogo } from './CompanyLogo';

export interface PlanillaDispatchPayload {
  busId: string;
  routeId: string;
  direction: 'outbound' | 'inbound';
  driverId: string;
  coDriverId: string | null;
  scheduledDepartureHHMM: string;
  launchImmediately: boolean;
  plannedRestMinutes: number;
  plannedRestStop: string;
  signedBy: string;
  checks: {
    tecnicoMecanica: boolean;
    soatPoliza: boolean;
    pruebaAlcoholemia: boolean;
    descansoVerificado: boolean;
    dobleConductorVerificado: boolean;
  };
}

interface DispatchModalProps {
  isOpen: boolean;
  routes: ActiveRoute[];
  fleet: OwnedBus[];
  drivers: Driver[];
  simMinutes: number;
  preselectedRouteId?: string | null;
  preselectedScheduleHHMM?: string | null;
  onClose: () => void;
  onSignPlanillaAndDispatch: (payload: PlanillaDispatchPayload) => void;
  onRestDriverInTerminal: (driverId: string, hours: number) => void;
}

export const DispatchModal: React.FC<DispatchModalProps> = ({
  isOpen,
  routes,
  fleet,
  drivers,
  simMinutes,
  preselectedRouteId,
  preselectedScheduleHHMM,
  onClose,
  onSignPlanillaAndDispatch,
  onRestDriverInTerminal,
}) => {
  const availableBuses = useMemo(() => fleet.filter((b) => b.status === 'en_terminal'), [fleet]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    preselectedRouteId || routes[0]?.id || ''
  );
  const [selectedBusId, setSelectedBusId] = useState<string>(availableBuses[0]?.id || '');
  const [direction, setDirection] = useState<'outbound' | 'inbound'>('outbound');
  const [driverId, setDriverId] = useState<string>('');
  const [coDriverId, setCoDriverId] = useState<string>('');
  const [selectedHHMM, setSelectedHHMM] = useState<string>('06:30');
  const [launchImmediately, setLaunchImmediately] = useState<boolean>(true);
  const [plannedRestMinutes, setPlannedRestMinutes] = useState<number>(30);
  const [plannedRestStop, setPlannedRestStop] = useState<string>('Paradero en ruta');
  const [signedBy, setSignedBy] = useState<string>('Jefe de Operaciones');

  const [checks, setChecks] = useState({
    tecnicoMecanica: true,
    soatPoliza: true,
    pruebaAlcoholemia: true,
    descansoVerificado: true,
    dobleConductorVerificado: true,
  });

  useEffect(() => {
    if (!isOpen) return;
    const nextRouteId = preselectedRouteId || routes[0]?.id || '';
    setSelectedRouteId(nextRouteId);
    const matchingBus =
      availableBuses.find((b) => b.assignedRouteId === nextRouteId) || availableBuses[0];
    if (matchingBus) {
      setSelectedBusId(matchingBus.id);
      setDriverId(matchingBus.driverId || '');
      setCoDriverId(matchingBus.coDriverId || '');
    }
    if (preselectedScheduleHHMM) {
      setSelectedHHMM(preselectedScheduleHHMM);
      setLaunchImmediately(false);
    } else {
      setSelectedHHMM(formatSimClock(simMinutes).timeStr);
      setLaunchImmediately(true);
    }
  }, [isOpen, preselectedRouteId, preselectedScheduleHHMM, routes, availableBuses, simMinutes]);

  const activeRoute = routes.find((r) => r.id === (selectedRouteId || routes[0]?.id));
  const activeBus = availableBuses.find((b) => b.id === (selectedBusId || availableBuses[0]?.id));

  useEffect(() => {
    if (!activeBus) return;
    setDriverId(activeBus.driverId || '');
    setCoDriverId(activeBus.coDriverId || '');
  }, [activeBus?.id]);

  useEffect(() => {
    if (!activeRoute) return;
    const mealStop =
      activeRoute.intermediateStops.find((s) => s.isMealStop) || activeRoute.intermediateStops[0];
    setPlannedRestStop(mealStop ? mealStop.name : 'Paradero en ruta');
    setPlannedRestMinutes(activeRoute.distanceKm > 300 ? 30 : 0);
  }, [activeRoute?.id]);

  const pinbusSlots = useMemo(
    () => (activeRoute ? buildPinbusRedbusSlots(activeRoute) : []),
    [activeRoute]
  );

  if (!isOpen) return null;

  const getCity = (id: string) =>
    COLOMBIA_TERMINALS.find((t) => t.id === id)?.city.replace(' D.C.', '') || id;

  const requiresTwoDrivers = Boolean(activeRoute && activeRoute.distanceKm > 300);
  const primaryDriver = drivers.find((d) => d.id === driverId);
  const secondaryDriver = drivers.find((d) => d.id === coDriverId);

  const primaryResting = Boolean(
    primaryDriver?.restingUntilSimMinutes && primaryDriver.restingUntilSimMinutes > simMinutes
  );
  const secondaryResting = Boolean(
    secondaryDriver?.restingUntilSimMinutes && secondaryDriver.restingUntilSimMinutes > simMinutes
  );

  const validCrew =
    Boolean(primaryDriver) &&
    (!requiresTwoDrivers || (Boolean(secondaryDriver) && coDriverId !== driverId)) &&
    !(launchImmediately && (primaryResting || (requiresTwoDrivers && secondaryResting)));

  const allChecked =
    checks.tecnicoMecanica &&
    checks.soatPoliza &&
    checks.pruebaAlcoholemia &&
    checks.descansoVerificado &&
    (!requiresTwoDrivers || checks.dobleConductorVerificado);

  const canSign = Boolean(activeRoute && activeBus && validCrew && allChecked && signedBy.trim());

  const freeOrAssignedDrivers = drivers.filter(
    (d) => !d.assignedBusId || d.assignedBusId === activeBus?.id
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activeRoute?.operatorName && <CompanyLogo name={activeRoute.operatorName} size="md" />}
            <div>
              <h2 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                <FileSignature className="w-4 h-4 text-blue-700" />
                Firmar Planilla y Programar Salida (Pinbus / RedBus)
              </h2>
              <p className="text-xs text-slate-500">
                Tú decides cuándo sale el bus, los descansos del conductor y la doble tripulación (&gt;300 km).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {availableBuses.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">
                Todos tus buses están actualmente en carretera o en taller.
              </p>
              <p className="text-xs text-slate-500">
                Espera a que finalice un trayecto o adquiere una nueva unidad en Flota y Taller.
              </p>
            </div>
          ) : routes.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-600">
              No tienes rutas activas. Crea una ruta desde Rutas y Minería primero.
            </div>
          ) : (
            <>
              {/* Route & Direction */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Corredor nacional
                  </label>
                  <select
                    value={activeRoute?.id || ''}
                    onChange={(e) => setSelectedRouteId(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {getCity(r.originId)} ↔ {getCity(r.destId)} ({r.distanceKm} km ·{' '}
                        {r.operatorName || 'Empresa'})
                      </option>
                    ))}
                  </select>
                </div>

                {activeRoute && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Sentido del viaje
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDirection('outbound')}
                        className={`h-10 px-3 text-xs font-medium rounded-lg border transition-colors truncate ${
                          direction === 'outbound'
                            ? 'bg-blue-50 border-blue-600 text-blue-800 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {getCity(activeRoute.originId)} → {getCity(activeRoute.destId)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirection('inbound')}
                        className={`h-10 px-3 text-xs font-medium rounded-lg border transition-colors truncate ${
                          direction === 'inbound'
                            ? 'bg-blue-50 border-blue-600 text-blue-800 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {getCity(activeRoute.destId)} → {getCity(activeRoute.originId)}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {requiresTwoDrivers && activeRoute && (
                <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
                  <Users className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>Normativa &gt; 300 km ({activeRoute.distanceKm} km):</strong> Este corredor supera los 300 km y requiere{' '}
                    <strong>2 conductores asignados</strong> obligatoriamente en planilla.
                  </span>
                </div>
              )}

              {/* Pinbus / RedBus Real Schedules */}
              {activeRoute && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Horarios reales estilo Pinbus / RedBus ({formatDuration(activeRoute.durationMinutes)})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Selecciona una franja de salida real o define tu propia hora de despacho
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={launchImmediately}
                          onChange={(e) => setLaunchImmediately(e.target.checked)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        <span>Salir inmediatamente</span>
                      </label>
                      {!launchImmediately && (
                        <input
                          type="time"
                          value={selectedHHMM}
                          onChange={(e) => setSelectedHHMM(e.target.value)}
                          className="h-8 px-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {pinbusSlots.slice(0, 6).map((slot) => {
                      const isPicked = !launchImmediately && selectedHHMM === slot.departureHHMM;
                      return (
                        <button
                          key={slot.departureHHMM}
                          type="button"
                          onClick={() => {
                            setSelectedHHMM(slot.departureHHMM);
                            setLaunchImmediately(false);
                          }}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            isPicked
                              ? 'border-blue-700 bg-blue-50/70'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                            <span className="font-mono font-bold text-slate-900">
                              {slot.departureHHMM} → {slot.arrivalHHMM}
                              {slot.dayOffset > 0 ? ` (+${slot.dayOffset}d)` : ''}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                slot.platformSource === 'Pinbus' ? 'text-blue-700' : 'text-red-700'
                              }`}
                            >
                              {slot.platformSource}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 truncate mt-0.5">
                            {slot.serviceTier}
                          </p>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 tabular-nums">
                            <span>{slot.demandLabel}</span>
                            <span className="font-mono font-semibold text-emerald-700">
                              {formatCOP(slot.fareCop)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Bus & Crew Assignment */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Unidad disponible en terminal
                  </label>
                  <select
                    value={activeBus?.id || ''}
                    onChange={(e) => setSelectedBusId(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {availableBuses.map((b) => {
                      const m = BUS_MODELS.find((x) => x.id === b.modelId);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.nickname} ({b.plate}) · {m?.seats ?? 40} sillas · {Math.round(b.condition)}% est.
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Descanso programado en ruta (Paradero)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={plannedRestMinutes}
                      onChange={(e) => setPlannedRestMinutes(Number(e.target.value))}
                      className="h-10 px-2.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value={0}>Directo sin parada</option>
                      <option value={30}>Descanso 30 min</option>
                      <option value={45}>Descanso 45 min</option>
                      <option value={60}>Descanso 60 min</option>
                    </select>
                    <select
                      value={plannedRestStop}
                      disabled={plannedRestMinutes === 0}
                      onChange={(e) => setPlannedRestStop(e.target.value)}
                      className="h-10 px-2.5 text-xs bg-white border border-slate-300 rounded-lg disabled:opacity-50"
                    >
                      {activeRoute?.intermediateStops.length ? (
                        activeRoute.intermediateStops.map((st) => (
                          <option key={st.name} value={st.name}>
                            {st.name}
                          </option>
                        ))
                      ) : (
                        <option value="Paradero en ruta">Paradero en ruta</option>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Drivers Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">Conductor 1 (Titular)</span>
                    {primaryDriver && (
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          (primaryDriver.fatiguePct ?? 0) >= 65
                            ? 'text-red-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        Fatiga {Math.round(primaryDriver.fatiguePct ?? 0)}%
                      </span>
                    )}
                  </div>
                  <select
                    value={driverId}
                    onChange={(e) => setDriverId(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">Seleccionar conductor 1...</option>
                    {freeOrAssignedDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.licenseType}) · Fatiga {Math.round(d.fatiguePct ?? 0)}%
                      </option>
                    ))}
                  </select>
                  {primaryDriver && ((primaryDriver.fatiguePct ?? 0) >= 50 || primaryResting) && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-amber-800">
                        {primaryResting
                          ? 'Descansando en terminal'
                          : 'Fatiga moderada/alta'}
                      </span>
                      {!primaryResting && (
                        <button
                          type="button"
                          onClick={() => onRestDriverInTerminal(primaryDriver.id, 4)}
                          className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                        >
                          <Coffee className="w-3 h-3" /> Descanso 4h
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div
                  className={`p-3.5 rounded-lg border space-y-2 ${
                    requiresTwoDrivers && (!secondaryDriver || coDriverId === driverId)
                      ? 'border-amber-400 bg-amber-50/70'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      Conductor 2 {requiresTwoDrivers ? '(Obligatorio >300 km)' : '(Opcional)'}
                    </span>
                    {secondaryDriver && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-700">
                        Fatiga {Math.round(secondaryDriver.fatiguePct ?? 0)}%
                      </span>
                    )}
                  </div>
                  <select
                    value={coDriverId}
                    onChange={(e) => setCoDriverId(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">
                      {requiresTwoDrivers ? 'Asignar 2do conductor obligatorio...' : 'Sin segundo conductor'}
                    </option>
                    {drivers
                      .filter((d) => d.id !== driverId && (!d.assignedBusId || d.assignedBusId === activeBus?.id))
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.licenseType}) · Fatiga {Math.round(d.fatiguePct ?? 0)}%
                        </option>
                      ))}
                  </select>
                  {requiresTwoDrivers && (!secondaryDriver || coDriverId === driverId) && (
                    <p className="text-[11px] text-amber-900 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      Asigna un segundo conductor distinto para firmar planilla &gt;300 km.
                    </p>
                  )}
                </div>
              </div>

              {/* Pre-operational Planilla Checklist & Signature */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-emerald-700" />
                    Planilla Preoperacional de Salida · Lista de Chequeo
                  </p>
                  {activeRoute && (
                    <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                      Peajes: {activeRoute.peajes.length} ({formatCOP(activeRoute.totalTollCop)})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checks.tecnicoMecanica}
                      onChange={(e) =>
                        setChecks((p) => ({ ...p, tecnicoMecanica: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-700"
                    />
                    <span>Revisión técnico-mecánica y frenos</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checks.soatPoliza}
                      onChange={(e) => setChecks((p) => ({ ...p, soatPoliza: e.target.checked }))}
                      className="rounded border-slate-300 text-blue-700"
                    />
                    <span>SOAT y póliza contractual vigentes</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checks.pruebaAlcoholemia}
                      onChange={(e) =>
                        setChecks((p) => ({ ...p, pruebaAlcoholemia: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-700"
                    />
                    <span>Prueba de alcoholemia negativa</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checks.descansoVerificado}
                      onChange={(e) =>
                        setChecks((p) => ({ ...p, descansoVerificado: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-700"
                    />
                    <span>Descanso de conductores verificado</span>
                  </label>
                  {requiresTwoDrivers && (
                    <label className="inline-flex items-center gap-2 cursor-pointer sm:col-span-2 font-medium text-blue-900">
                      <input
                        type="checkbox"
                        checked={checks.dobleConductorVerificado}
                        onChange={(e) =>
                          setChecks((p) => ({ ...p, dobleConductorVerificado: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span>Doble conductor asignado en planilla (&gt; 300 km)</span>
                    </label>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
                  <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                    Firma despachador:
                  </label>
                  <input
                    type="text"
                    value={signedBy}
                    onChange={(e) => setSignedBy(e.target.value)}
                    placeholder="Nombre completo o iniciales"
                    className="flex-1 min-w-[180px] h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <p className="text-[11px] text-slate-500">
            {launchImmediately
              ? 'El bus saldrá inmediatamente al firmar la planilla.'
              : `El bus saldrá automáticamente a las ${selectedHHMM} con la planilla firmada.`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            {availableBuses.length > 0 && activeRoute && activeBus && (
              <button
                type="button"
                disabled={!canSign}
                onClick={() => {
                  onSignPlanillaAndDispatch({
                    busId: activeBus.id,
                    routeId: activeRoute.id,
                    direction,
                    driverId,
                    coDriverId: requiresTwoDrivers ? coDriverId : coDriverId || null,
                    scheduledDepartureHHMM: launchImmediately
                      ? formatSimClock(simMinutes).timeStr
                      : selectedHHMM,
                    launchImmediately,
                    plannedRestMinutes,
                    plannedRestStop,
                    signedBy: signedBy.trim(),
                    checks,
                  });
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSignature className="w-3.5 h-3.5" />
                {launchImmediately
                  ? 'Firmar planilla y salir ahora'
                  : `Firmar planilla (${selectedHHMM})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
