import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Compass,
  Database,
  ExternalLink,
  Fuel,
  Globe,
  Info,
  Loader2,
  MapPin,
  Plus,
  Receipt,
  Search,
  Utensils,
} from 'lucide-react';
import { ACPM_PRICE_PER_GALLON_COP, COLOMBIA_TERMINALS } from '../data/colombiaData';
import { ActiveRoute, MinedRouteIntel, OwnedOffice, Terminal } from '../types/sim';
import {
  computeClockAfterOffset,
  formatCOP,
  formatDuration,
  getMealPeriodLabel,
} from '../utils/format';
import { CompanyLogo } from './CompanyLogo';

interface MiningHubProps {
  minedLibrary: MinedRouteIntel[];
  activeRoutes: ActiveRoute[];
  offices: OwnedOffice[];
  cashCop: number;
  onSaveMinedRoute: (intel: MinedRouteIntel) => void;
  onActivateRoute: (intel: MinedRouteIntel, chosenSchedules: string[]) => void;
  onBuyOffice: (terminalId: string) => void;
}

const QUICK_CORRIDORS: Array<{ originId: string; destId: string; label: string }> = [
  { originId: 'bogota-salitre', destId: 'medellin-norte', label: 'Bogotá ↔ Medellín' },
  { originId: 'bogota-salitre', destId: 'cali-mi-terminal', label: 'Bogotá ↔ Cali' },
  { originId: 'cali-mi-terminal', destId: 'ipiales-terminal', label: 'Cali ↔ Ipiales' },
  { originId: 'medellin-norte', destId: 'cartagena-terminal', label: 'Medellín ↔ Cartagena' },
  { originId: 'bogota-salitre', destId: 'bucaramanga-terminal', label: 'Bogotá ↔ Bucaramanga' },
  { originId: 'bogota-salitre', destId: 'guaviare-terminal', label: 'Bogotá ↔ Guaviare (Selva)' },
  { originId: 'villavicencio-terminal', destId: 'yopal-terminal', label: 'Villavicencio ↔ Yopal (Llano)' },
  { originId: 'neiva-terminal', destId: 'mocoa-terminal', label: 'Neiva ↔ Mocoa (Putumayo)' },
];

function computeArrivalTime(departureHHMM: string, durationMinutes: number): string {
  const [hStr, mStr] = departureHHMM.split(':');
  const startTotal = Number(hStr) * 60 + Number(mStr);
  const endTotal = startTotal + durationMinutes;
  const dayOffset = Math.floor(endTotal / 1440);
  const rem = endTotal % 1440;
  const hh = String(Math.floor(rem / 60)).padStart(2, '0');
  const mm = String(Math.round(rem % 60)).padStart(2, '0');
  return dayOffset > 0 ? `${hh}:${mm} (+${dayOffset}d)` : `${hh}:${mm}`;
}

function analyzeProfitability(intel: MinedRouteIntel, originTasaCop: number) {
  const gallonsNeeded = intel.distanceKm / 13.2;
  const fuelCost = gallonsNeeded * ACPM_PRICE_PER_GALLON_COP;
  const maintenanceCost = intel.distanceKm * 790;
  const driverWage = Math.max(95000, intel.durationMinutes * 380);
  const totalTripCost =
    fuelCost + intel.estimatedTotalTollCop + originTasaCop + maintenanceCost + driverWage;
  const breakEvenSeats = Math.ceil(totalTripCost / intel.avgTicketCop);
  const projectedRevenueAt75Pct = 30 * intel.avgTicketCop;
  const projectedNetProfit = projectedRevenueAt75Pct - totalTripCost;
  const marginPct =
    projectedRevenueAt75Pct > 0
      ? Math.round((projectedNetProfit / projectedRevenueAt75Pct) * 100)
      : 0;

  return {
    gallonsNeeded,
    fuelCost,
    maintenanceCost,
    driverWage,
    totalTripCost,
    breakEvenSeats,
    projectedRevenueAt75Pct,
    projectedNetProfit,
    marginPct,
  };
}

