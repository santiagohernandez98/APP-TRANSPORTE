import React, { useState } from 'react';
import { Building2, Check, X } from 'lucide-react';
import { REAL_COLOMBIAN_COMPANIES, RealColombianCompany } from '../data/colombiaData';
import { CompanyLogo } from './CompanyLogo';

interface CompanySelectorModalProps {
  isOpen: boolean;
  currentCompanyName: string;
  onClose: () => void;
  onSelectCompany: (companyName: string, unlockHqTerminalId?: string) => void;
}

export const CompanySelectorModal: React.FC<CompanySelectorModalProps> = ({
  isOpen,
  currentCompanyName,
  onClose,
  onSelectCompany,
}) => {
  const [customName, setCustomName] = useState('');

  if (!isOpen) return null;

  const handlePick = (comp: RealColombianCompany) => {
    onSelectCompany(comp.name, comp.hqTerminalId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Empresas reales de transporte en Colombia
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Elige una empresa real colombiana con su escudo y sede principal, o registra tu propia compañía.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de empresa"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {REAL_COLOMBIAN_COMPANIES.map((comp) => {
              const isSelected = currentCompanyName === comp.name;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => handlePick(comp)}
                  className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-blue-700 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <CompanyLogo name={comp.name} size="lg" />
                      <div>
                        <p className="text-sm font-display font-bold text-slate-900">{comp.name}</p>
                        <p className="text-[11px] text-slate-500">Sede principal: {comp.hqCity}</p>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{comp.specialty}</p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Rutas clave: {comp.corridors.join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              O crea tu propia empresa colombiana
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ej. Transportes del Café S.A.S."
                  className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="button"
                disabled={!customName.trim()}
                onClick={() => {
                  onSelectCompany(customName.trim());
                  onClose();
                }}
                className="h-9 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg whitespace-nowrap"
              >
                Usar nombre personalizado
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
