export type NavTab = 'operaciones' | 'mineria' | 'terminales' | 'flota' | 'finanzas';

export type TerrainType =
  | 'Autopista Doble Calzada'
  | 'Montaña Andina'
  | 'Troncal Caribe'
  | 'Piedemonte Llanero'
  | 'Valle Interandino'
  | 'Selva Amazónica';

export type BusClass =
  | 'Chiva Tradicional'
  | 'Microbús Aerovan'
  | 'Buseta Urbana-Regional'
  | 'Busetón Andino'
  | 'Intermunicipal Estándar'
  | 'Intermunicipal Ejecutivo'
  | 'Preferencial Más'
  | 'Bus Eléctrico Cero Emisiones'
  | 'Doble Piso G8';

export type PricingStrategy = 'economica' | 'estandar' | 'ejecutiva';

export type TerminalNodeType = 'terminal_principal' | 'municipio_intermedio' | 'sitio_operacion';

export interface PeajeInfo {
  id: string;
  name: string;
  corridor: string;
  coords: [number, number];
  busFeeCop: number;
  progressOnRoute?: number; // 0 to 1
}

export interface IntermediateStopPoint {
  name: string;
  department: string;
  coords: [number, number];
  progressOnRoute: number; // 0 to 1
  geography?: string;
  isMealStop?: boolean;
  mealNote?: string;
}

export interface TerminalModule {
  moduleNumber: 1 | 2 | 3 | 4 | 5;
  name: string;
  colorHex: string;
  corridors: string;
  operators: string[];
  platforms: string;
}

export interface Terminal {
  id: string;
  name: string;
  city: string;
  department: string;
  region: 'Andina' | 'Caribe' | 'Pacífico' | 'Orinoquía' | 'Cafetera' | 'Amazonía';
  geographyZone?: string;
  nodeType: TerminalNodeType;
  coords: [number, number];
  altitudeM: number;
  dailyDemandIndex: number;
  tasaUsoCop: number;
  officePurchasePriceCop: number;
  sitePurchasePriceCop: number;
  terminalBuyoutPriceCop: number;
  monthlyRentCop: number;
  platformsCount: number;
  mainOperators: string[];
  description: string;
  modules?: TerminalModule[];
}

export interface OwnedOffice {
  terminalId: string;
  level: 1 | 2 | 3;
  hasOperationSite: boolean;
  ownsTerminalConcession: boolean;
  hasWorkshopBay: boolean; // Taller propio en este terminal
  purchasedAtDay: number;
  dailyPassengersHandled: number;
  totalRevenueGeneratedCop: number;
}

export interface BusModel {
  id: string;
  name: string;
  brand: string;
  busClass: BusClass;
  seats: number;
  priceCop: number;
  fuelType: 'ACPM' | 'Eléctrico';
  kmPerGallon: number;
  electricCostPerKmCop?: number;
  cruiseSpeedKmh: number;
  comfortScore: number;
  maintenancePerKmCop: number;
  imageUrl: string;
  idealTerrain: string;
}

export interface OwnedBus {
  id: string;
  plate: string;
  nickname: string;
  operatorName?: string;
  markerColor?: string;
  markerAccent?: string;
  markerTextColor?: string;
  modelId: string;
  homeTerminalId: string;
  assignedRouteId: string | null;
  driverId: string | null;
  coDriverId?: string | null; // Segundo conductor obligatorio en rutas > 300 km
  status: 'en_terminal' | 'en_ruta' | 'mantenimiento';
  condition: number;
  odometerKm: number;
  totalRevenueCop: number;
  totalFuelSpentCop: number;
  totalTollsPaidCop: number;
  totalMaintenanceSpentCop: number;
  maintenanceProgress: number; // 0 to 1 when in workshop
  maintenanceType?: 'preventivo' | 'frenos_llantas' | 'overhaul';
  autoDispatch: boolean;
}

export interface Driver {
  id: string;
  name: string;
  licenseType: 'C2' | 'C3';
  experienceYears: number;
  dailySalaryCop: number;
  fuelSavingsPct: number; // 0 - 12%
  assignedBusId: string | null;
  fatiguePct?: number; // 0 (descansado) - 100 (agotado)
  drivingMinutesSinceRest?: number;
  restingUntilSimMinutes?: number;
}

export interface TicketClerk {
  id: string;
  name: string;
  role: 'Auxiliar de Taquilla' | 'Despachador Senior';
  dailySalaryCop: number;
  boardingBoostPct: number; // e.g. +8% to +16%
  assignedTerminalId: string | null;
}

export interface MarketingState {
  websiteLevel: 0 | 1 | 2 | 3; // 0: Sin web, 1: Web Informativa, 2: Venta Online + QR, 3: App + Checkout Nacional
  activeAdCampaign: 'ninguna' | 'regional' | 'nacional' | 'turismo';
  adExpiresAtSimMinutes: number;
  discountCodePct: 0 | 10 | 15 | 25; // Descuento comercial activo para atraer clientes
}

export interface WebSource {
  url: string;
  title: string;
}

export interface MinedRouteIntel {
  id: string;
  originId: string;
  destId: string;
  corridorName: string;
  terrainType: TerrainType;
  distanceKm: number;
  durationMinutes: number;
  path: [number, number][];
  viaWaypoints?: [number, number][];
  geospatialSource: string;
  avgTicketCop: number;
  minTicketCop: number;
  maxTicketCop: number;
  peajes: PeajeInfo[];
  estimatedTollsCount: number;
  estimatedTotalTollCop: number;
  operators: string[];
  intermediateStops: IntermediateStopPoint[];
  availableSchedules: string[];
  dailyDemandEstimate: number;
  recommendedBusClass: string;
  miningSummary: string;
  scrapedUrl?: string;
  scrapedTitle?: string;
  scrapedExcerpts: string[];
  detectedPricesCop: string[];
  webSources: WebSource[];
  aiNote?: string;
  minedAtIso: string;
}

