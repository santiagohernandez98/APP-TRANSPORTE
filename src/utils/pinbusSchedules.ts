import { ActiveRoute, Driver, FeedbackEntry, OwnedBus } from '../types/sim';
import { computeClockAfterOffset, formatSimClock } from './format';

export interface PinbusScheduleSlot {
  departureHHMM: string;
  arrivalHHMM: string;
  dayOffset: number;
  platformSource: 'Pinbus' | 'RedBus';
  serviceTier: string;
  fareCop: number;
  demandLabel: 'Alta demanda' | 'Hora valle' | 'Nocturno VIP';
  seatsHint: string;
}

const SHORT_CORRIDOR_TIMES = ['05:00', '06:30', '08:00', '10:00', '12:00', '14:30', '16:30', '18:30', '20:30'];
const MEDIUM_CORRIDOR_TIMES = ['05:30', '07:30', '09:30', '12:30', '15:00', '17:30', '20:30', '22:00'];
const LONG_CORRIDOR_TIMES = ['06:00', '08:30', '13:30', '17:30', '19:30', '21:00', '22:30', '23:15'];

export function buildPinbusRedbusSlots(route: ActiveRoute): PinbusScheduleSlot[] {
  const baseTimes =
    route.distanceKm > 500
      ? LONG_CORRIDOR_TIMES
      : route.distanceKm > 240
      ? MEDIUM_CORRIDOR_TIMES
      : SHORT_CORRIDOR_TIMES;

  const mergedTimes = Array.from(
    new Set([...(route.availableSchedules || []), ...baseTimes])
  )
    .filter((t) => /^\d{2}:\d{2}$/.test(t))
    .sort()
    .slice(0, 9);

  return mergedTimes.map((hhmm, idx) => {
    const arr = computeClockAfterOffset(hhmm, route.durationMinutes);
    const hour = Number(hhmm.split(':')[0]);
    const isNight = hour >= 18 || hour < 5;
    const isPeak = (hour >= 5 && hour <= 9) || (hour >= 16 && hour <= 21);

    const platformSource: 'Pinbus' | 'RedBus' = idx % 2 === 0 ? 'Pinbus' : 'RedBus';

    let serviceTier = 'Ejecutivo Intermunicipal';
    if (route.distanceKm >= 520) {
      serviceTier = isNight ? 'Doble Piso G8 Cama' : 'Preferencial Más VIP';
    } else if (route.distanceKm >= 260) {
      serviceTier = isNight ? 'Preferencial Plus' : 'Expreso Ejecutivo';
    } else if (route.distanceKm < 160) {
      serviceTier = 'Sprinter / Aerovan';
    }

    const fareMultiplier = isNight && route.distanceKm >= 450 ? 1.08 : isPeak ? 1.03 : 0.96;
    const fareCop = Math.round((route.ticketPriceCop * fareMultiplier) / 1000) * 1000;

    return {
      departureHHMM: hhmm,
      arrivalHHMM: arr.timeStr,
      dayOffset: arr.dayOffset,
      platformSource,
      serviceTier,
      fareCop,
      demandLabel: isNight ? 'Nocturno VIP' : isPeak ? 'Alta demanda' : 'Hora valle',
      seatsHint: route.distanceKm >= 500 ? '58 / 42 sillas' : '40 / 44 sillas',
    };
  });
}

const PASSENGER_NAMES = [
  'Camila Restrepo',
  'Andrés Felipe Mejía',
  'Valeria Gómez',
  'Santiago Patiño',
  'Mariana Córdoba',
  'Juan Pablo Zuluaga',
  'Natalia Sarmiento',
  'Sebastián Orozco',
  'Paula Andrea Díaz',
  'Esteban Villalobos',
];

