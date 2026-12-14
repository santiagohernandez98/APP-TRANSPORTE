import React, { useMemo, useState } from 'react';
import { Globe, Landmark, Megaphone, Percent } from 'lucide-react';
import { COLOMBIA_TERMINALS } from '../data/colombiaData';
import {
  ActiveRoute,
  Driver,
  LedgerEntry,
  MarketingState,
  TicketClerk,
} from '../types/sim';
import { formatCOP } from '../utils/format';

export const WEBSITE_LEVELS: Record<
  0 | 1 | 2 | 3,
  { name: string; costCop: number; demandBoostPct: number; desc: string }
> = {
  0: {
    name: 'Sin Página Web',
    costCop: 0,
    demandBoostPct: 0,
    desc: 'Solo venta presencial en terminal.',
  },
  1: {
    name: 'Portal Informativo',
    costCop: 12000000,
    demandBoostPct: 8,
    desc: 'Horarios publicados en internet (+8% pasajeros).',
  },
  2: {
    name: 'Venta Online + Pasarela PSE/QR',
    costCop: 28000000,
    demandBoostPct: 18,
    desc: 'Compra anticipada de tiquetes con QR (+18% pasajeros).',
  },
  3: {
    name: 'App Nacional + Club Viajero',
    costCop: 52000000,
    demandBoostPct: 30,
    desc: 'Posicionamiento nacional, alertas y sillas VIP (+30% pasajeros).',
  },
};

export const AD_CAMPAIGNS: Array<{
  id: Exclude<MarketingState['activeAdCampaign'], 'ninguna'>;
  name: string;
  costCop: number;
  boostPct: number;
  durationDays: number;
  desc: string;
}> = [
  {
    id: 'regional',
    name: 'Pauta Regional Radio y Vallas',
    costCop: 6500000,
    boostPct: 14,
    durationDays: 2,
    desc: 'Cuñas locales y vallas en entradas de terminales.',
  },
  {
    id: 'turismo',
    name: 'Campaña Puentes y Turismo',
    costCop: 9500000,
    boostPct: 20,
    durationDays: 2,
    desc: 'Redes sociales enfocadas en viajeros vacacionales.',
  },
  {
    id: 'nacional',
    name: 'Pauta Nacional TV y Digital',
    costCop: 14500000,
    boostPct: 28,
    durationDays: 3,
    desc: 'Máxima visibilidad en todo el país durante 3 días.',
  },
];

interface FinanceViewProps {
  cashCop: number;
  debtCop: number;
  routes: ActiveRoute[];
  ledger: LedgerEntry[];
  marketing: MarketingState;
  drivers: Driver[];
  clerks: TicketClerk[];
  simMinutes: number;
  onUpgradeWebsite: () => void;
  onLaunchAdCampaign: (id: Exclude<MarketingState['activeAdCampaign'], 'ninguna'>) => void;
  onSetDiscount: (pct: MarketingState['discountCodePct']) => void;
  onTakeLoan: (amountCop: number) => void;
  onRepayLoan: (amountCop: number) => void;
  onResetSimulation: () => void;
}

const CATEGORY_LABELS: Record<LedgerEntry['category'], string> = {
  tiquetes: 'Tiquetes',
  acpm: 'ACPM / Energía',
  peajes: 'Peajes',
  tasa_terminal: 'Tasa terminal',
  compra_bus: 'Compra flota',
  oficina_terminal: 'Taquillas y sitios',
  mantenimiento: 'Taller mecánico',
  encomiendas: 'Encomiendas',
  concesion_terminal: 'Concesión terminal',
  credito: 'Crédito bancario',
  nomina: 'Nómina personal',
  marketing: 'Web y publicidad',
  mitigacion_vial: 'Mitigación vial',
  premio_mision: 'Premio de misión',
};