export interface ActiveRoute {
  id: string;
  originId: string;
  destId: string;
  corridorName: string;
  viaLabel?: string;
  operatorName?: string;
  markerColor?: string;
  markerAccent?: string;
  markerTextColor?: string;
  terrainType: TerrainType;
  distanceKm: number;
  durationMinutes: number;
  path: [number, number][];
  viaWaypoints?: [number, number][];
  returnPath?: [number, number][];
  returnViaWaypoints?: [number, number][];
  ticketPriceCop: number;
  pricingStrategy: PricingStrategy;
  peajes: PeajeInfo[];
  tollsCount: number;
  totalTollCop: number;
  dailyDemand: number;
  competitors: string[];
  intermediateStops: IntermediateStopPoint[];
  selectedSchedules: string[];
  availableSchedules: string[];
  parcelEnabled: boolean;
  totalTripsCompleted: number;
  totalPeajesPaidCount: number;
  totalTollsPaidCop: number;
  totalFuelPaidCop: number;
  totalRevenueCop: number;
  isMinedFromWeb: boolean;
}

export interface ActiveTrip {
  id: string;
  busId: string;
  routeId: string;
  direction: 'outbound' | 'inbound';
  progress: number;
  passengers: number;
  seatsTotal: number;
  ticketPriceCop: number;
  scheduledLabel?: string;
  departureSimMinutes: number;
  estimatedTotalMinutes: number;
  passedPeajesCount: number;
  delayMinutes?: number;
  usingDetour?: boolean;
  coDriverId?: string | null;
  planillaCode?: string;
  planillaSignedBy?: string;
  restingUntilSimMinutes?: number;
  restStopName?: string;
  passedStopIndex?: number;
  officialStopUntilSimMinutes?: number;
  currentStopName?: string;
}

export interface SignedPlanilla {
  id: string;
  planillaCode: string;
  busId: string;
  routeId: string;
  direction: 'outbound' | 'inbound';
  driverId: string;
  coDriverId?: string | null;
  scheduledDepartureHHMM: string;
  scheduledDepartureSimMinutes: number;
  plannedRestMinutes: number;
  plannedRestStop?: string;
  signedBy: string;
  signedAtSimMinutes: number;
  status: 'pendiente' | 'despachada' | 'cancelada';
  checks: {
    tecnicoMecanica: boolean;
    soatPoliza: boolean;
    pruebaAlcoholemia: boolean;
    descansoVerificado: boolean;
    dobleConductorVerificado: boolean;
  };
}

export interface FeedbackEntry {
  id: string;
  authorName: string;
  authorRole: 'conductor' | 'pasajero';
  busId: string;
  busPlate: string;
  operatorName: string;
  routeId: string;
  routeLabel: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  category: 'confort' | 'puntualidad' | 'seguridad' | 'descanso' | 'tarifa' | 'estado_via';
  simDay: number;
  simTimeStr: string;
}

export interface DynamicEvent {
  id: string;
  title: string;
  description: string;
  affectedRegion: string;
  demandMultiplier: number;
  speedMultiplier: number;
  severity: 'positiva' | 'alerta';
  expiresAtSimMinutes: number;
  incidentType?: 'accidente' | 'derrumbe' | 'obra_vial' | 'cierre_puente' | 'clima' | 'demanda';
  roadClosureLevel?: 'paso_restringido' | 'cierre_total';
  affectedRouteId?: string;
  coords?: [number, number];
  progressOnRoute?: number;
  detourActive?: boolean;
  reliefDispatched?: boolean;
  passengersCompensated?: boolean;
  delayMinutesEstimate?: number;
}

export interface LedgerEntry {
  id: string;
  day: number;
  timeLabel: string;
  category:
    | 'tiquetes'
    | 'acpm'
    | 'peajes'
    | 'tasa_terminal'
    | 'compra_bus'
    | 'oficina_terminal'
    | 'mantenimiento'
    | 'encomiendas'
    | 'concesion_terminal'
    | 'credito'
    | 'nomina'
    | 'marketing'
    | 'mitigacion_vial'
    | 'premio_mision';
  description: string;
  amountCop: number;
}

export interface TerminalScrapedIntel {
  terminalId: string;
  platformsCount: number;
  dailyPassengersEstimate: number;
  tasaUsoPromedioCop: number;
  mainCompanies: string[];
  topCorridors: string[];
  summary: string;
  scrapedUrl?: string;
  scrapedExcerpts: string[];
  webSources: WebSource[];
}

export interface SimulationState {
  companyName: string;
  cashCop: number;
  debtCop: number;
  reputation: number;
  simMinutes: number;
  speed: 0 | 1 | 5 | 20 | 60;
  autoDetourEnabled?: boolean;
  manualDispatchOnly?: boolean;
  offices: OwnedOffice[];
  fleet: OwnedBus[];
  drivers: Driver[];
  clerks: TicketClerk[];
  marketing: MarketingState;
  routes: ActiveRoute[];
  trips: ActiveTrip[];
  pendingPlanillas?: SignedPlanilla[];
  feedbacks?: FeedbackEntry[];
  minedLibrary: MinedRouteIntel[];
  terminalIntel: Record<string, TerminalScrapedIntel>;
  activeEvents: DynamicEvent[];
  ledger: LedgerEntry[];
  lastScheduledDispatchKey: Record<string, string>;
  lastPayrollDay: number;
  claimedMissionIds?: string[];
}