export function generateArrivalFeedbacks(opts: {
  bus: OwnedBus;
  route: ActiveRoute;
  driver?: Driver;
  coDriver?: Driver;
  routeLabel: string;
  passengers: number;
  seatsTotal: number;
  delayMinutes: number;
  simMinutes: number;
  hadRestStop?: boolean;
}): FeedbackEntry[] {
  const {
    bus,
    route,
    driver,
    coDriver,
    routeLabel,
    passengers,
    seatsTotal,
    delayMinutes,
    simMinutes,
    hadRestStop,
  } = opts;
  const { day, timeStr } = formatSimClock(simMinutes);
  const operatorName = bus.operatorName || route.operatorName || 'Empresa Nacional';
  const paxName = PASSENGER_NAMES[Math.floor(Math.random() * PASSENGER_NAMES.length)];

  const isDelayed = delayMinutes > 35;
  const isLong = route.distanceKm > 300;
  const hasTwoDrivers = Boolean(driver && coDriver);
  const busConditionGood = bus.condition >= 75;
  const occupancyPct = Math.round((passengers / Math.max(1, seatsTotal)) * 100);

  let paxRating: 1 | 2 | 3 | 4 | 5 = 5;
  let paxComment = `Excelente viaje con ${operatorName} en ${routeLabel}. Sillas cómodas, aire acondicionado puntual y llegada tranquila.`;
  let paxCategory: FeedbackEntry['category'] = 'confort';

  if (isDelayed) {
    paxRating = 3;
    paxCategory = 'puntualidad';
    paxComment = `El bus ${bus.plate} tuvo retraso de +${Math.round(delayMinutes)} min por tráfico y estado de la vía en ${routeLabel}, aunque el conductor manejó con prudencia.`;
  } else if (!busConditionGood) {
    paxRating = 3;
    paxCategory = 'confort';
    paxComment = `Viaje cumplido en ${routeLabel} (${occupancyPct}% ocupación), pero la unidad ${bus.plate} ya pide paso por taller en suspensión y cojinería.`;
  } else if (route.pricingStrategy === 'economica') {
    paxRating = 5;
    paxCategory = 'tarifa';
    paxComment = `Muy buena tarifa en Pinbus/RedBus para ${routeLabel}. Relación precio-calidad sobresaliente y abordaje ordenado.`;
  } else if (hadRestStop) {
    paxRating = 5;
    paxCategory = 'descanso';
    paxComment = `Me dio mucha confianza ver la parada de descanso reglamentaria y el relevo de conductor en ruta larga hacia ${routeLabel.split('→')[1]?.trim() || 'destino'}.`;
  }

  const paxEntry: FeedbackEntry = {
    id: `fb-pax-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    authorName: paxName,
    authorRole: 'pasajero',
    busId: bus.id,
    busPlate: bus.plate,
    operatorName,
    routeId: route.id,
    routeLabel,
    rating: paxRating,
    comment: paxComment,
    category: paxCategory,
    simDay: day,
    simTimeStr: timeStr,
  };

  if (!driver) return [paxEntry];

  const fatigue = driver.fatiguePct ?? 20;
  let drvRating: 1 | 2 | 3 | 4 | 5 = 5;
  let drvComment = `Planilla cumplida sin novedad en ${routeLabel}. Unidad ${bus.plate} con buena respuesta de freno motor en ${route.terrainType}.`;
  let drvCategory: FeedbackEntry['category'] = 'seguridad';

  if (isLong && !hasTwoDrivers) {
    drvRating = 2;
    drvCategory = 'descanso';
    drvComment = `Trayecto de ${route.distanceKm} km demasiado exigente para un solo conductor. Se necesita segundo conductor de relevo obligatorio.`;
  } else if (fatigue >= 70) {
    drvRating = 2;
    drvCategory = 'descanso';
    drvComment = `Llegamos con fatiga acumulada (${Math.round(fatigue)}%) en ${bus.plate}. Solicito descanso programado en terminal antes de firmar próxima planilla.`;
  } else if (hasTwoDrivers && hadRestStop) {
    drvRating = 5;
    drvCategory = 'descanso';
    drvComment = `Excelente relevo junto a ${coDriver?.name.split(' ').slice(0, 2).join(' ')} y parada de descanso en ruta. Manejo seguro los ${route.distanceKm} km.`;
  } else if (!busConditionGood) {
    drvRating = 3;
    drvCategory = 'estado_via';
    drvComment = `Carretera pesada y el bus ${bus.plate} marca ${Math.round(bus.condition)}% de estado; recomiendo revisión preventiva de frenos y llantas.`;
  }

  const drvEntry: FeedbackEntry = {
    id: `fb-drv-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    authorName: driver.name,
    authorRole: 'conductor',
    busId: bus.id,
    busPlate: bus.plate,
    operatorName,
    routeId: route.id,
    routeLabel,
    rating: drvRating,
    comment: drvComment,
    category: drvCategory,
    simDay: day,
    simTimeStr: timeStr,
  };

  return [paxEntry, drvEntry];
}

