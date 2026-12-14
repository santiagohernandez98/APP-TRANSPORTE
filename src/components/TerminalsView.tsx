import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Landmark,
  Loader2,
  Search,
  UserPlus,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import {
  COLOMBIA_TERMINALS,
  OFFICE_LEVEL_INFO,
  TERMINAL_BANNER_IMAGE,
} from '../data/colombiaData';
import {
  OwnedOffice,
  Terminal,
  TerminalNodeType,
  TerminalScrapedIntel,
  TicketClerk,
} from '../types/sim';
import { formatCOP } from '../utils/format';
import { CompanyLogo } from './CompanyLogo';

export const WORKSHOP_BAY_COST_COP = 110000000;

interface TerminalsViewProps {
  offices: OwnedOffice[];
  clerks: TicketClerk[];
  cashCop: number;
  terminalIntel: Record<string, TerminalScrapedIntel>;
  onBuyOffice: (terminalId: string) => void;
  onUpgradeOffice: (terminalId: string) => void;
  onBuyOperationSite: (terminalId: string) => void;
  onBuyTerminalConcession: (terminalId: string) => void;
  onBuyWorkshopBay: (terminalId: string) => void;
  onHireClerk: (terminalId: string, role: TicketClerk['role']) => void;
  onFireClerk: (clerkId: string) => void;
  onSaveTerminalIntel: (intel: TerminalScrapedIntel) => void;
}

const REGIONS = ['Todas', 'Andina', 'Caribe', 'Cafetera', 'Pacífico', 'Orinoquía', 'Amazonía'] as const;
const NODE_TYPES: Array<{ id: 'todos' | TerminalNodeType; label: string }> = [
  { id: 'todos', label: 'Todos los puntos' },
  { id: 'terminal_principal', label: 'Terminales y ciudades' },
  { id: 'municipio_intermedio', label: 'Pueblos intermedios' },
  { id: 'sitio_operacion', label: 'Sitios de operación' },
];