interface DestinationStudyRow {
  terminal: Terminal;
  estKm: number;
  estMinutes: number;
  estTolls: number;
  estTicketCop: number;
  demandScore: number;
  recommendedBus: string;
  profitabilityScore: number;
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function computeDestinationConnectivity(
  origin: Terminal,
  allTerminals: Terminal[]
): DestinationStudyRow[] {
  return allTerminals
    .filter((dest) => dest.id !== origin.id)
    .map((dest) => {
      const straight = haversineKm(origin.coords, dest.coords);
      const mountainous =
        origin.altitudeM > 1400 ||
        dest.altitudeM > 1400 ||
        origin.region === 'Cafetera' ||
        dest.region === 'Cafetera' ||
        dest.region === 'Amazonía';
      const tortuosity = mountainous ? 1.42 : 1.28;
      const estKm = Math.max(45, Math.round(straight * tortuosity));
      const avgSpeed = mountainous ? 52 : 64;
      const estMinutes = Math.round((estKm / avgSpeed) * 60);
      const estTolls = Math.max(1, Math.round(estKm / 118));
      const estTicketCop = Math.round((Math.max(22000, estKm * 238)) / 1000) * 1000;

      // Gravity demand model combining both terminal sizes and sweet-spot highway distance
      const gravity =
        (origin.dailyDemandIndex * dest.dailyDemandIndex) /
        Math.pow(Math.max(120, estKm) / 180, 0.38);
      const demandScore = Math.min(99, Math.max(35, Math.round(gravity / 62)));
      const profitabilityScore = Math.min(
        98,
        Math.round(demandScore * 0.65 + Math.min(35, (estKm / 1000) * 32))
      );

      let recommendedBus = 'Intermunicipal Estándar';
      if (estKm >= 540 && dest.dailyDemandIndex >= 62) {
        recommendedBus = 'Doble Piso G8';
      } else if (estKm >= 300 && dest.dailyDemandIndex >= 65) {
        recommendedBus = 'Preferencial Más';
      } else if (mountainous && estKm >= 160) {
        recommendedBus = 'Busetón Andino';
      } else if (estKm < 160) {
        recommendedBus = 'Microbús Aerovan';
      }

      return {
        terminal: dest,
        estKm,
        estMinutes,
        estTolls,
        estTicketCop,
        demandScore,
        recommendedBus,
        profitabilityScore,
      };
    })
    .sort((a, b) => b.profitabilityScore - a.profitabilityScore);
}

export const MiningHub: React.FC<MiningHubProps> = ({
  minedLibrary,
  activeRoutes,
  offices,
  cashCop,
  onSaveMinedRoute,
  onActivateRoute,
  onBuyOffice,
}) => {
  const [originId, setOriginId] = useState<string>('bogota-salitre');
  const [destId, setDestId] = useState<string>('medellin-norte');
  const [customUrl, setCustomUrl] = useState<string>('');
  const [isScraping, setIsScraping] = useState<boolean>(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [selectedIntelId, setSelectedIntelId] = useState<string | null>(
    minedLibrary[0]?.id ?? null
  );
  const [chosenSchedules, setChosenSchedules] = useState<string[]>([
    '06:30',
    '13:30',
    '21:30',
  ]);
  const [studyScope, setStudyScope] = useState<'todos' | 'larga' | 'media' | 'corta'>('todos');

  const ownedSet = useMemo(() => new Set(offices.map((o) => o.terminalId)), [offices]);

  const selectedIntel = useMemo(
    () => minedLibrary.find((m) => m.id === selectedIntelId) || minedLibrary[0] || null,
    [minedLibrary, selectedIntelId]
  );

  const getTerminal = (id: string) => COLOMBIA_TERMINALS.find((t) => t.id === id);

  const originStudyResults = useMemo(() => {
    const originTerm = COLOMBIA_TERMINALS.find((t) => t.id === originId);
    if (!originTerm) return [];
    const rows = computeDestinationConnectivity(originTerm, COLOMBIA_TERMINALS);
    if (studyScope === 'larga') return rows.filter((r) => r.estKm >= 500).slice(0, 8);
    if (studyScope === 'media') return rows.filter((r) => r.estKm >= 200 && r.estKm < 500).slice(0, 8);
    if (studyScope === 'corta') return rows.filter((r) => r.estKm < 200).slice(0, 8);
    return rows.slice(0, 8);
  }, [originId, studyScope]);

  const handleScrape = async (overrideOrigin?: string, overrideDest?: string) => {
    const oId = overrideOrigin || originId;
    const dId = overrideDest || destId;
    if (oId === dId) {
      setScrapeError('Selecciona terminales o municipios diferentes para origen y destino.');
      return;
    }
    const originTerm = getTerminal(oId);
    const destTerm = getTerminal(dId);
    if (!originTerm || !destTerm) return;

    setScrapeError(null);
    setIsScraping(true);
    try {
      const res = await fetch('/api/scrape/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originName: originTerm.name,
          originCity: originTerm.city.replace(' D.C.', ''),
          originCoords: originTerm.coords,
          destName: destTerm.name,
          destCity: destTerm.city.replace(' D.C.', ''),
          destCoords: destTerm.coords,
          customUrl: customUrl.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Fallo al extraer información de la ruta.');
      }

      const avail: string[] = Array.isArray(data.minedIntelligence.availableSchedules)
        ? data.minedIntelligence.availableSchedules
        : ['05:30', '08:00', '12:00', '16:30', '21:30'];

      const newIntel: MinedRouteIntel = {
        id: `mined-${oId}-${dId}-${Date.now()}`,
        originId: oId,
        destId: dId,
        corridorName: data.minedIntelligence.corridorName,
        terrainType: data.minedIntelligence.terrainType,
        distanceKm: data.geospatial.distanceKm,
        durationMinutes: data.geospatial.durationMinutes,
        path: data.geospatial.path,
        geospatialSource: data.geospatial.source,
        avgTicketCop: data.minedIntelligence.avgTicketCop,
        minTicketCop: data.minedIntelligence.minTicketCop,
        maxTicketCop: data.minedIntelligence.maxTicketCop,
        peajes: data.minedIntelligence.peajes || [],
        estimatedTollsCount: data.minedIntelligence.estimatedTollsCount,
        estimatedTotalTollCop: data.minedIntelligence.estimatedTotalTollCop,
        operators: data.minedIntelligence.operators,
        intermediateStops: data.minedIntelligence.intermediateStops || [],
        availableSchedules: avail,
        dailyDemandEstimate: data.minedIntelligence.dailyDemandEstimate,
        recommendedBusClass: data.minedIntelligence.recommendedBusClass,
        miningSummary: data.minedIntelligence.miningSummary,
        scrapedUrl: data.scrapedPage?.status === 'ok' ? data.scrapedPage.url : undefined,
        scrapedTitle: data.scrapedPage?.title || undefined,
        scrapedExcerpts: data.scrapedPage?.excerpts || [],
        detectedPricesCop: data.scrapedPage?.detectedPricesCop || [],
        webSources: data.webSources || [],
        aiNote: data.minedIntelligence.aiNote,
        minedAtIso: new Date().toISOString(),
      };

      onSaveMinedRoute(newIntel);
      setSelectedIntelId(newIntel.id);
      setChosenSchedules(avail.slice(0, 3));
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Error de red durante la extracción.');
    } finally {
      setIsScraping(false);
    }
  };

  const toggleScheduleChoice = (hr: string) => {
    setChosenSchedules((prev) =>
      prev.includes(hr) ? prev.filter((x) => x !== hr) : [...prev, hr].sort()
    );
  };

  const isRouteActive = (oId: string, dId: string) =>
    activeRoutes.some(
      (r) => (r.originId === oId && r.destId === dId) || (r.originId === dId && r.destId === oId)
    );

  return (
    <div className="space-y-6">
      {/* Route Search & Scraping Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900">
              Buscador de rutas reales, peajes, ACPM y horarios
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-3xl">
              Calcula carreteras reales por OpenStreetMap/OSRM, detecta automáticamente los peajes y pueblos intermedios en ruta, y verifica la hora exacta de salida y llegada antes de abrir operación.
            </p>
          </div>
          <div className="text-right text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-slate-900">{minedLibrary.length}</span> corredores
            consultados
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Corredores sugeridos:</span>
          {QUICK_CORRIDORS.map((qc) => (
            <button
              key={qc.label}
              type="button"
              disabled={isScraping}
              onClick={() => {
                setOriginId(qc.originId);
                setDestId(qc.destId);
                handleScrape(qc.originId, qc.destId);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {qc.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2 border-t border-slate-100">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Ciudad / Municipio de origen
            </label>
            <select
              value={originId}
              onChange={(e) => setOriginId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {COLOMBIA_TERMINALS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.city.replace(' D.C.', '')} ({t.department} · {t.geographyZone || t.region})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Ciudad / Municipio de destino
            </label>
            <select
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {COLOMBIA_TERMINALS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.city.replace(' D.C.', '')} ({t.department} · {t.geographyZone || t.region})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              URL adicional para scraping HTML (opcional)
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://es.wikipedia.org/wiki/..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              disabled={isScraping}
              onClick={() => handleScrape()}
              className="w-full h-10 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              {isScraping ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Buscando...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  Buscar ruta
                </>
              )}
            </button>
          </div>
        </div>

        {scrapeError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg">
            {scrapeError}
          </div>
        )}
      </div>

      {/* City Origin Connectivity Study Algorithm */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Compass className="w-5 h-5 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Estudio inteligente de destinos desde{' '}
                {getTerminal(originId)?.city.replace(' D.C.', '') || 'Origen'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                El algoritmo analiza demanda gravitacional, relieve, peajes y rentabilidad para recomendar a qué ciudades y municipios abrir rutas desde el origen seleccionado.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'todos', label: 'Top rentables' },
                { id: 'larga', label: 'Larga (>500 km · G8)' },
                { id: 'media', label: 'Media (200–500 km)' },
                { id: 'corta', label: 'Corta (<200 km)' },
              ] as const
            ).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setStudyScope(sc.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  studyScope === sc.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Destino recomendado</th>
                <th className="py-2.5 px-4 font-semibold">Bus sugerido</th>
                <th className="py-2.5 px-4 font-semibold text-right">Distancia est.</th>
                <th className="py-2.5 px-4 font-semibold text-right">Duración</th>
                <th className="py-2.5 px-4 font-semibold text-right">Peajes</th>
                <th className="py-2.5 px-4 font-semibold text-right">Demanda / Potencial</th>
                <th className="py-2.5 px-4 font-semibold text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {originStudyResults.map((row) => {
                const alreadyOpen = isRouteActive(originId, row.terminal.id);
                return (
                  <tr key={row.terminal.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900">
                        {row.terminal.city.replace(' D.C.', '')} ({row.terminal.department})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.terminal.geographyZone || row.terminal.region}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{row.recommendedBus}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{row.estKm} km</td>
                    <td className="py-2.5 px-4 text-right font-mono">
                      {formatDuration(row.estMinutes)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono">~{row.estTolls}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700">
                      {row.demandScore}/100 · {formatCOP(row.estTicketCop)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {alreadyOpen ? (
                        <span className="text-emerald-700 font-semibold">Ruta activa</span>
                      ) : (
                        <button
                          type="button"
                          disabled={isScraping}
                          onClick={() => {
                            setDestId(row.terminal.id);
                            handleScrape(originId, row.terminal.id);
                          }}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-md whitespace-nowrap"
                        >
                          Estudiar OSRM
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Route Dossier */}
      {selectedIntel ? (
        (() => {
          const originTerm = getTerminal(selectedIntel.originId);
          const destTerm = getTerminal(selectedIntel.destId);
          const analysis = analyzeProfitability(selectedIntel, originTerm?.tasaUsoCop ?? 4800);
          const hasOriginOffice = ownedSet.has(selectedIntel.originId);
          const hasDestOffice = ownedSet.has(selectedIntel.destId);
          const canActivate = hasOriginOffice || hasDestOffice;
          const alreadyActive = isRouteActive(selectedIntel.originId, selectedIntel.destId);
          const firstSched = chosenSchedules[0] || selectedIntel.availableSchedules[0] || '06:00';

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Real Road, Intermediate Stops, Schedules & Peajes */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                {selectedIntel.aiNote && (
                  <div className="flex items-start gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                    <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>{selectedIntel.aiNote}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">
                      {selectedIntel.terrainType} · {selectedIntel.geospatialSource}
                    </p>
                    <h2 className="text-lg font-display font-bold text-slate-900 mt-1">
                      {originTerm?.city.replace(' D.C.', '')} ↔{' '}
                      {destTerm?.city.replace(' D.C.', '')} — {selectedIntel.corridorName}
                    </h2>
                  </div>

                  {alreadyActive ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Ruta activa en mapa
                    </span>
                  ) : canActivate ? (
                    <button
                      type="button"
                      onClick={() =>
                        onActivateRoute(
                          selectedIntel,
                          chosenSchedules.length > 0
                            ? chosenSchedules
                            : selectedIntel.availableSchedules.slice(0, 2)
                        )
                      }
                      className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      Crear ruta ({chosenSchedules.length} horarios)
                    </button>
                  ) : (
                    originTerm && (
                      <button
                        type="button"
                        disabled={cashCop < originTerm.officePurchasePriceCop}
                        onClick={() => onBuyOffice(originTerm.id)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Comprar taquilla en {originTerm.city.replace(' D.C.', '')} (
                        {formatCOP(originTerm.officePurchasePriceCop)})
                      </button>
                    )
                  )}
                </div>

                {/* Specs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
                  <div>
                    <p className="text-xs text-slate-500">Distancia real OSRM</p>
                    <p className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                      {selectedIntel.distanceKm} km
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Duración estimada</p>
                    <p className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                      {formatDuration(selectedIntel.durationMinutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Peajes contados</p>
                    <p className="text-lg font-mono font-bold text-amber-700 mt-0.5">
                      {selectedIntel.peajes.length} ({formatCOP(selectedIntel.estimatedTotalTollCop)})
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Tiquete promedio</p>
                    <p className="text-lg font-mono font-bold text-blue-700 mt-0.5">
                      {formatCOP(selectedIntel.avgTicketCop)}
                    </p>
                  </div>
                </div>

                {/* Real Departure -> Arrival Schedules */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-700" />
                    Horarios reales de salida y hora estimada de llegada
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {selectedIntel.availableSchedules.map((hr) => {
                      const active = chosenSchedules.includes(hr);
                      const arrival = computeArrivalTime(hr, selectedIntel.durationMinutes);
                      return (
                        <button
                          key={hr}
                          type="button"
                          onClick={() => toggleScheduleChoice(hr)}
                          className={`p-2 rounded-lg border text-left transition-colors tabular-nums ${
                            active
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <p className="font-mono text-xs font-bold">Sale {hr}</p>
                          <p
                            className={`font-mono text-[11px] ${
                              active ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            Llega {arrival}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Intermediate Towns & Meal Paraderos with Passage Times */}
                {selectedIntel.intermediateStops.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      Pueblos intermedios y paraderos de alimentación (salida {firstSched})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs tabular-nums">
                      {selectedIntel.intermediateStops.map((stop) => {
                        const passMins = Math.round(
                          stop.progressOnRoute * selectedIntel.durationMinutes
                        );
                        const passClock = computeClockAfterOffset(firstSched, passMins);
                        const passTime =
                          passClock.dayOffset > 0
                            ? `${passClock.timeStr} (+${passClock.dayOffset}d)`
                            : passClock.timeStr;
                        const mealLabel = stop.isMealStop
                          ? getMealPeriodLabel(passClock.hour)
                          : null;
                        return (
                          <div
                            key={stop.name}
                            className={`flex items-center justify-between px-3 py-1.5 rounded-md border gap-2 ${
                              stop.isMealStop
                                ? 'bg-amber-50/70 border-amber-200'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-slate-800 flex items-center gap-1 truncate">
                                {stop.isMealStop && (
                                  <Utensils className="w-3 h-3 text-amber-700 shrink-0" />
                                )}
                                <span className="truncate">
                                  {stop.name} ({stop.department})
                                </span>
                              </span>
                              <span className="text-[10px] text-slate-500 block truncate">
                                {stop.isMealStop
                                  ? `Paradero de comida · ${mealLabel}${
                                      stop.mealNote ? ` · ${stop.mealNote}` : ''
                                    }`
                                  : stop.geography || 'Parada intermedia'}
                              </span>
                            </div>
                            <span className="font-mono text-slate-600 shrink-0">~{passTime}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Real Toll Booths List */}
                {selectedIntel.peajes.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-amber-700" />
                      Detalle de peajes en el corredor ({selectedIntel.peajes.length} casetas)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs tabular-nums">
                      {selectedIntel.peajes.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between px-3 py-1.5 bg-amber-50/50 rounded-md border border-amber-200/70"
                        >
                          <span className="text-slate-800 font-medium">{p.name}</span>
                          <span className="font-mono font-semibold text-amber-800">
                            {formatCOP(p.busFeeCop)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Operators */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedIntel.miningSummary}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {selectedIntel.operators.map((op) => (
                      <div key={op} className="inline-flex items-center gap-1.5 text-xs text-slate-800">
                        <CompanyLogo name={op} size="sm" />
                        <span className="font-medium">{op}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedIntel.webSources.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-semibold text-slate-900">
                      Fuentes web consultadas
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {selectedIntel.webSources.slice(0, 5).map((src, idx) => (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline max-w-[260px] truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: ACPM & Unit Economics */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="text-base font-display font-bold text-slate-900 flex items-center gap-2">
                    <Fuel className="w-4 h-4 text-amber-600" />
                    Desglose de ACPM, peajes y taller
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Referencia bus 40 sillas · ACPM a {formatCOP(ACPM_PRICE_PER_GALLON_COP)}/galón
                  </p>
                </div>

                <div className="space-y-3 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      ACPM ({analysis.gallonsNeeded.toFixed(1)} galones)
                    </span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatCOP(analysis.fuelCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Peajes ({selectedIntel.peajes.length} casetas reales)
                    </span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatCOP(selectedIntel.estimatedTotalTollCop)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Tasa terminal + conductor</span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatCOP((originTerm?.tasaUsoCop ?? 4800) + analysis.driverWage)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Provisión de taller y desgaste</span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatCOP(analysis.maintenanceCost)}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex justify-between font-semibold">
                    <span className="text-slate-900">Costo total por viaje</span>
                    <span className="font-mono text-slate-900">
                      {formatCOP(analysis.totalTripCost)}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3 tabular-nums">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Punto de equilibrio</span>
                    <span className="font-mono font-bold text-slate-900">
                      {analysis.breakEvenSeats} / 40 sillas (
                      {Math.round((analysis.breakEvenSeats / 40) * 100)}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Utilidad neta al 75% de ocupación</span>
                    <span
                      className={`font-mono font-bold ${
                        analysis.projectedNetProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatCOP(analysis.projectedNetProfit)} ({analysis.marginPct}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Bus recomendado</span>
                    <span className="font-semibold text-slate-900">
                      {selectedIntel.recommendedBusClass}
                    </span>
                  </div>
                </div>

                {!canActivate && !alreadyActive && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    Debes comprar taquilla u operación en{' '}
                    <strong>{originTerm?.city.replace(' D.C.', '')}</strong> o{' '}
                    <strong>{destTerm?.city.replace(' D.C.', '')}</strong> para inaugurar esta ruta.
                  </p>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Database className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-display font-semibold text-slate-900">
            Busca cualquier ruta colombiana arriba para extraer carretera real, peajes y horarios
          </h3>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Puedes probar cualquiera de los corredores sugeridos o elegir dos ciudades de los menús desplegables.
          </p>
        </div>
      )}

      {/* Comparative Table */}
      {minedLibrary.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-display font-bold text-slate-900">
              Rutas consultadas y comparativa de peajes
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Corredor</th>
                  <th className="py-3 px-4 font-semibold">Pueblos intermedios</th>
                  <th className="py-3 px-4 font-semibold text-right">Distancia</th>
                  <th className="py-3 px-4 font-semibold text-right">Peajes</th>
                  <th className="py-3 px-4 font-semibold text-right">Tiquete</th>
                  <th className="py-3 px-4 font-semibold text-right">Margen</th>
                  <th className="py-3 px-4 font-semibold text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {minedLibrary.map((item) => {
                  const o = getTerminal(item.originId);
                  const d = getTerminal(item.destId);
                  const econ = analyzeProfitability(item, o?.tasaUsoCop ?? 4800);
                  const active = isRouteActive(item.originId, item.destId);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setSelectedIntelId(item.id);
                        setChosenSchedules(item.availableSchedules.slice(0, 3));
                      }}
                      className={`cursor-pointer hover:bg-slate-50 transition-colors ${
                        selectedIntel?.id === item.id ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {o?.city.replace(' D.C.', '')} ↔ {d?.city.replace(' D.C.', '')}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                        {item.intermediateStops.map((s) => s.name).join(', ') || 'Directo'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">{item.distanceKm} km</td>
                      <td className="py-3 px-4 text-right font-mono">
                        {item.peajes.length} ({formatCOP(item.estimatedTotalTollCop)})
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                        {formatCOP(item.avgTicketCop)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold ${
                          econ.marginPct >= 15
                            ? 'text-emerald-700'
                            : econ.marginPct >= 0
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {econ.marginPct}%
                      </td>
                      <td className="py-3 px-4 text-right">
                        {active ? (
                          <span className="text-emerald-700 font-semibold">Operando</span>
                        ) : (
                          <span className="text-slate-500">Consultada</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
