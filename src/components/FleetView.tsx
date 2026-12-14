import React, { useMemo, useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Pause,
  Play,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  UserPlus,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { BUS_MODELS, COLOMBIA_TERMINALS } from '../data/colombiaData';
import {
  ActiveRoute,
  BusClass,
  BusModel,
  Driver,
  FeedbackEntry,
  OwnedBus,
  OwnedOffice,
} from '../types/sim';
import { formatCOP, formatDuration, formatSimClock } from '../utils/format';
import { WORKSHOP_BAY_COST_COP } from './TerminalsView';

export type MaintenanceType = 'preventivo' | 'frenos_llantas' | 'overhaul';

interface FleetViewProps {
  fleet: OwnedBus[];
  routes: ActiveRoute[];
  offices: OwnedOffice[];
  drivers: Driver[];
  feedbacks?: FeedbackEntry[];
  simMinutes: number;
  cashCop: number;
  onBuyBus: (modelId: string, homeTerminalId: string, nickname: string) => void;
  onAssignRoute: (busId: string, routeId: string | null) => void;
  onAssignDriver: (busId: string, driverId: string | null) => void;
  onAssignCoDriver: (busId: string, coDriverId: string | null) => void;
  onRestDriver: (driverId: string, hours: number) => void;
  onToggleAutoDispatch: (busId: string) => void;
  onSendToWorkshop: (busId: string, type: MaintenanceType) => void;
  onBuyWorkshopBay: (terminalId: string) => void;
  onHireDriver: (licenseType: 'C2' | 'C3') => void;
  onFireDriver: (driverId: string) => void;
  onSellBus: (busId: string) => void;
}

const CLASS_FILTERS: Array<{ id: 'todos' | BusClass; label: string }> = [
  { id: 'todos', label: 'Todos los tipos' },
  { id: 'Chiva Tradicional', label: 'Chiva' },
  { id: 'Microbús Aerovan', label: 'Aerovan' },
  { id: 'Buseta Urbana-Regional', label: 'Buseta' },
  { id: 'Busetón Andino', label: 'Busetón' },
  { id: 'Intermunicipal Estándar', label: 'Estándar' },
  { id: 'Intermunicipal Ejecutivo', label: 'Ejecutivo' },
  { id: 'Preferencial Más', label: 'Preferencial Más' },
  { id: 'Bus Eléctrico Cero Emisiones', label: 'Eléctrico' },
  { id: 'Doble Piso G8', label: 'Doble Piso' },
];

export function estimateMaintenanceCost(
  bus: OwnedBus,
  model: BusModel | undefined,
  offices: OwnedOffice[],
  type: MaintenanceType
): number {
  const basePrice = model?.priceCop ?? 450000000;
  const homeOffice = offices.find((o) => o.terminalId === bus.homeTerminalId);
  const hasOwnWorkshop = homeOffice?.hasWorkshopBay || offices.some((o) => o.hasWorkshopBay);
  const mult = type === 'preventivo' ? 0.0028 : type === 'frenos_llantas' ? 0.0062 : 0.012;
  const raw = Math.max(550000, basePrice * mult);
  return Math.round(hasOwnWorkshop ? raw * 0.7 : raw);
}

export const FleetView: React.FC<FleetViewProps> = ({
  fleet,
  routes,
  offices,
  drivers,
  feedbacks = [],
  simMinutes,
  cashCop,
  onBuyBus,
  onAssignRoute,
  onAssignDriver,
  onAssignCoDriver,
  onRestDriver,
  onToggleAutoDispatch,
  onSendToWorkshop,
  onBuyWorkshopBay,
  onHireDriver,
  onFireDriver,
  onSellBus,
}) => {
  const [subTab, setSubTab] = useState<'flota' | 'taller' | 'conductores'>('flota');
  const [selectedHomeTerminal, setSelectedHomeTerminal] = useState<string>(
    offices[0]?.terminalId || 'bogota-salitre'
  );
  const [classFilter, setClassFilter] = useState<'todos' | BusClass>('todos');
  const [nicknames, setNicknames] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const getTerminalCity = (id: string) =>
    COLOMBIA_TERMINALS.find((t) => t.id === id)?.city.replace(' D.C.', '') || id;

  const filteredModels = useMemo(() => {
    if (classFilter === 'todos') return BUS_MODELS;
    return BUS_MODELS.filter((m) => m.busClass === classFilter);
  }, [classFilter]);

  const workshopOffices = offices.filter((o) => o.hasWorkshopBay);
  const busesInWorkshop = fleet.filter((b) => b.status === 'mantenimiento');

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg">
          {(
            [
              { id: 'flota', label: `Flota y Concesionario (${fleet.length})` },
              {
                id: 'taller',
                label: `Taller Mecánico (${busesInWorkshop.length} en reparación)`,
              },
              { id: 'conductores', label: `Conductores (${drivers.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-600 tabular-nums">
          Sillas totales:{' '}
          <span className="font-mono font-bold text-slate-900">
            {fleet.reduce((acc, b) => {
              const m = BUS_MODELS.find((x) => x.id === b.modelId);
              return acc + (m?.seats ?? 0);
            }, 0)}
          </span>{' '}
          · Talleres propios:{' '}
          <span className="font-mono font-bold text-blue-700">{workshopOffices.length}</span>
        </div>
      </div>

      {/* TAB 1: FLOTA Y CONCESIONARIO */}
      {subTab === 'flota' && (
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-display font-bold text-slate-900">
                  Flota operativa y asignación de conductores
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cada bus requiere un conductor asignado (C2 o C3) para despacharse a carretera.
                </p>
              </div>
            </div>

            {fleet.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No tienes buses en tu flota. Adquiere tu primera unidad en el concesionario inferior.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Unidad / Placa</th>
                      <th className="py-3 px-4 font-semibold">Modelo y Energía</th>
                      <th className="py-3 px-4 font-semibold">Conductor</th>
                      <th className="py-3 px-4 font-semibold">Estado / Condición</th>
                      <th className="py-3 px-4 font-semibold">Ruta asignada</th>
                      <th className="py-3 px-4 font-semibold text-right">ACPM + Peajes</th>
                      <th className="py-3 px-4 font-semibold text-right">Recaudo</th>
                      <th className="py-3 px-4 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {fleet.map((bus) => {
                      const model = BUS_MODELS.find((m) => m.id === bus.modelId);
                      const resaleValue = Math.round((model?.priceCop ?? 300000000) * 0.62);
                      const availableDrivers = drivers.filter(
                        (d) => !d.assignedBusId || d.assignedBusId === bus.id
                      );
                      const assignedRoute = routes.find((r) => r.id === bus.assignedRouteId);
                      const needsTwoDrivers = Boolean(assignedRoute && assignedRoute.distanceKm > 300);

                      return (
                        <tr key={bus.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{bus.nickname}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {bus.plate} · Base {getTerminalCity(bus.homeTerminalId)}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-800">{model?.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {model?.seats} pax ·{' '}
                              {model?.fuelType === 'Eléctrico'
                                ? '100% Eléctrico'
                                : `${model?.kmPerGallon} km/gal`}
                            </p>
                          </td>
                          <td className="py-3 px-4 space-y-1.5">
                            <select
                              value={bus.driverId || ''}
                              onChange={(e) => onAssignDriver(bus.id, e.target.value || null)}
                              className={`h-8 px-2 text-xs bg-white border rounded-md w-full max-w-[185px] ${
                                !bus.driverId
                                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                                  : 'border-slate-300'
                              }`}
                            >
                              <option value="">Sin conductor 1</option>
                              {availableDrivers
                                .filter((d) => d.id !== bus.coDriverId)
                                .map((d) => (
                                  <option key={d.id} value={d.id}>
                                    1: {d.name.split(' ').slice(0, 2).join(' ')} ({d.licenseType})
                                  </option>
                                ))}
                            </select>
                            {(needsTwoDrivers || bus.coDriverId) && (
                              <select
                                value={bus.coDriverId || ''}
                                onChange={(e) => onAssignCoDriver(bus.id, e.target.value || null)}
                                className={`h-8 px-2 text-xs bg-white border rounded-md w-full max-w-[185px] block ${
                                  needsTwoDrivers && !bus.coDriverId
                                    ? 'border-red-400 bg-red-50 text-red-900'
                                    : 'border-slate-300'
                                }`}
                              >
                                <option value="">
                                  {needsTwoDrivers
                                    ? 'Falta 2do conductor (>300 km)'
                                    : 'Sin 2do conductor'}
                                </option>
                                {availableDrivers
                                  .filter((d) => d.id !== bus.driverId)
                                  .map((d) => (
                                    <option key={d.id} value={d.id}>
                                      2: {d.name.split(' ').slice(0, 2).join(' ')} ({d.licenseType})
                                    </option>
                                  ))}
                              </select>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <p
                              className={`font-semibold ${
                                bus.status === 'en_ruta'
                                  ? 'text-amber-700'
                                  : bus.status === 'mantenimiento'
                                  ? 'text-red-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {bus.status === 'en_ruta'
                                ? 'En ruta'
                                : bus.status === 'mantenimiento'
                                ? `En taller (${Math.round(bus.maintenanceProgress * 100)}%)`
                                : 'En terminal'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-14 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    bus.condition >= 75
                                      ? 'bg-emerald-600'
                                      : bus.condition >= 45
                                      ? 'bg-amber-500'
                                      : 'bg-red-600'
                                  }`}
                                  style={{ width: `${Math.round(bus.condition)}%` }}
                                />
                              </div>
                              <span className="font-mono text-[11px]">
                                {Math.round(bus.condition)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={bus.assignedRouteId || ''}
                              onChange={(e) => onAssignRoute(bus.id, e.target.value || null)}
                              className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 max-w-[180px]"
                            >
                              <option value="">Sin ruta asignada</option>
                              {routes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {getTerminalCity(r.originId)} – {getTerminalCity(r.destId)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {formatCOP(bus.totalFuelSpentCop + bus.totalTollsPaidCop)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700">
                            {formatCOP(bus.totalRevenueCop)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleAutoDispatch(bus.id)}
                                className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1"
                              >
                                {bus.autoDispatch ? (
                                  <Play className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Pause className="w-3 h-3 text-slate-400" />
                                )}
                                Auto
                              </button>

                              {bus.status === 'en_terminal' && (
                                <button
                                  type="button"
                                  onClick={() => setSubTab('taller')}
                                  className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1"
                                >
                                  <Wrench className="w-3 h-3" />
                                  Taller
                                </button>
                              )}

                              {bus.status !== 'en_ruta' && fleet.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => onSellBus(bus.id)}
                                  title={`Vender por ${formatCOP(resaleValue)}`}
                                  className="px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded border border-red-200"
                                >
                                  Vender
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Dealership Showcase - All Bus Types */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-display font-bold text-slate-900">
                  Concesionario de buses: todos los tipos
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Desde Chivas tradicionales y Aerovans hasta Buses Eléctricos Cero Emisiones y Doble Piso G8 VIP.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                  Terminal base de entrega:
                </label>
                <select
                  value={selectedHomeTerminal}
                  onChange={(e) => setSelectedHomeTerminal(e.target.value)}
                  className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {offices.map((o) => (
                    <option key={o.terminalId} value={o.terminalId}>
                      {getTerminalCity(o.terminalId)} (Taquilla Nv.{o.level})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
              {CLASS_FILTERS.map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setClassFilter(cf.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    classFilter === cf.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredModels.map((model) => {
                const canAfford = cashCop >= model.priceCop;
                const customName = nicknames[model.id] || '';
                const imgFailed = failedImages[model.id];

                return (
                  <div
                    key={model.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-48 bg-slate-100 overflow-hidden">
                        {!imgFailed ? (
                          <img
                            src={model.imageUrl}
                            alt={model.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [model.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-100 text-slate-500">
                            <Bus className="w-10 h-10 mb-2" />
                            <span className="text-xs font-medium">{model.name}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-3">
                        <div>
                          <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            <span>
                              {model.brand} · {model.busClass}
                            </span>
                            {model.fuelType === 'Eléctrico' && (
                              <Zap className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </p>
                          <h3 className="text-lg font-display font-bold text-slate-900 mt-0.5">
                            {model.name}
                          </h3>
                        </div>

                        <p className="text-xs text-slate-600">{model.idealTerrain}</p>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs tabular-nums">
                          <div>
                            <p className="text-slate-500">Capacidad</p>
                            <p className="font-mono font-semibold text-slate-900">
                              {model.seats} sillas
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Energía</p>
                            <p className="font-mono font-semibold text-slate-900">
                              {model.fuelType === 'Eléctrico'
                                ? `${formatCOP(model.electricCostPerKmCop ?? 280)}/km`
                                : `${model.kmPerGallon} km/gal`}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Confort</p>
                            <p className="font-mono font-semibold text-slate-900">
                              {model.comfortScore}/100
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="text-xs text-slate-500">Precio de lista</span>
                        <span className="text-base font-mono font-bold text-slate-900">
                          {formatCOP(model.priceCop)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customName}
                          onChange={(e) =>
                            setNicknames((prev) => ({ ...prev, [model.id]: e.target.value }))
                          }
                          placeholder={`Ej. ${model.busClass.split(' ')[0]} ${fleet.length + 101}`}
                          className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="button"
                          disabled={!canAfford || offices.length === 0}
                          onClick={() => {
                            onBuyBus(
                              model.id,
                              selectedHomeTerminal,
                              customName.trim() ||
                                `${model.busClass.split(' ')[0]} ${fleet.length + 101}`
                            );
                            setNicknames((prev) => ({ ...prev, [model.id]: '' }));
                          }}
                          className="h-9 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          {canAfford ? (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" />
                              Comprar
                            </>
                          ) : (
                            'Saldo insuf.'
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TALLER MECÁNICO */}
      {subTab === 'taller' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-blue-700" />
                  Taller Mecánico de Flota
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Mantén tus frenos, llantas y motores ACPM al 100% para cruzar cordilleras sin fallas. Instalar una bahía de taller propio ahorra 30% en repuestos y repara al doble de velocidad.
                </p>
              </div>
              <div className="text-right text-xs tabular-nums">
                <p className="text-slate-500">Talleres propios instalados</p>
                <p className="font-mono font-bold text-blue-700 text-base">
                  {workshopOffices.length} / {offices.length} terminales
                </p>
              </div>
            </div>

            {/* Workshop Infrastructure per Owned Terminal */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
              {offices.map((off) => (
                <div
                  key={off.terminalId}
                  className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                    off.hasWorkshopBay
                      ? 'bg-blue-50/60 border-blue-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {getTerminalCity(off.terminalId)}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {off.hasWorkshopBay
                        ? 'Bahía propia activa (-30% repuestos · 2x rapidez)'
                        : 'Sin bahía propia (taller externo)'}
                    </p>
                  </div>
                  {off.hasWorkshopBay ? (
                    <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                  ) : (
                    <button
                      type="button"
                      disabled={cashCop < WORKSHOP_BAY_COST_COP}
                      onClick={() => onBuyWorkshopBay(off.terminalId)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-md whitespace-nowrap"
                    >
                      Instalar ({formatCOP(WORKSHOP_BAY_COST_COP)})
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Buses in Workshop / Ready for Service */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {fleet.map((bus) => {
              const model = BUS_MODELS.find((m) => m.id === bus.modelId);
              const costPrev = estimateMaintenanceCost(bus, model, offices, 'preventivo');
              const costFrenos = estimateMaintenanceCost(bus, model, offices, 'frenos_llantas');
              const costOverhaul = estimateMaintenanceCost(bus, model, offices, 'overhaul');

              return (
                <div
                  key={bus.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900 text-base">
                        {bus.nickname}{' '}
                        <span className="font-mono text-xs text-slate-500">({bus.plate})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {model?.name} · {Math.round(bus.odometerKm).toLocaleString('es-CO')} km · Base{' '}
                        {getTerminalCity(bus.homeTerminalId)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-bold ${
                        bus.condition >= 75
                          ? 'text-emerald-700'
                          : bus.condition >= 45
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {Math.round(bus.condition)}% estado
                    </span>
                  </div>

                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        bus.condition >= 75
                          ? 'bg-emerald-600'
                          : bus.condition >= 45
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                      }`}
                      style={{ width: `${Math.round(bus.condition)}%` }}
                    />
                  </div>

                  {bus.status === 'mantenimiento' ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-amber-900">
                          En reparación ({bus.maintenanceType || 'preventivo'})...
                        </span>
                        <span className="font-mono font-bold text-amber-900">
                          {Math.round(bus.maintenanceProgress * 100)}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-amber-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-600 rounded-full transition-all"
                          style={{ width: `${Math.round(bus.maintenanceProgress * 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : bus.status === 'en_ruta' ? (
                    <p className="text-xs text-slate-500 italic">
                      Esta unidad está en carretera. Espera a que llegue al terminal para ingresarla al taller.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                      <button
                        type="button"
                        disabled={cashCop < costPrev || bus.condition >= 99}
                        onClick={() => onSendToWorkshop(bus.id, 'preventivo')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-45 text-left space-y-0.5"
                      >
                        <p className="text-xs font-semibold text-slate-900">Preventivo</p>
                        <p className="text-[11px] text-emerald-700">+20% estado</p>
                        <p className="font-mono text-[11px] font-bold text-slate-700">
                          {formatCOP(costPrev)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={cashCop < costFrenos || bus.condition >= 99}
                        onClick={() => onSendToWorkshop(bus.id, 'frenos_llantas')}
                        className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-45 text-left space-y-0.5"
                      >
                        <p className="text-xs font-semibold text-slate-900">Frenos/Llantas</p>
                        <p className="text-[11px] text-emerald-700">+45% estado</p>
                        <p className="font-mono text-[11px] font-bold text-slate-700">
                          {formatCOP(costFrenos)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={cashCop < costOverhaul || bus.condition >= 99}
                        onClick={() => onSendToWorkshop(bus.id, 'overhaul')}
                        className="p-2.5 rounded-lg border border-blue-200 bg-blue-50/40 hover:bg-blue-50 disabled:opacity-45 text-left space-y-0.5"
                      >
                        <p className="text-xs font-semibold text-blue-900">Overhaul 100%</p>
                        <p className="text-[11px] text-blue-700">Motor y chasis</p>
                        <p className="font-mono text-[11px] font-bold text-blue-900">
                          {formatCOP(costOverhaul)}
                        </p>
                      </button>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Invertido en taller en esta unidad</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {formatCOP(bus.totalMaintenanceSpentCop)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CONDUCTORES (RRHH) */}
      {subTab === 'conductores' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-700" />
                Conductores profesionales (Licencia C2 y C3)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Contrata conductores con experiencia para operar tus buses. Los conductores C3 conducen de forma eficiente y reducen el consumo de ACPM hasta un 10%.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onHireDriver('C2')}
                className="px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5 text-blue-700" />
                Contratar C2 ($105.000/día · -4% ACPM)
              </button>
              <button
                type="button"
                onClick={() => onHireDriver('C3')}
                className="px-3.5 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Contratar C3 Senior ($135.000/día · -9% ACPM)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {drivers.map((drv) => {
              const assignedBus = fleet.find(
                (b) => b.id === drv.assignedBusId || b.coDriverId === drv.id
              );
              const fatigue = Math.round(drv.fatiguePct ?? 0);
              const isResting = Boolean(
                drv.restingUntilSimMinutes && drv.restingUntilSimMinutes > simMinutes
              );
              const restRem = isResting
                ? Math.max(0, Math.round((drv.restingUntilSimMinutes || 0) - simMinutes))
                : 0;
              const restEndClock = isResting
                ? formatSimClock(drv.restingUntilSimMinutes || simMinutes)
                : null;
              const latestOpinion = feedbacks.find(
                (f) => f.authorRole === 'conductor' && f.authorName === drv.name
              );

              return (
                <div
                  key={drv.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{drv.name}</p>
                      <p className="text-xs text-slate-500">
                        Licencia {drv.licenseType} · {drv.experienceYears} años exp.
                      </p>
                    </div>
                    {drivers.length > 1 && (
                      <button
                        type="button"
                        disabled={assignedBus?.status === 'en_ruta'}
                        onClick={() => onFireDriver(drv.id)}
                        title="Finalizar contrato"
                        className="text-slate-400 hover:text-red-600 disabled:opacity-30 p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Fatiga acumulada</span>
                      <span
                        className={`font-mono font-semibold ${
                          isResting
                            ? 'text-blue-700'
                            : fatigue >= 70
                            ? 'text-red-700'
                            : fatigue >= 40
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {isResting
                          ? `Descansando (${formatDuration(restRem)} · hasta ${restEndClock?.timeStr})`
                          : `${fatigue}%`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          fatigue >= 70
                            ? 'bg-red-600'
                            : fatigue >= 40
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, fatigue)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs tabular-nums pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-slate-500">Nómina diaria</p>
                      <p className="font-mono font-semibold text-slate-900">
                        {formatCOP(drv.dailySalaryCop)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Ahorro ACPM</p>
                      <p className="font-mono font-semibold text-emerald-700">
                        -{drv.fuelSavingsPct}%
                      </p>
                    </div>
                  </div>

                  {latestOpinion && (
                    <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-2 leading-relaxed">
                      “{latestOpinion.comment}”
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] text-slate-500">Vehículo asignado</label>
                      {!isResting && assignedBus?.status !== 'en_ruta' && (
                        <button
                          type="button"
                          onClick={() => onRestDriver(drv.id, 4)}
                          className="text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Dar descanso (4h)
                        </button>
                      )}
                    </div>
                    <select
                      value={drv.assignedBusId || ''}
                      disabled={assignedBus?.status === 'en_ruta'}
                      onChange={(e) => {
                        const targetBusId = e.target.value;
                        if (targetBusId) onAssignDriver(targetBusId, drv.id);
                        else if (drv.assignedBusId) onAssignDriver(drv.assignedBusId, null);
                      }}
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Disponible (sin bus)</option>
                      {fleet.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.nickname} ({b.plate})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
