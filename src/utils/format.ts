export function formatCOP(value: number): string {
  const rounded = Math.round(value);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatCompactCOP(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}K`;
  }
  return `${sign}$${Math.round(abs)}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h}h ${m}m`;
}

export function formatSimClock(totalMinutes: number): {
  day: number;
  timeStr: string;
  periodLabel: string;
} {
  const day = Math.floor(totalMinutes / 1440) + 1;
  const minsInDay = Math.floor(totalMinutes % 1440);
  const hours = Math.floor(minsInDay / 60);
  const mins = minsInDay % 60;
  const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  let periodLabel = 'Madrugada';
  if (hours >= 5 && hours < 12) periodLabel = 'Mañana';
  else if (hours >= 12 && hours < 18) periodLabel = 'Tarde';
  else if (hours >= 18 && hours < 22) periodLabel = 'Noche';
  return { day, timeStr, periodLabel };
}

export function generateColombianPlate(): string {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const l1 = letters[Math.floor(Math.random() * letters.length)];
  const l2 = letters[Math.floor(Math.random() * letters.length)];
  const l3 = letters[Math.floor(Math.random() * letters.length)];
  const num = String(Math.floor(100 + Math.random() * 900));
  return `${l1}${l2}${l3}-${num}`;
}

export function computeClockAfterOffset(
  departureHHMM: string,
  offsetMinutes: number
): { timeStr: string; dayOffset: number; hour: number } {
  const [hStr, mStr] = departureHHMM.split(':');
  const baseMins = (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
  const total = Math.max(0, Math.round(baseMins + offsetMinutes));
  const dayOffset = Math.floor(total / 1440);
  const rem = total % 1440;
  const hour = Math.floor(rem / 60);
  const min = rem % 60;
  const timeStr = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  return { timeStr, dayOffset, hour };
}

export function getMealPeriodLabel(hour: number): string {
  if (hour >= 5 && hour < 10) return 'Desayuno';
  if (hour >= 10 && hour < 12) return 'Media mañana';
  if (hour >= 12 && hour < 15) return 'Almuerzo';
  if (hour >= 15 && hour < 18) return 'Onces / Café';
  if (hour >= 18 && hour < 22) return 'Cena';
  return 'Café nocturno';
}

export function getRouteViaSummary(route: {
  viaLabel?: string;
  corridorName: string;
  intermediateStops?: Array<{ name: string }>;
}): string {
  if (route.viaLabel && route.viaLabel.trim().length > 0) {
    return route.viaLabel.trim();
  }
  const viaMatch = route.corridorName.match(/v[ií]a\s+(.+)/i);
  if (viaMatch && viaMatch[1]) {
    return `Vía ${viaMatch[1].trim()}`;
  }
  const stops = (route.intermediateStops || []).map((s) => s.name);
  const hasBuc = stops.some((s) => s.toLowerCase().includes('bucaramanga'));
  const hasDorada = stops.some((s) => s.toLowerCase().includes('dorada') || s.toLowerCase().includes('honda'));
  const hasSanAlberto = stops.some((s) => s.toLowerCase().includes('san alberto'));
  const hasBosconia = stops.some((s) => s.toLowerCase().includes('bosconia'));
  if (hasBuc && hasSanAlberto) {
    return `Vía Bucaramanga (${stops.slice(0, 4).join(' – ')})`;
  }
  if (hasDorada && (hasSanAlberto || hasBosconia)) {
    return `Vía Ruta del Sol (${stops.slice(0, 4).join(' – ')})`;
  }
  if (stops.length > 0) {
    return `Vía ${stops.slice(0, 4).join(' – ')}${stops.length > 4 ? '…' : ''}`;
  }
  return route.corridorName;
}