export const INITIAL_FEEDBACKS: FeedbackEntry[] = [
  {
    id: 'fb-init-1',
    authorName: 'Álvaro Javier Pinzón',
    authorRole: 'conductor',
    busId: 'bus-105',
    busPlate: 'G8S-202',
    operatorName: 'Berlinas del Fonce',
    routeId: 'route-bog-smr-buc',
    routeLabel: 'Bogotá → Santa Marta',
    rating: 5,
    comment: 'Con doble tripulación y parada en Bosconia el Doble Piso G8 sube tranquilo por San Gil y la Troncal del Caribe.',
    category: 'descanso',
    simDay: 1,
    simTimeStr: '05:45',
  },
  {
    id: 'fb-init-2',
    authorName: 'Camila Restrepo',
    authorRole: 'pasajero',
    busId: 'bus-101',
    busPlate: 'WOP-482',
    operatorName: 'Expreso Bolivariano',
    routeId: 'route-bog-iba',
    routeLabel: 'Bogotá → Ibagué',
    rating: 5,
    comment: 'Compré por Pinbus la salida de las 05:30 desde Salitre Módulo 1. Bus impecable, pantallas y salida exacta.',
    category: 'confort',
    simDay: 1,
    simTimeStr: '05:50',
  },
  {
    id: 'fb-init-3',
    authorName: 'Segundo Hernán Benavides',
    authorRole: 'conductor',
    busId: 'bus-107',
    busPlate: 'G8I-204',
    operatorName: 'Expreso Bolivariano',
    routeId: 'route-ipi-med',
    routeLabel: 'Ipiales → Medellín',
    rating: 5,
    comment: 'Más de 900 km de cordillera; tener segundo conductor asignado en planilla permite relevo fresco en Popayán y Cartago.',
    category: 'seguridad',
    simDay: 1,
    simTimeStr: '06:05',
  },
  {
    id: 'fb-init-4',
    authorName: 'Santiago Patiño',
    authorRole: 'pasajero',
    busId: 'bus-109',
    busPlate: 'CP-109',
    operatorName: 'Copetran',
    routeId: 'route-bog-val-pref',
    routeLabel: 'Bogotá → Valledupar',
    rating: 4,
    comment: 'Ruta nocturna muy cómoda en Preferencial Más reservada por RedBus; buena parada para desayuno en Aguachica.',
    category: 'tarifa',
    simDay: 1,
    simTimeStr: '06:15',
  },
  {
    id: 'fb-init-5',
    authorName: 'Ramiro José Montes',
    authorRole: 'conductor',
    busId: 'bus-151',
    busPlate: 'CP-151',
    operatorName: 'Copetran',
    routeId: 'route-bog-mtr-cop',
    routeLabel: 'Bogotá → Montería',
    rating: 4,
    comment: 'El paso por Mompox y Los Palmitos ahorra tiempo; con relevo asignado después de La Dorada la jornada es segura.',
    category: 'estado_via',
    simDay: 1,
    simTimeStr: '06:20',
  },
];