export const TerminalsView: React.FC<TerminalsViewProps> = ({
  offices,
  clerks,
  cashCop,
  terminalIntel,
  onBuyOffice,
  onUpgradeOffice,
  onBuyOperationSite,
  onBuyTerminalConcession,
  onBuyWorkshopBay,
  onHireClerk,
  onFireClerk,
  onSaveTerminalIntel,
}) => {
  const [regionFilter, setRegionFilter] = useState<string>('Todas');
  const [typeFilter, setTypeFilter] = useState<'todos' | TerminalNodeType>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loadingTerminalId, setLoadingTerminalId] = useState<string | null>(null);
  const [scrapeError, setScrapeError] = useState<string | null>(null);

  const officeMap = useMemo(() => {
    const map = new Map<string, OwnedOffice>();
    offices.forEach((o) => map.set(o.terminalId, o));
    return map;
  }, [offices]);

  const filteredTerminals = useMemo(() => {
    return COLOMBIA_TERMINALS.filter((t) => {
      if (regionFilter !== 'Todas' && t.region !== regionFilter) return false;
      if (typeFilter !== 'todos' && t.nodeType !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.city.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          (t.geographyZone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [regionFilter, typeFilter, searchQuery]);

  const handleScrapeTerminal = async (term: Terminal) => {
    setScrapeError(null);
    setLoadingTerminalId(term.id);
    try {
      const res = await fetch('/api/scrape/terminal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          terminalName: term.name,
          city: term.city.replace(' D.C.', ''),
          department: term.department,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error consultando terminal');
      onSaveTerminalIntel({
        terminalId: term.id,
        platformsCount: Number(data.terminalIntel.platformsCount) || term.platformsCount,
        dailyPassengersEstimate: Number(data.terminalIntel.dailyPassengersEstimate) || 18000,
        tasaUsoPromedioCop: Number(data.terminalIntel.tasaUsoPromedioCop) || term.tasaUsoCop,
        mainCompanies: Array.isArray(data.terminalIntel.mainCompanies)
          ? data.terminalIntel.mainCompanies.map(String)
          : [],
        topCorridors: Array.isArray(data.terminalIntel.topCorridors)
          ? data.terminalIntel.topCorridors.map(String)
          : [],
        summary: String(data.terminalIntel.summary || ''),
        scrapedUrl: data.scrapedPage?.status === 'ok' ? data.scrapedPage.url : undefined,
        scrapedExcerpts: data.scrapedPage?.excerpts || [],
        webSources: data.webSources || [],
      });
    } catch (err) {
      setScrapeError(err instanceof Error ? err.message : 'Error al minar terminal');
    } finally {
      setLoadingTerminalId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[210px] flex items-end">
        <img
          src={TERMINAL_BANNER_IMAGE}
          alt="Terminal de Transporte Intermunicipal de Colombia"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
        <div className="relative z-10 p-6 w-full flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-amber-300">
              {COLOMBIA_TERMINALS.length} Ciudades, Pueblos Intermedios y Paradores Viales
            </p>
            <h1 className="text-2xl font-display font-bold text-white mt-1">
              Taquillas, auxiliares, bahías de taller y terminales
            </h1>
            <p className="text-sm text-slate-200 mt-1">
              Compra taquillas para operar rutas, contrata auxiliares de taquilla que aceleran la venta de pasajes, instala talleres propios y adquiere terminales completas.
            </p>
          </div>
          <div className="text-right text-white tabular-nums space-y-1">
            <p className="text-xs text-slate-300">
              Taquillas: {offices.length}/{COLOMBIA_TERMINALS.length} · Talleres:{' '}
              {offices.filter((o) => o.hasWorkshopBay).length} · Auxiliares: {clerks.length}
            </p>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {NODE_TYPES.map((nt) => (
              <button
                key={nt.id}
                type="button"
                onClick={() => setTypeFilter(nt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === nt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {nt.label}
              </button>
            ))}
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {REGIONS.map((reg) => (
              <option key={reg} value={reg}>
                Región: {reg}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar ciudad, pueblo o cordillera..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {scrapeError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg">
          {scrapeError}
        </div>
      )}

      {/* Real Module Division for Terminal de Transporte Salitre (Bogotá D.C.) */}
      {(() => {
        const salitre = COLOMBIA_TERMINALS.find((t) => t.id === 'bogota-salitre');
        const showSalitreModules =
          salitre?.modules &&
          (regionFilter === 'Todas' || regionFilter === 'Andina') &&
          (typeFilter === 'todos' || typeFilter === 'terminal_principal') &&
          (!searchQuery.trim() ||
            'salitre bogota modulo'.includes(searchQuery.toLowerCase()) ||
            salitre.name.toLowerCase().includes(searchQuery.toLowerCase()));
        if (!showSalitreModules || !salitre?.modules) return null;

        return (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-display font-bold text-slate-900">
                  Terminal de Transporte Salitre (Bogotá D.C.) — División por Módulos Reales
                </h2>
                <p className="text-xs text-slate-500">
                  92 plataformas organizadas en 5 módulos por corredor nacional, empresas autorizadas y despacho
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                5 Módulos · 92 Plataformas
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {salitre.modules.map((mod) => (
                <div key={mod.moduleNumber} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: mod.colorHex }}
                      aria-hidden="true"
                    />
                    <span className="font-display font-bold text-slate-900 leading-tight">
                      {mod.name}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                    {mod.platforms}
                  </p>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{mod.corridors}</p>
                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                    {mod.operators.map((op) => (
                      <span
                        key={op}
                        title={op}
                        className="inline-flex items-center gap-1 text-[10px] text-slate-700"
                      >
                        <CompanyLogo name={op} size="sm" />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Terminals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredTerminals.map((term) => {
          const office = officeMap.get(term.id);
          const intel = terminalIntel[term.id];
          const terminalClerks = clerks.filter((c) => c.assignedTerminalId === term.id);
          const nextLevel = office ? ((office.level + 1) as 2 | 3) : null;
          const upgradeCost =
            office && office.level < 3
              ? Math.round(
                  term.officePurchasePriceCop *
                    OFFICE_LEVEL_INFO[nextLevel as 2 | 3].upgradeCostMultiplier
                )
              : 0;

          return (
            <div
              key={term.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      {term.city} · {term.department} · {term.geographyZone || term.region}
                    </p>
                    <h2 className="text-base font-display font-bold text-slate-900 mt-0.5">
                      {term.name}
                    </h2>
                  </div>
                  {office && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Nv.{office.level}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{term.description}</p>

                {term.modules && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="text-[11px] font-semibold text-slate-800">
                      Módulos Salitre ({term.modules.length}):
                    </p>
                    {term.modules.map((mod) => (
                      <p key={mod.moduleNumber} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: mod.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-800">{mod.name}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {mod.platforms}
                        </span>
                      </p>
                    ))}
                  </div>
                )}

                {/* Real Operators with Logos */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {term.mainOperators.map((op) => (
                    <span
                      key={op}
                      title={op}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-700"
                    >
                      <CompanyLogo name={op} size="sm" />
                      <span className="truncate max-w-[100px]">{op}</span>
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs tabular-nums">
                  <div>
                    <p className="text-slate-500">Demanda</p>
                    <p className="font-mono font-semibold text-slate-900">
                      {term.dailyDemandIndex}/100
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Tasa de uso</p>
                    <p className="font-mono font-semibold text-slate-900">
                      {formatCOP(term.tasaUsoCop)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Altitud</p>
                    <p className="font-mono font-semibold text-slate-900">{term.altitudeM} m</p>
                  </div>
                </div>

                {office && (
                  <div className="text-[11px] text-slate-600 space-y-1.5 pt-2 border-t border-slate-100">
                    <p>
                      <strong className="text-slate-900">Taquilla:</strong>{' '}
                      {OFFICE_LEVEL_INFO[office.level].name}
                    </p>
                    <p>
                      <strong className="text-slate-900">Patio / Sitio de operación:</strong>{' '}
                      {office.hasOperationSite ? (
                        <span className="text-emerald-700 font-semibold">
                          Propio (-14% ACPM y encomiendas activas)
                        </span>
                      ) : (
                        'No adquirido'
                      )}
                    </p>
                    <p>
                      <strong className="text-slate-900">Taller propio:</strong>{' '}
                      {office.hasWorkshopBay ? (
                        <span className="text-blue-700 font-semibold">
                          Bahía instalada (-30% repuestos y 2x velocidad)
                        </span>
                      ) : (
                        'Sin bahía de taller'
                      )}
                    </p>
                    <p>
                      <strong className="text-slate-900">Concesión de terminal:</strong>{' '}
                      {office.ownsTerminalConcession ? (
                        <span className="text-amber-700 font-semibold">
                          Propiedad total (recaudo por hora)
                        </span>
                      ) : (
                        'Municipal / Mixta'
                      )}
                    </p>

                    {/* Ticket Clerks in this Terminal */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-blue-700" />
                          Personal de taquilla ({terminalClerks.length}/2)
                        </span>
                      </div>

                      {terminalClerks.map((clk) => (
                        <div
                          key={clk.id}
                          className="flex items-center justify-between bg-slate-50 px-2.5 py-1 rounded border border-slate-200"
                        >
                          <div>
                            <span className="font-medium text-slate-800">{clk.name}</span>
                            <span className="text-slate-500 ml-1">
                              ({clk.role} · +{clk.boardingBoostPct}% pax)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onFireClerk(clk.id)}
                            title="Desvincular auxiliar"
                            className="text-slate-400 hover:text-red-600 p-0.5"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {terminalClerks.length < 2 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onHireClerk(term.id, 'Auxiliar de Taquilla')}
                            className="flex-1 px-2 py-1 text-[11px] font-medium bg-blue-50 hover:bg-blue-100 text-blue-800 rounded border border-blue-200 inline-flex items-center justify-center gap-1"
                          >
                            <UserPlus className="w-3 h-3" />
                            +Auxiliar ($72k/día)
                          </button>
                          <button
                            type="button"
                            onClick={() => onHireClerk(term.id, 'Despachador Senior')}
                            className="flex-1 px-2 py-1 text-[11px] font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 rounded border border-amber-200 inline-flex items-center justify-center gap-1"
                          >
                            <UserPlus className="w-3 h-3" />
                            +Despachador ($95k/día)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {intel && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
                    <p className="font-semibold text-slate-900">
                      Minería web: ~{intel.dailyPassengersEstimate.toLocaleString('es-CO')} pax/día ·{' '}
                      {intel.platformsCount} plataformas
                    </p>
                    <p className="text-slate-600">{intel.summary}</p>
                    {intel.webSources.length > 0 && (
                      <div className="flex flex-wrap gap-3 pt-1">
                        {intel.webSources.slice(0, 2).map((s, idx) => (
                          <a
                            key={idx}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline truncate max-w-[190px]"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{s.title}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={loadingTerminalId === term.id}
                    onClick={() => handleScrapeTerminal(term)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    {loadingTerminalId === term.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    Minar datos
                  </button>

                  {!office ? (
                    <button
                      type="button"
                      disabled={cashCop < term.officePurchasePriceCop}
                      onClick={() => onBuyOffice(term.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      Taquilla ({formatCOP(term.officePurchasePriceCop)})
                    </button>
                  ) : office.level < 3 ? (
                    <button
                      type="button"
                      disabled={cashCop < upgradeCost}
                      onClick={() => onUpgradeOffice(term.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      Mejorar Nv.{office.level + 1} ({formatCOP(upgradeCost)})
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-700">
                      Taquilla Nivel 3
                    </span>
                  )}
                </div>

                {/* Purchase Operation Site, Workshop Bay & Terminal Concession */}
                {office && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!office.hasOperationSite && (
                      <button
                        type="button"
                        disabled={cashCop < term.sitePurchasePriceCop}
                        onClick={() => onBuyOperationSite(term.id)}
                        className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Warehouse className="w-3.5 h-3.5 text-emerald-700" />
                        Sitio oper. ({formatCOP(term.sitePurchasePriceCop)})
                      </button>
                    )}

                    {!office.hasWorkshopBay && (
                      <button
                        type="button"
                        disabled={cashCop < WORKSHOP_BAY_COST_COP}
                        onClick={() => onBuyWorkshopBay(term.id)}
                        className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap border border-blue-200"
                      >
                        <Wrench className="w-3.5 h-3.5 text-blue-700" />
                        Bahía Taller ({formatCOP(WORKSHOP_BAY_COST_COP)})
                      </button>
                    )}

                    {!office.ownsTerminalConcession && (
                      <button
                        type="button"
                        disabled={cashCop < term.terminalBuyoutPriceCop}
                        onClick={() => onBuyTerminalConcession(term.id)}
                        className="w-full px-2.5 py-1.5 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <Landmark className="w-3.5 h-3.5 text-amber-400" />
                        Comprar terminal ({formatCOP(term.terminalBuyoutPriceCop)})
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