export const FinanceView: React.FC<FinanceViewProps> = ({
  cashCop,
  debtCop,
  routes,
  ledger,
  marketing,
  drivers,
  clerks,
  simMinutes,
  onUpgradeWebsite,
  onLaunchAdCampaign,
  onSetDiscount,
  onTakeLoan,
  onRepayLoan,
  onResetSimulation,
}) => {
  const [filterCat, setFilterCat] = useState<'todas' | LedgerEntry['category']>('todas');
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(() => {
    let ticketIncome = 0;
    let extraIncome = 0;
    let fuelExpense = 0;
    let tollExpense = 0;
    let workshopExpense = 0;
    let payrollAndMarketing = 0;

    ledger.forEach((entry) => {
      if (entry.category === 'tiquetes') ticketIncome += entry.amountCop;
      else if (
        entry.category === 'encomiendas' ||
        entry.category === 'concesion_terminal' ||
        entry.category === 'premio_mision'
      ) {
        extraIncome += entry.amountCop;
      } else if (entry.category === 'acpm') fuelExpense += Math.abs(entry.amountCop);
      else if (entry.category === 'peajes' || entry.category === 'tasa_terminal') {
        tollExpense += Math.abs(entry.amountCop);
      } else if (entry.category === 'mantenimiento') {
        workshopExpense += Math.abs(entry.amountCop);
      } else if (entry.category === 'nomina' || entry.category === 'marketing') {
        payrollAndMarketing += Math.abs(entry.amountCop);
      }
    });

    return {
      ticketIncome,
      extraIncome,
      fuelExpense,
      tollExpense,
      workshopExpense,
      payrollAndMarketing,
    };
  }, [ledger]);

  const filteredLedger = useMemo(() => {
    const list =
      filterCat === 'todas' ? ledger : ledger.filter((l) => l.category === filterCat);
    return [...list].reverse().slice(0, 90);
  }, [ledger, filterCat]);

  const getCity = (id: string) =>
    COLOMBIA_TERMINALS.find((t) => t.id === id)?.city.replace(' D.C.', '') || id;

  const dailyPayroll =
    drivers.reduce((a, d) => a + d.dailySalaryCop, 0) +
    clerks.reduce((a, c) => a + c.dailySalaryCop, 0);

  const nextWebLevel = marketing.websiteLevel < 3 ? ((marketing.websiteLevel + 1) as 1 | 2 | 3) : null;
  const activeCampaign = AD_CAMPAIGNS.find((c) => c.id === marketing.activeAdCampaign);
  const campaignActive =
    marketing.activeAdCampaign !== 'ninguna' && marketing.adExpiresAtSimMinutes > simMinutes;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-display font-bold text-slate-900">
            Ventas digitales, nómina, ACPM, peajes y libro contable
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Nómina diaria actual: {formatCOP(dailyPayroll)} ({drivers.length} conductores ·{' '}
            {clerks.length} auxiliares de taquilla)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Reiniciar empresa
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSimulation();
                  setConfirmReset(false);
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Confirmar reinicio
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Caja disponible</p>
          <p className="text-base font-mono font-bold text-slate-900 mt-1">{formatCOP(cashCop)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Ingresos totales</p>
          <p className="text-base font-mono font-bold text-emerald-700 mt-1">
            {formatCOP(summary.ticketIncome + summary.extraIncome)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Gasto ACPM / Energía</p>
          <p className="text-base font-mono font-bold text-red-700 mt-1">
            -{formatCOP(summary.fuelExpense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Peajes + Tasas</p>
          <p className="text-base font-mono font-bold text-red-700 mt-1">
            -{formatCOP(summary.tollExpense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Taller mecánico</p>
          <p className="text-base font-mono font-bold text-red-700 mt-1">
            -{formatCOP(summary.workshopExpense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Deuda bancaria</p>
          <p className="text-base font-mono font-bold text-amber-700 mt-1">{formatCOP(debtCop)}</p>
        </div>
      </div>

      {/* Customer Acquisition: Website, Ads, Discounts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Website */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-700" />
                Página Web y Venta Online
              </h2>
              <span className="font-mono text-xs font-bold text-blue-700">
                Nv.{marketing.websiteLevel}/3
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-800">
              {WEBSITE_LEVELS[marketing.websiteLevel].name}
            </p>
            <p className="text-xs text-slate-600">
              {WEBSITE_LEVELS[marketing.websiteLevel].desc}
            </p>
          </div>
          {nextWebLevel ? (
            <button
              type="button"
              disabled={cashCop < WEBSITE_LEVELS[nextWebLevel].costCop}
              onClick={onUpgradeWebsite}
              className="w-full py-2 px-3 text-xs font-semibold bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white rounded-lg transition-colors"
            >
              Mejorar a {WEBSITE_LEVELS[nextWebLevel].name} (
              {formatCOP(WEBSITE_LEVELS[nextWebLevel].costCop)})
            </button>
          ) : (
            <p className="text-xs font-semibold text-emerald-700">
              Portal web nacional al máximo (+30% clientes)
            </p>
          )}
        </div>

        {/* Advertising */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-600" />
              Campañas de Publicidad
            </h2>
            {campaignActive && activeCampaign && (
              <span className="text-[11px] font-semibold text-emerald-700">
                Activa (+{activeCampaign.boostPct}%)
              </span>
            )}
          </div>
          <div className="space-y-2">
            {AD_CAMPAIGNS.map((camp) => (
              <button
                key={camp.id}
                type="button"
                disabled={cashCop < camp.costCop}
                onClick={() => onLaunchAdCampaign(camp.id)}
                className="w-full p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-45 flex items-center justify-between gap-2 text-left"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">{camp.name}</p>
                  <p className="text-[11px] text-slate-500">
                    +{camp.boostPct}% clientes · {camp.durationDays} días
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-blue-700 shrink-0">
                  {formatCOP(camp.costCop)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Promotional Discounts */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <h2 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
              <Percent className="w-4 h-4 text-emerald-700" />
              Códigos de Descuento Comercial
            </h2>
            <p className="text-xs text-slate-600">
              Ofrece descuentos para llenar buses en rutas nuevas o competir contra empresas tradicionales.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([0, 10, 15, 25] as const).map((pct) => {
              const boost = pct === 0 ? 'Normal' : pct === 10 ? '+12% pax' : pct === 15 ? '+22% pax' : '+34% pax';
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onSetDiscount(pct)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    marketing.discountCodePct === pct
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <p className="font-mono text-xs font-bold">
                    {pct === 0 ? 'Sin descuento' : `${pct}% OFF`}
                  </p>
                  <p
                    className={`text-[11px] ${
                      marketing.discountCodePct === pct ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {boost}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bank Financing Card for Expansion */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Landmark className="w-5 h-5 text-blue-700 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-display font-bold text-slate-900">
              Línea de crédito de flota e infraestructura (Findeter / Banca Nacional)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Financia la compra de buses Doble Piso, bahías de taller o concesiones completas de terminales.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTakeLoan(300000000)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Solicitar +$300.000.000
          </button>
          {debtCop > 0 && (
            <button
              type="button"
              disabled={cashCop < Math.min(debtCop, 150000000)}
              onClick={() => onRepayLoan(Math.min(debtCop, 150000000))}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
            >
              Abonar {formatCOP(Math.min(debtCop, 150000000))}
            </button>
          )}
        </div>
      </div>

      {/* Route Performance */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-display font-bold text-slate-900">
            Rendimiento, ACPM y peajes por corredor
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Ruta</th>
                <th className="py-3 px-4 font-semibold text-right">Viajes</th>
                <th className="py-3 px-4 font-semibold text-right">Peajes pagados</th>
                <th className="py-3 px-4 font-semibold text-right">ACPM pagado</th>
                <th className="py-3 px-4 font-semibold text-right">Recaudo total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {routes.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {getCity(r.originId)} ↔ {getCity(r.destId)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{r.totalTripsCompleted}</td>
                  <td className="py-3 px-4 text-right font-mono text-amber-800">
                    {r.totalPeajesPaidCount} ({formatCOP(r.totalTollsPaidCop)})
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-red-700">
                    {formatCOP(r.totalFuelPaidCop)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700">
                    {formatCOP(r.totalRevenueCop)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-display font-bold text-slate-900">
            Libro de movimientos recientes
          </h2>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                'todas',
                'tiquetes',
                'acpm',
                'peajes',
                'mantenimiento',
                'nomina',
                'marketing',
                'oficina_terminal',
                'compra_bus',
                'mitigacion_vial',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterCat === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'todas' ? 'Todos' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[360px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Día / Hora</th>
                <th className="py-2.5 px-4 font-semibold">Concepto</th>
                <th className="py-2.5 px-4 font-semibold">Detalle</th>
                <th className="py-2.5 px-4 font-semibold text-right">Monto (COP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredLedger.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                    Día {entry.day} · {entry.timeLabel}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-700 whitespace-nowrap">
                    {CATEGORY_LABELS[entry.category]}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800">{entry.description}</td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold whitespace-nowrap ${
                      entry.amountCop >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {entry.amountCop >= 0 ? '+' : ''}
                    {formatCOP(entry.amountCop)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
