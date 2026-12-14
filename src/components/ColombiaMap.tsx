/// <reference types="google.maps" />
import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  GestureHandling,
  Map3D,
  Map3DCameraChangedEvent,
  MapMode,
  Marker3D,
  Polygon3D,
  Polyline3D,
  Popover,
  useMap3D,
} from '@vis.gl/react-google-maps/3d';
import {
  Compass,
  Globe,
  Layers,
  MapPin,
  Mountain,
  Orbit,
  RotateCcw,
  RotateCw,
  Route as RouteIcon,
} from 'lucide-react';
import { BUS_MODELS } from '../data/colombiaData';
import { COLOMBIA_PEAJES, COLOMBIA_TOWNS } from '../data/colombiaPeajesAndTowns';
import {
  ActiveRoute,
  ActiveTrip,
  BusClass,
  DynamicEvent,
  OwnedBus,
  OwnedOffice,
  Terminal,
} from '../types/sim';
import {
  computeClockAfterOffset,
  formatCOP,
  formatDuration,
  formatSimClock,
  getMealPeriodLabel,
  getRouteViaSummary,
} from '../utils/format';
import { getCompanyBrandColors } from './CompanyLogo';

interface ColombiaMapProps {
  terminals: Terminal[];
  offices: OwnedOffice[];
  routes: ActiveRoute[];
  trips: ActiveTrip[];
  fleet: OwnedBus[];
  activeEvents: DynamicEvent[];
  simMinutes: number;
  companyName?: string;
  selectedTerminalId: string | null;
  selectedRouteId: string | null;
  selectedTripId?: string | null;
  lastArrivalBanner?: string | null;
  onSelectTerminal: (terminalId: string) => void;
  onSelectRoute: (routeId: string) => void;
  onSelectTrip?: (tripId: string | null) => void;
  onQuickNavigate?: (tab: 'terminales' | 'mineria') => void;
}

type MapStyleMode = 'earth3d' | 'satelite' | 'relieve' | 'vial';
type RouteViewMode = 'foco' | 'todas';

const GOOGLE_MAP_LIBRARIES = ['maps3d', 'marker'];
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAP_CONTAINER_STYLE: React.CSSProperties = { width: '100%', height: '100%' };

function simplifyPathForDisplay(
  path: [number, number][],
  maxPoints = 55
): Array<{ lat: number; lng: number }> {
  const len = path.length;
  if (len <= maxPoints) {
    return path.map(([lat, lng]) => ({ lat, lng }));
  }
  const result: Array<{ lat: number; lng: number }> = [];
  const step = (len - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    const [lat, lng] = path[Math.round(i * step)];
    result.push({ lat, lng });
  }
  const [lastLat, lastLng] = path[len - 1];
  result.push({ lat: lastLat, lng: lastLng });
  return result;
}

interface ColombianBiomeZone {
  id: string;
  label: string;
  sublabel: string;
  color: string;
  fillColor: string;
  fillOpacity: number;
  polygon: [number, number][];
  labelCoords: [number, number];
}

const COLOMBIA_BIOME_ZONES: ColombianBiomeZone[] = [
  {
    id: 'selva-amazonica',
    label: 'Selva Amazónica',
    sublabel: 'Bosque húmedo tropical',
    color: '#065f46',
    fillColor: '#10b981',
    fillOpacity: 0.14,
    labelCoords: [0.9, -73.0],
    polygon: [
      [3.1, -74.6],
      [2.8, -71.5],
      [1.8, -68.0],
      [-4.1, -70.0],
      [-0.5, -75.8],
      [1.1, -76.7],
      [2.0, -75.5],
    ],
  },
  {
    id: 'llanos-orientales',
    label: 'Llanos Orientales',
    sublabel: 'Sabana plana · Orinoquía',
    color: '#a16207',
    fillColor: '#eab308',
    fillOpacity: 0.14,
    labelCoords: [5.2, -71.1],
    polygon: [
      [7.1, -71.9],
      [7.1, -69.5],
      [6.1, -67.5],
      [4.2, -67.8],
      [2.9, -71.5],
      [3.3, -73.9],
      [5.3, -72.5],
      [6.4, -71.9],
    ],
  },
  {
    id: 'cordillera-oriental',
    label: 'Cordillera Oriental',
    sublabel: 'Altiplanos y páramos (hasta 5.400 m)',
    color: '#7c2d12',
    fillColor: '#b45309',
    fillOpacity: 0.14,
    labelCoords: [5.6, -73.3],
    polygon: [
      [8.3, -73.3],
      [7.9, -72.4],
      [5.5, -72.6],
      [4.0, -73.7],
      [2.6, -75.1],
      [4.3, -74.5],
      [5.9, -73.8],
      [7.3, -73.2],
    ],
  },
  {
    id: 'cordillera-central',
    label: 'Cordillera Central',
    sublabel: 'Volcanes y nevados (hasta 5.311 m)',
    color: '#7c2d12',
    fillColor: '#9a3412',
    fillOpacity: 0.14,
    labelCoords: [4.8, -75.4],
    polygon: [
      [7.3, -75.3],
      [6.4, -74.9],
      [4.7, -75.1],
      [2.2, -76.2],
      [1.1, -77.1],
      [2.1, -76.6],
      [4.8, -75.8],
      [6.9, -75.6],
    ],
  },
  {
    id: 'llanura-caribe',
    label: 'Llanura del Caribe',
    sublabel: 'Sabanas costeras y Guajira',
    color: '#b45309',
    fillColor: '#f59e0b',
    fillOpacity: 0.12,
    labelCoords: [9.8, -74.6],
    polygon: [
      [11.7, -71.5],
      [10.9, -72.9],
      [8.8, -73.6],
      [8.2, -76.5],
      [10.5, -75.5],
      [11.3, -74.1],
      [12.3, -71.9],
    ],
  },
];

const COLOMBIA_PEAKS: Array<{ name: string; altitude: string; coords: [number, number] }> = [
  { name: 'Sierra Nevada de Santa Marta', altitude: '5.775 m', coords: [10.86, -73.69] },
  { name: 'Nevado del Ruiz', altitude: '5.311 m', coords: [4.8925, -75.3222] },
  { name: 'Alto de La Línea', altitude: '3.265 m', coords: [4.474, -75.559] },
  { name: 'Páramo de Sumapaz', altitude: '4.120 m', coords: [4.08, -74.16] },
];

const DEFAULT_MAP_CENTER = { lat: 5.4, lng: -74.2 };
const DEFAULT_MAP_ZOOM = 6;

const DEFAULT_3D_CAMERA = {
  center: { lat: 5.8, lng: -74.3, altitude: 1800 },
  range: 1120000,
  heading: 12,
  tilt: 48,
  roll: 0,
};

const EARTH_3D_PRESETS: Array<{
  id: string;
  label: string;
  camera: {
    center: { lat: number; lng: number; altitude: number };
    range: number;
    heading: number;
    tilt: number;
    roll: number;
  };
}> = [
  {
    id: 'colombia',
    label: 'Colombia 3D',
    camera: DEFAULT_3D_CAMERA,
  },
  {
    id: 'andes',
    label: 'Andes / Bogotá',
    camera: {
      center: { lat: 4.85, lng: -74.6, altitude: 2200 },
      range: 270000,
      heading: 22,
      tilt: 64,
      roll: 0,
    },
  },
  {
    id: 'caribe',
    label: 'Costa Caribe',
    camera: {
      center: { lat: 10.68, lng: -74.85, altitude: 250 },
      range: 290000,
      heading: -14,
      tilt: 58,
      roll: 0,
    },
  },
  {
    id: 'pacifico',
    label: 'Cali / Eje Cafetero',
    camera: {
      center: { lat: 4.2, lng: -76.0, altitude: 1400 },
      range: 250000,
      heading: 34,
      tilt: 62,
      roll: 0,
    },
  },
];

function checkWebGL2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

function interpolateWithBearingAlongPath(
  path: [number, number][],
  progress: number,
  direction: 'outbound' | 'inbound'
): { coords: [number, number]; facingLeft: boolean; tiltDeg: number } {
  if (path.length === 0) return { coords: [4.65, -74.11], facingLeft: false, tiltDeg: 0 };
  if (path.length === 1) return { coords: path[0], facingLeft: false, tiltDeg: 0 };
  const ordered = direction === 'outbound' ? path : [...path].reverse();
  const clamped = Math.max(0, Math.min(1, progress));
  const totalSegs = ordered.length - 1;
  const exactIdx = clamped * totalSegs;
  const idx = Math.min(totalSegs - 1, Math.floor(exactIdx));
  const localT = exactIdx - idx;
  const [lat1, lon1] = ordered[idx];
  const [lat2, lon2] = ordered[idx + 1];

  const aheadIdx = Math.min(totalSegs, idx + 2);
  const [latAhead, lonAhead] = ordered[aheadIdx];
  const dLon = (lonAhead - lon1) * Math.cos((lat1 * Math.PI) / 180);
  const dLat = latAhead - lat1;

  const facingLeft = dLon < -0.0005;
  let tiltDeg = 0;
  if (Math.abs(dLon) > 0.0001 || Math.abs(dLat) > 0.0001) {
    const rawAngle = (Math.atan2(-dLat, Math.abs(dLon) + 0.0001) * 180) / Math.PI;
    const clampedTilt = Math.max(-42, Math.min(42, Math.round(rawAngle / 8) * 8));
    tiltDeg = facingLeft ? -clampedTilt : clampedTilt;
  }

  return {
    coords: [lat1 + (lat2 - lat1) * localT, lon1 + (lon2 - lon1) * localT],
    facingLeft,
    tiltDeg,
  };
}

function isNearAnyCoord(
  coords: [number, number],
  existing: Array<[number, number]>,
  thresholdDeg = 0.025
): boolean {
  return existing.some(
    ([lat, lon]) =>
      Math.abs(lat - coords[0]) < thresholdDeg && Math.abs(lon - coords[1]) < thresholdDeg
  );
}

const BusVehicleMarker: React.FC<{
  busClass?: BusClass;
  bg: string;
  accent: string;
  textColor?: string;
  initials: string;
  plate: string;
  passengers: number;
  seatsTotal: number;
  delayMinutes?: number;
  usingDetour?: boolean;
  isResting?: boolean;
  facingLeft: boolean;
  tiltDeg: number;
  compact: boolean;
  isHighlighted: boolean;
  isSelectedTrip: boolean;
}> = ({
  busClass,
  bg,
  accent,
  textColor = '#ffffff',
  initials,
  plate,
  passengers,
  seatsTotal,
  delayMinutes,
  usingDetour,
  isResting,
  facingLeft,
  tiltDeg,
  compact,
  isHighlighted,
  isSelectedTrip,
}) => {
  const isDoubleDecker = busClass === 'Doble Piso G8';
  const isSprinter =
    busClass === 'Microbús Aerovan' ||
    busClass === 'Buseta Urbana-Regional' ||
    busClass === 'Chiva Tradicional';
  const upperBg = bg.toUpperCase();
  const isLightBody =
    upperBg === '#F8FAFC' ||
    upperBg === '#EAB308' ||
    upperBg === '#CA8A04' ||
    upperBg === '#84CC16';
  const outlineStroke = isLightBody ? '#0f172a' : '#ffffff';

  return (
    <div
      style={{
        transform: `translateY(10%) scale(${isSelectedTrip ? 1.2 : isHighlighted ? 1.1 : 1})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        cursor: 'pointer',
      }}
    >
      {isSelectedTrip && (
        <div
          style={{
            marginBottom: 2,
            background: '#1d4ed8',
            color: '#ffffff',
            fontSize: 8,
            fontWeight: 800,
            padding: '1px 5px',
            borderRadius: 9999,
            border: '1px solid #ffffff',
            boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
            whiteSpace: 'nowrap',
          }}
        >
          SELECCIONADO
        </div>
      )}
      <div
        style={{
          transform: `rotate(${tiltDeg}deg) scaleX(${facingLeft ? -1 : 1})`,
          filter: isSelectedTrip
            ? 'drop-shadow(0 0 6px rgba(37,99,235,0.95))'
            : 'drop-shadow(0 2px 3px rgba(0,0,0,0.38))',
        }}
      >
        {isDoubleDecker ? (
          <svg width="36" height="20" viewBox="0 0 42 23" fill="none">
            <rect x="6" y="1" width="14" height="2" rx="1" fill="#e2e8f0" />
            <path
              d="M3 5.5C3 3.8 4.3 2.5 6 2.5H34.5C36.8 2.5 38.6 4.1 39.2 6.3L40.5 11.5V17.5C40.5 18.6 39.6 19.5 38.5 19.5H4.5C3.4 19.5 2.5 18.6 2.5 17.5V5.5H3Z"
              fill={bg}
              stroke={outlineStroke}
              strokeWidth="1.35"
            />
            <rect x="5" y="4.5" width="27" height="4.2" rx="1" fill="#0f172a" fillOpacity="0.82" />
            <path d="M33.5 4.5H37.2L38.3 8.7H33.5V4.5Z" fill="#38bdf8" fillOpacity="0.9" />
            <rect x="3" y="9.8" width="36.5" height="2.2" fill={accent} />
            <rect x="5" y="12.6" width="24" height="3.2" rx="0.8" fill="#0f172a" fillOpacity="0.78" />
            <rect x="31" y="12.3" width="6.5" height="3.8" rx="0.8" fill="#7dd3fc" fillOpacity="0.85" />
            <circle cx="9.5" cy="19.8" r="2.7" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
            <circle cx="28" cy="19.8" r="2.7" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
            <circle cx="34.2" cy="19.8" r="2.5" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
          </svg>
        ) : isSprinter ? (
          <svg width="28" height="17" viewBox="0 0 32 19" fill="none">
            <path
              d="M2 5.5C2 3.8 3.3 2.5 5 2.5H23.2C24.8 2.5 26.2 3.4 27.1 4.8L30 9.6V14.5C30 15.3 29.3 16 28.5 16H3.5C2.7 16 2 15.3 2 14.5V5.5Z"
              fill={bg}
              stroke={outlineStroke}
              strokeWidth="1.35"
            />
            <rect x="4" y="4.6" width="16.5" height="4.4" rx="1" fill="#0f172a" fillOpacity="0.8" />
            <path d="M22 4.6H25.3L27.5 9H22V4.6Z" fill="#7dd3fc" fillOpacity="0.9" />
            <rect x="2.5" y="10.2" width="26.5" height="2.2" fill={accent} />
            <circle cx="8" cy="16.2" r="2.4" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
            <circle cx="24" cy="16.2" r="2.4" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
          </svg>
        ) : (
          <svg width="33" height="18" viewBox="0 0 38 20" fill="none">
            <rect x="8" y="1.5" width="12" height="1.8" rx="0.9" fill="#e2e8f0" />
            <path
              d="M2.5 5C2.5 3.6 3.6 2.5 5 2.5H32.5C34.3 2.5 35.8 3.8 36.2 5.5L37 10.5V15.5C37 16.3 36.3 17 35.5 17H4C3.2 17 2.5 16.3 2.5 15.5V5Z"
              fill={bg}
              stroke={outlineStroke}
              strokeWidth="1.35"
            />
            <rect x="4.5" y="4.5" width="24" height="5" rx="1" fill="#0f172a" fillOpacity="0.82" />
            <path d="M30 4.5H34.2L35.4 9.5H30V4.5Z" fill="#7dd3fc" fillOpacity="0.9" />
            <path d="M3 11.2L36 9.8V12.2L3 13.5V11.2Z" fill={accent} />
            <circle cx="9.5" cy="17.2" r="2.5" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
            <circle cx="29.5" cy="17.2" r="2.5" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
          </svg>
        )}
      </div>

      {compact && !isHighlighted && !isSelectedTrip ? (
        <div
          style={{
            marginTop: -2,
            background: 'rgba(15,23,42,0.92)',
            color: '#ffffff',
            border: `1px solid ${accent}`,
            borderRadius: 4,
            padding: '0 4px',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 8,
            fontWeight: 700,
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
          }}
        >
          {initials}
          {isResting ? ' · Pausa' : ''}
        </div>
      ) : (
        <div
          style={{
            marginTop: -1,
            background: isSelectedTrip ? '#1e3a8a' : 'rgba(15,23,42,0.95)',
            color: '#ffffff',
            border: `1.5px solid ${isSelectedTrip ? '#facc15' : accent}`,
            borderRadius: 5,
            padding: '1px 5px',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 9,
            fontWeight: 700,
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 5px rgba(0,0,0,0.38)',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              background: bg,
              color: textColor,
              border: isLightBody ? '1px solid #0f172a' : 'none',
              padding: '0 3px',
              borderRadius: 2,
              marginRight: 4,
              fontSize: 8,
            }}
          >
            {initials}
          </span>
          {plate} · {passengers}/{seatsTotal}
          {isResting ? (
            <span
              style={{
                background: '#0f766e',
                color: '#fff',
                padding: '0 4px',
                borderRadius: 3,
                fontSize: 8,
                fontWeight: 700,
                marginLeft: 3,
              }}
            >
              DESCANSO
            </span>
          ) : usingDetour ? (
            <span
              style={{
                background: '#0284c7',
                color: '#fff',
                padding: '0 4px',
                borderRadius: 3,
                fontSize: 8,
                fontWeight: 700,
                marginLeft: 3,
              }}
            >
              DESVÍO
            </span>
          ) : delayMinutes && delayMinutes > 5 ? (
            <span
              style={{
                background: '#dc2626',
                color: '#fff',
                padding: '0 4px',
                borderRadius: 3,
                fontSize: 8,
                fontWeight: 700,
                marginLeft: 3,
              }}
            >
              +{Math.round(delayMinutes)}m
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
};

interface BusMarker3DItemProps {
  tripId: string;
  lat: number;
  lng: number;
  busClass?: BusClass;
  bg: string;
  accent: string;
  initials: string;
  plate: string;
  label?: string;
  isSelectedTrip: boolean;
  isHighlighted: boolean;
  title: string;
  onSelect: (tripId: string) => void;
}

const BusMarker3DItem = memo<BusMarker3DItemProps>(
  ({
    tripId,
    lat,
    lng,
    busClass,
    bg,
    accent,
    initials,
    isSelectedTrip,
    isHighlighted,
    label,
    title,
    onSelect,
  }) => {
    const isDoubleDecker = busClass === 'Doble Piso G8';
    const upperBg = bg.toUpperCase();
    const isLightBody =
      upperBg === '#F8FAFC' ||
      upperBg === '#EAB308' ||
      upperBg === '#CA8A04' ||
      upperBg === '#84CC16';
    const outlineStroke = isSelectedTrip ? '#facc15' : isLightBody ? '#0f172a' : '#ffffff';

    const busSvgElement = useMemo(
      () => (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={isSelectedTrip ? '48' : isDoubleDecker ? '40' : '34'}
          height={isSelectedTrip ? '30' : isDoubleDecker ? '25' : '22'}
          viewBox="0 0 44 28"
          fill="none"
        >
          <rect
            x="3"
            y="3"
            width="38"
            height="19"
            rx="4.5"
            fill={bg}
            stroke={outlineStroke}
            strokeWidth={isSelectedTrip ? '2.2' : '1.5'}
          />
          <rect x="6" y="6" width="24" height="4.5" rx="1" fill="#0f172a" fillOpacity="0.85" />
          <rect x="31.5" y="6" width="6.5" height="4.5" rx="1" fill="#38bdf8" />
          <rect x="3.5" y="12" width="37" height="3" fill={accent} />
          {isDoubleDecker && (
            <rect x="6" y="16" width="22" height="3" rx="0.8" fill="#0f172a" fillOpacity="0.72" />
          )}
          <circle cx="11" cy="23" r="3" fill="#0f172a" stroke="#ffffff" strokeWidth="1.2" />
          <circle cx="32" cy="23" r="3" fill="#0f172a" stroke="#ffffff" strokeWidth="1.2" />
          <rect x="1" y="0.5" width="16" height="8" rx="2.5" fill="#0f172a" stroke={accent} strokeWidth="0.9" />
          <text
            x="9"
            y="6.2"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="5.2"
            fontWeight="800"
            fontFamily="monospace"
          >
            {initials}
          </text>
        </svg>
      ),
      [bg, accent, outlineStroke, initials, isDoubleDecker, isSelectedTrip]
    );

    const handleClick = useCallback(() => {
      onSelect(tripId);
    }, [onSelect, tripId]);

    return (
      <Marker3D
        position={
          isSelectedTrip || isHighlighted
            ? { lat, lng, altitude: isSelectedTrip ? 55 : 22 }
            : { lat, lng }
        }
        altitudeMode={isSelectedTrip || isHighlighted ? 'RELATIVE_TO_GROUND' : 'CLAMP_TO_GROUND'}
        extruded={isSelectedTrip}
        drawsWhenOccluded={isSelectedTrip}
        sizePreserved={isSelectedTrip || isHighlighted}
        collisionBehavior={'REQUIRED'}
        zIndex={isSelectedTrip ? 140 : isHighlighted ? 110 : 85}
        label={label}
        title={title}
        onClick={handleClick}
      >
        {busSvgElement}
      </Marker3D>
    );
  }
);
BusMarker3DItem.displayName = 'BusMarker3DItem';

const IncidentMarkerBadge: React.FC<{
  incidentType: DynamicEvent['incidentType'];
  detourActive?: boolean;
  bg: string;
  label: string;
}> = ({ incidentType, detourActive, bg, label }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
      <div style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.38))', display: 'flex' }}>
        {detourActive ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1.8" />
            <path
              d="M7 14L11 10L13.5 12.5L17 9M17 9H14M17 9V12"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : incidentType === 'cierre_puente' ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <polygon
              points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8"
              fill="#dc2626"
              stroke="#ffffff"
              strokeWidth="1.8"
            />
            <rect x="6.5" y="10.5" width="11" height="3" rx="1" fill="#ffffff" />
          </svg>
        ) : incidentType === 'derrumbe' ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2.5L22 20H2L12 2.5Z"
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M8 17L11.5 11.5L14.5 14L16.5 17H8Z" fill="#ffffff" />
          </svg>
        ) : incidentType === 'obra_vial' ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect
              x="4"
              y="4"
              width="16"
              height="16"
              rx="3"
              transform="rotate(45 12 12)"
              fill="#ea580c"
              stroke="#ffffff"
              strokeWidth="1.8"
            />
            <path d="M9.5 16L12 8L14.5 16H9.5Z" fill="#ffffff" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2.5L22 20H2L12 2.5Z"
              fill="#dc2626"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <rect x="11.1" y="8.5" width="1.8" height="6" rx="0.9" fill="#ffffff" />
            <circle cx="12" cy="16.8" r="1.1" fill="#ffffff" />
          </svg>
        )}
      </div>
      <span
        style={{
          background: bg,
          color: '#ffffff',
          padding: '1px 5px',
          borderRadius: 4,
          fontSize: 10,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          border: '1px solid rgba(255,255,255,0.9)',
        }}
      >
        {label}
      </span>
    </div>
  );
};

interface MapVectorOverlaysProps {
  routes: ActiveRoute[];
  activeTripRouteKey: string;
  activeEvents: DynamicEvent[];
  selectedRouteId: string | null;
  routeViewMode: RouteViewMode;
  showBiomes: boolean;
  onSelectRoute: (routeId: string) => void;
}

const MapVectorOverlays = memo<MapVectorOverlaysProps>(({
  routes,
  activeTripRouteKey,
  activeEvents,
  selectedRouteId,
  routeViewMode,
  showBiomes,
  onSelectRoute,
}) => {
  const map = useMap();
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const onSelectRouteRef = useRef(onSelectRoute);
  onSelectRouteRef.current = onSelectRoute;

  useEffect(() => {
    polygonsRef.current.forEach((p) => p.setMap(null));
    polygonsRef.current = [];
    if (!map || !showBiomes || typeof google === 'undefined' || !google.maps?.Polygon) return;

    const created: google.maps.Polygon[] = COLOMBIA_BIOME_ZONES.map((zone) => {
      return new google.maps.Polygon({
        map,
        paths: zone.polygon.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: zone.color,
        strokeOpacity: 0.5,
        strokeWeight: 1.2,
        fillColor: zone.fillColor,
        fillOpacity: zone.fillOpacity,
        clickable: false,
        zIndex: 1,
      });
    });

    polygonsRef.current = created;
    return () => {
      created.forEach((p) => p.setMap(null));
      polygonsRef.current = [];
    };
  }, [map, showBiomes]);

  useEffect(() => {
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];
    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return;

    const activeTripRouteIds = new Set(
      activeTripRouteKey ? activeTripRouteKey.split('|') : []
    );
    const created: google.maps.Polyline[] = [];

    routes.forEach((route) => {
      if (!route.path || route.path.length < 2) return;
      const isSelected = route.id === selectedRouteId;
      const hasLiveBus = activeTripRouteIds.has(route.id);
      const routeIncident = activeEvents.find(
        (ev) => ev.affectedRouteId === route.id && ev.severity === 'alerta'
      );

      const strokeColor = routeIncident
        ? routeIncident.detourActive
          ? '#0284c7'
          : routeIncident.roadClosureLevel === 'cierre_total'
          ? '#dc2626'
          : '#d97706'
        : isSelected
        ? route.markerColor?.toUpperCase() === '#CA8A04' ||
          route.markerColor?.toUpperCase() === '#F8FAFC'
          ? '#1d4ed8'
          : route.markerColor || '#1d4ed8'
        : route.markerColor?.toUpperCase() === '#F8FAFC'
        ? '#64748b'
        : route.markerColor || '#1d4ed8';

      const baseOpacity = isSelected
        ? 0.96
        : routeViewMode === 'todas'
        ? 0.72
        : hasLiveBus
        ? 0.25
        : 0.12;
      const baseWeight = isSelected ? 5 : routeViewMode === 'todas' ? 2.6 : 1.7;
      const pathCoords = simplifyPathForDisplay(route.path, isSelected ? 90 : 60);

      if (isSelected) {
        const halo = new google.maps.Polyline({
          map,
          path: pathCoords,
          strokeColor: '#ffffff',
          strokeOpacity: 0.95,
          strokeWeight: 8.5,
          clickable: false,
          zIndex: 40,
        });
        created.push(halo);
      }

      const mainLine = new google.maps.Polyline({
        map,
        path: pathCoords,
        strokeColor,
        strokeOpacity: routeIncident?.detourActive ? 0 : baseOpacity,
        strokeWeight: baseWeight,
        icons: routeIncident?.detourActive
          ? [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: 1,
                  scale: 3,
                },
                offset: '0',
                repeat: '12px',
              },
            ]
          : undefined,
        clickable: true,
        zIndex: isSelected ? 45 : hasLiveBus ? 15 : 8,
      });

      mainLine.addListener('click', () => {
        onSelectRouteRef.current(route.id);
      });
      created.push(mainLine);

      if (isSelected) {
        const innerFlow = new google.maps.Polyline({
          map,
          path: pathCoords,
          strokeColor: '#ffffff',
          strokeOpacity: 0,
          strokeWeight: 2,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: 0.72,
                scale: 2,
              },
              offset: '0',
              repeat: '18px',
            },
          ],
          clickable: false,
          zIndex: 46,
        });
        created.push(innerFlow);
      }

      if (
        route.returnPath &&
        route.returnPath.length > 1 &&
        (isSelected || Boolean(route.returnViaWaypoints))
      ) {
        const returnCoords = simplifyPathForDisplay(route.returnPath, isSelected ? 90 : 55);
        const retLine = new google.maps.Polyline({
          map,
          path: returnCoords,
          strokeColor: route.markerAccent || '#dc2626',
          strokeOpacity: 0,
          strokeWeight: isSelected ? 3.2 : 1.8,
          icons: [
            {
              icon: {
                path: 'M 0,-1 0,1',
                strokeOpacity: isSelected ? 0.9 : 0.48,
                scale: isSelected ? 3 : 2,
              },
              offset: '0',
              repeat: '12px',
            },
          ],
          clickable: true,
          zIndex: isSelected ? 42 : 12,
        });
        retLine.addListener('click', () => {
          onSelectRouteRef.current(route.id);
        });
        created.push(retLine);
      }
    });

    polylinesRef.current = created;
    return () => {
      created.forEach((line) => line.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routes, activeTripRouteKey, activeEvents, selectedRouteId, routeViewMode]);

  return null;
});
MapVectorOverlays.displayName = 'MapVectorOverlays';

interface MapCameraControllerProps {
  resetCounter: number;
  focusCoords: [number, number] | null;
  focusCounter: number;
}

const MapCameraController: React.FC<MapCameraControllerProps> = ({
  resetCounter,
  focusCoords,
  focusCounter,
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map || resetCounter === 0) return;
    map.panTo(DEFAULT_MAP_CENTER);
    map.setZoom(DEFAULT_MAP_ZOOM);
  }, [map, resetCounter]);

  useEffect(() => {
    if (!map || focusCounter === 0 || !focusCoords) return;
    map.panTo({ lat: focusCoords[0], lng: focusCoords[1] });
    const currentZoom = map.getZoom() ?? DEFAULT_MAP_ZOOM;
    if (currentZoom < 7) {
      map.setZoom(7);
    }
  }, [map, focusCounter, focusCoords]);

  return null;
};

interface Map3DCameraControllerProps {
  cameraAction: {
    id: number;
    type: 'preset' | 'focus_bus' | 'orbit' | 'rotate' | 'tilt';
    camera?: typeof DEFAULT_3D_CAMERA;
    coords?: [number, number];
    deltaHeading?: number;
    nextTilt?: number;
  } | null;
}

const Map3DCameraController: React.FC<Map3DCameraControllerProps> = ({ cameraAction }) => {
  const map3d = useMap3D();

  useEffect(() => {
    if (!map3d || !cameraAction) return;

    try {
      map3d.stopCameraAnimation();
    } catch {
      // Ignore if no active animation
    }

    if (cameraAction.type === 'preset' && cameraAction.camera) {
      map3d.flyCameraTo({
        endCamera: cameraAction.camera,
        durationMillis: 1400,
      });
    } else if (cameraAction.type === 'focus_bus' && cameraAction.coords) {
      map3d.flyCameraTo({
        endCamera: {
          center: {
            lat: cameraAction.coords[0],
            lng: cameraAction.coords[1],
            altitude: 500,
          },
          range: 78000,
          heading: map3d.heading ?? 15,
          tilt: 64,
          roll: 0,
        },
        durationMillis: 1300,
      });
    } else if (cameraAction.type === 'orbit') {
      const center = map3d.center;
      map3d.flyCameraAround({
        camera: {
          center: center
            ? { lat: center.lat, lng: center.lng, altitude: center.altitude ?? 1000 }
            : DEFAULT_3D_CAMERA.center,
          range: Math.min(450000, map3d.range || 240000),
          heading: map3d.heading ?? 0,
          tilt: Math.max(52, map3d.tilt || 58),
          roll: 0,
        },
        durationMillis: 14000,
        rounds: 1,
      });
    } else if (cameraAction.type === 'rotate') {
      const center = map3d.center;
      map3d.flyCameraTo({
        endCamera: {
          center: center
            ? { lat: center.lat, lng: center.lng, altitude: center.altitude ?? 1000 }
            : DEFAULT_3D_CAMERA.center,
          range: map3d.range || DEFAULT_3D_CAMERA.range,
          heading: ((map3d.heading ?? 0) + (cameraAction.deltaHeading ?? 45)) % 360,
          tilt: map3d.tilt ?? 48,
          roll: 0,
        },
        durationMillis: 650,
      });
    } else if (cameraAction.type === 'tilt') {
      const center = map3d.center;
      map3d.flyCameraTo({
        endCamera: {
          center: center
            ? { lat: center.lat, lng: center.lng, altitude: center.altitude ?? 1000 }
            : DEFAULT_3D_CAMERA.center,
          range: map3d.range || DEFAULT_3D_CAMERA.range,
          heading: map3d.heading ?? 12,
          tilt: cameraAction.nextTilt ?? 62,
          roll: 0,
        },
        durationMillis: 650,
      });
    }
  }, [map3d, cameraAction]);

  return null;
};

interface RoutePolyline3DItemProps {
  routeId: string;
  outboundPath: Array<{ lat: number; lng: number }>;
  inboundPath?: Array<{ lat: number; lng: number }>;
  strokeColor: string;
  accentColor: string;
  strokeWidth: number;
  isSelected: boolean;
  hasLiveBus: boolean;
  onSelect: (routeId: string) => void;
}

const RoutePolyline3DItem = memo<RoutePolyline3DItemProps>(
  ({
    routeId,
    outboundPath,
    inboundPath,
    strokeColor,
    accentColor,
    strokeWidth,
    isSelected,
    hasLiveBus,
    onSelect,
  }) => {
    const handleClick = useCallback(() => {
      onSelect(routeId);
    }, [onSelect, routeId]);

    return (
      <>
        <Polyline3D
          path={outboundPath}
          strokeColor={strokeColor}
          strokeWidth={strokeWidth}
          outerColor={isSelected ? '#ffffff' : undefined}
          outerWidth={isSelected ? 0.3 : undefined}
          altitudeMode={'CLAMP_TO_GROUND'}
          geodesic={false}
          drawsOccludedSegments={isSelected}
          zIndex={isSelected ? 50 : hasLiveBus ? 15 : 6}
          onClick={handleClick}
        />
        {inboundPath && (
          <Polyline3D
            path={inboundPath}
            strokeColor={accentColor}
            strokeWidth={isSelected ? 3.5 : 2}
            altitudeMode={'CLAMP_TO_GROUND'}
            geodesic={false}
            drawsOccludedSegments={isSelected}
            zIndex={isSelected ? 45 : 10}
            onClick={handleClick}
          />
        )}
      </>
    );
  }
);
RoutePolyline3DItem.displayName = 'RoutePolyline3DItem';

interface TerminalMarker3DItemProps {
  term: Terminal;
  bg: string;
  isOwned: boolean;
  isSelected: boolean;
  isRouteEndpoint: boolean;
  showCityLabel: boolean;
  onSelect: (terminalId: string) => void;
}

const TerminalMarker3DItem = memo<TerminalMarker3DItemProps>(
  ({ term, bg, isOwned, isSelected, isRouteEndpoint, showCityLabel, onSelect }) => {
    const handleClick = useCallback(() => {
      onSelect(term.id);
    }, [onSelect, term.id]);

    return (
      <Marker3D
        position={{ lat: term.coords[0], lng: term.coords[1], altitude: 18 }}
        altitudeMode={'RELATIVE_TO_GROUND'}
        extruded={isOwned || isSelected || isRouteEndpoint}
        collisionBehavior={
          isSelected || isRouteEndpoint ? 'REQUIRED' : 'OPTIONAL_AND_HIDES_LOWER_PRIORITY'
        }
        label={showCityLabel ? term.city.replace(' D.C.', '') : undefined}
        title={`${term.name} (${term.city}) · ${term.altitudeM} msnm`}
        zIndex={isSelected || isRouteEndpoint ? 65 : 42}
        onClick={handleClick}
      >
        <Pin
          background={bg}
          borderColor={isSelected || isRouteEndpoint ? '#facc15' : '#ffffff'}
          glyphColor="#ffffff"
          scale={isOwned || isRouteEndpoint ? 0.92 : 0.72}
        />
      </Marker3D>
    );
  }
);
TerminalMarker3DItem.displayName = 'TerminalMarker3DItem';

interface Map3DStaticLayersProps {
  routes: ActiveRoute[];
  routePaths3D: Record<
    string,
    { outbound: Array<{ lat: number; lng: number }>; inbound?: Array<{ lat: number; lng: number }> }
  >;
  activeTripRouteKey: string;
  activeEvents: DynamicEvent[];
  selectedRouteId: string | null;
  selectedTerminalId: string | null;
  selectedRoute: ActiveRoute | null;
  routeViewMode: RouteViewMode;
  showBiomes: boolean;
  biomePolygons3D: Array<ColombianBiomeZone & { path3d: Array<{ lat: number; lng: number }> }>;
  visibleStops: Array<{
    id: string;
    coords: [number, number];
    isMeal: boolean;
    title: string;
    name: string;
  }>;
  visiblePeajes: Array<{
    id: string;
    coords: [number, number];
    title: string;
    name: string;
  }>;
  visibleTerminals: Terminal[];
  visibleIncidents: Array<{
    ev: DynamicEvent;
    coords: [number, number];
    bg: string;
    badgeLabel: string;
    title: string;
  }>;
  officeByTerminalId: Record<string, OwnedOffice>;
  is3dCloseView: boolean;
  onSelectRoute: (routeId: string) => void;
  onSelectTerminal: (terminalId: string) => void;
}

const Map3DStaticLayers = memo<Map3DStaticLayersProps>(
  ({
    routes,
    routePaths3D,
    activeTripRouteKey,
    activeEvents,
    selectedRouteId,
    selectedTerminalId,
    selectedRoute,
    routeViewMode,
    showBiomes,
    biomePolygons3D,
    visibleStops,
    visiblePeajes,
    visibleTerminals,
    visibleIncidents,
    officeByTerminalId,
    is3dCloseView,
    onSelectRoute,
    onSelectTerminal,
  }) => {
    const activeTripRouteIds = useMemo(
      () => new Set(activeTripRouteKey ? activeTripRouteKey.split('|') : []),
      [activeTripRouteKey]
    );

    const visibleCorridors = useMemo(() => {
      if (routeViewMode === 'foco' && selectedRouteId) {
        return routes.filter((r) => r.id === selectedRouteId);
      }
      return routes;
    }, [routes, routeViewMode, selectedRouteId]);

    return (
      <>
        {showBiomes &&
          biomePolygons3D.map((zone) => (
            <Polygon3D
              key={zone.id}
              path={zone.path3d}
              strokeColor={zone.color}
              strokeWidth={2}
              fillColor={`${zone.fillColor}33`}
              altitudeMode={'CLAMP_TO_GROUND'}
              geodesic={false}
              zIndex={2}
            />
          ))}

        {showBiomes &&
          COLOMBIA_PEAKS.map((pk) => (
            <Marker3D
              key={pk.name}
              position={{ lat: pk.coords[0], lng: pk.coords[1], altitude: 120 }}
              altitudeMode={'RELATIVE_TO_GROUND'}
              extruded={true}
              label={`${pk.name} (${pk.altitude})`}
              zIndex={25}
            >
              <Pin background="#7c2d12" borderColor="#ffffff" glyphColor="#ffffff" scale={0.75} />
            </Marker3D>
          ))}

        {visibleCorridors.map((route) => {
          const coords3D = routePaths3D[route.id];
          if (!coords3D) return null;
          const isSelected = route.id === selectedRouteId;
          const hasLiveBus = activeTripRouteIds.has(route.id);
          const routeIncident = activeEvents.find(
            (ev) => ev.affectedRouteId === route.id && ev.severity === 'alerta'
          );

          const strokeColor = routeIncident
            ? routeIncident.detourActive
              ? '#0284c7'
              : routeIncident.roadClosureLevel === 'cierre_total'
              ? '#ef4444'
              : '#f59e0b'
            : isSelected
            ? '#38bdf8'
            : route.markerColor?.toUpperCase() === '#F8FAFC'
            ? '#e2e8f0'
            : route.markerColor || '#3b82f6';

          const strokeWidth = isSelected
            ? 6.5
            : routeViewMode === 'todas'
            ? 3
            : hasLiveBus
            ? 2
            : 1.2;

          const showInbound =
            coords3D.inbound && (isSelected || Boolean(route.returnViaWaypoints));

          return (
            <RoutePolyline3DItem
              key={route.id}
              routeId={route.id}
              outboundPath={coords3D.outbound}
              inboundPath={showInbound ? coords3D.inbound : undefined}
              strokeColor={strokeColor}
              accentColor={route.markerAccent || '#f97316'}
              strokeWidth={strokeWidth}
              isSelected={isSelected}
              hasLiveBus={hasLiveBus}
              onSelect={onSelectRoute}
            />
          );
        })}

        {visibleStops.map((stop) => (
          <Marker3D
            key={stop.id}
            position={{ lat: stop.coords[0], lng: stop.coords[1] }}
            altitudeMode={'CLAMP_TO_GROUND'}
            collisionBehavior={'OPTIONAL_AND_HIDES_LOWER_PRIORITY'}
            label={is3dCloseView || stop.isMeal ? stop.name : undefined}
            title={stop.title}
            zIndex={35}
          >
            <Pin
              background={stop.isMeal ? '#ea580c' : '#059669'}
              borderColor="#ffffff"
              glyphColor="#ffffff"
              glyph={stop.isMeal ? 'C' : undefined}
              scale={stop.isMeal ? 0.72 : 0.52}
            />
          </Marker3D>
        ))}

        {visiblePeajes.map((peaje) => (
          <Marker3D
            key={peaje.id}
            position={{ lat: peaje.coords[0], lng: peaje.coords[1] }}
            altitudeMode={'CLAMP_TO_GROUND'}
            collisionBehavior={'OPTIONAL_AND_HIDES_LOWER_PRIORITY'}
            title={peaje.title}
            zIndex={36}
          >
            <Pin
              background="#fef3c7"
              borderColor="#b45309"
              glyphColor="#92400e"
              glyph="$"
              scale={0.68}
            />
          </Marker3D>
        ))}

        {visibleTerminals.map((term) => {
          const office = officeByTerminalId[term.id];
          const isOwned = Boolean(office);
          const isSelected = term.id === selectedTerminalId;
          const isRouteEndpoint = Boolean(
            selectedRoute &&
              (selectedRoute.originId === term.id || selectedRoute.destId === term.id)
          );
          const bg = isOwned
            ? office?.ownsTerminalConcession
              ? '#d97706'
              : '#1d4ed8'
            : term.nodeType === 'terminal_principal'
            ? '#334155'
            : '#059669';
          const showCityLabel =
            isOwned ||
            isSelected ||
            isRouteEndpoint ||
            term.dailyDemandIndex >= 82 ||
            is3dCloseView;

          return (
            <TerminalMarker3DItem
              key={term.id}
              term={term}
              bg={bg}
              isOwned={isOwned}
              isSelected={isSelected}
              isRouteEndpoint={isRouteEndpoint}
              showCityLabel={showCityLabel}
              onSelect={onSelectTerminal}
            />
          );
        })}

        {visibleIncidents.map(({ ev, coords, bg, badgeLabel, title }) => (
          <Marker3D
            key={ev.id}
            position={{ lat: coords[0], lng: coords[1], altitude: 40 }}
            altitudeMode={'RELATIVE_TO_GROUND'}
            extruded={true}
            label={badgeLabel}
            title={title}
            zIndex={82}
            onClick={() => {
              if (ev.affectedRouteId) onSelectRoute(ev.affectedRouteId);
            }}
          >
            <Pin background={bg} borderColor="#ffffff" glyphColor="#ffffff" glyph="!" scale={0.9} />
          </Marker3D>
        ))}
      </>
    );
  }
);
Map3DStaticLayers.displayName = 'Map3DStaticLayers';

export const ColombiaMap: React.FC<ColombiaMapProps> = memo(({
  terminals,
  offices,
  routes,
  trips,
  fleet,
  activeEvents,
  simMinutes,
  companyName = 'Expreso Bolivariano',
  selectedTerminalId,
  selectedRouteId,
  selectedTripId = null,
  lastArrivalBanner,
  onSelectTerminal,
  onSelectRoute,
  onSelectTrip,
  onQuickNavigate,
}) => {
  const webgl2Supported = useMemo(() => checkWebGL2Support(), []);
  const [earth3dFailed, setEarth3dFailed] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleMode>(() =>
    checkWebGL2Support() ? 'earth3d' : 'satelite'
  );
  const [routeViewMode, setRouteViewMode] = useState<RouteViewMode>('todas');
  const [showBiomes, setShowBiomes] = useState(false);
  const [showPeajes, setShowPeajes] = useState(false);
  const [showTowns, setShowTowns] = useState(false);
  const [showAllTerminals, setShowAllTerminals] = useState(false);
  const [earthLabels, setEarthLabels] = useState(true);
  const [is2dTilted, setIs2dTilted] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(DEFAULT_MAP_ZOOM);
  const [is3dCloseView, setIs3dCloseView] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [focusCounter, setFocusCounter] = useState(0);
  const [camera3dAction, setCamera3dAction] = useState<Map3DCameraControllerProps['cameraAction']>(
    null
  );
  const actionCounterRef = useRef(1);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const is3dEarthActive = mapStyle === 'earth3d' && webgl2Supported && !earth3dFailed;

  const officeByTerminalId = useMemo(() => {
    const dict: Record<string, OwnedOffice> = {};
    offices.forEach((o) => {
      dict[o.terminalId] = o;
    });
    return dict;
  }, [offices]);

  const terminalById = useMemo(() => {
    const dict: Record<string, Terminal> = {};
    terminals.forEach((t) => {
      dict[t.id] = t;
    });
    return dict;
  }, [terminals]);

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

  const routeMetaById = useMemo(() => {
    const dict: Record<
      string,
      {
        originCity: string;
        destCity: string;
        viaSummary: string;
        defaultOperator: string;
      }
    > = {};
    routes.forEach((r) => {
      dict[r.id] = {
        originCity: terminalById[r.originId]?.city.replace(' D.C.', '') || r.originId,
        destCity: terminalById[r.destId]?.city.replace(' D.C.', '') || r.destId,
        viaSummary: getRouteViaSummary(r),
        defaultOperator: r.operatorName || companyName,
      };
    });
    return dict;
  }, [routes, terminalById, companyName]);

  const routePaths3D = useMemo(() => {
    const dict: Record<
      string,
      {
        outbound: Array<{ lat: number; lng: number }>;
        inbound?: Array<{ lat: number; lng: number }>;
      }
    > = {};
    routes.forEach((r) => {
      if (r.path && r.path.length >= 2) {
        dict[r.id] = {
          outbound: simplifyPathForDisplay(r.path, 52),
          inbound:
            r.returnPath && r.returnPath.length >= 2
              ? simplifyPathForDisplay(r.returnPath, 52)
              : undefined,
        };
      }
    });
    return dict;
  }, [routes]);

  const biomePolygons3D = useMemo(
    () =>
      COLOMBIA_BIOME_ZONES.map((z) => ({
        ...z,
        path3d: z.polygon.map(([lat, lng]) => ({ lat, lng })),
      })),
    []
  );

  const selectedRoute = selectedRouteId ? routeById[selectedRouteId] || null : null;
  const selectedTerminal = selectedTerminalId ? terminalById[selectedTerminalId] || null : null;

  const renderedBusTrips = useMemo(() => {
    const filterToFocusedRoute = routeViewMode === 'foco' && Boolean(selectedRouteId);
    return trips
      .map((trip) => {
        if (filterToFocusedRoute && trip.routeId !== selectedRouteId && trip.id !== selectedTripId) {
          return null;
        }
        const route = routeById[trip.routeId];
        if (!route) return null;
        const bus = busById[trip.busId];
        const model = BUS_MODELS.find((m) => m.id === bus?.modelId);
        const meta = routeMetaById[route.id];
        const operator = bus?.operatorName || meta?.defaultOperator || companyName;
        const brand = getCompanyBrandColors(operator);

        const activePath =
          trip.direction === 'inbound' && route.returnPath && route.returnPath.length > 1
            ? route.returnPath
            : route.path;
        const activeDir =
          trip.direction === 'inbound' && route.returnPath && route.returnPath.length > 1
            ? 'outbound'
            : trip.direction;

        const { coords, facingLeft, tiltDeg } = interpolateWithBearingAlongPath(
          activePath,
          trip.progress,
          activeDir
        );

        const originCity =
          trip.direction === 'outbound'
            ? meta?.originCity || route.originId
            : meta?.destCity || route.destId;
        const destCity =
          trip.direction === 'outbound'
            ? meta?.destCity || route.destId
            : meta?.originCity || route.originId;

        const isResting = Boolean(
          trip.restingUntilSimMinutes && trip.restingUntilSimMinutes > simMinutes
        );
        const isHighlighted = route.id === selectedRouteId;
        const isSelectedTrip = trip.id === selectedTripId;

        return {
          trip,
          route,
          bus,
          model,
          operator,
          brand,
          coords,
          facingLeft,
          tiltDeg,
          originCity,
          destCity,
          viaSummary: meta?.viaSummary || route.corridorName,
          isResting,
          isHighlighted,
          isSelectedTrip,
          markerBg: bus?.markerColor || route.markerColor || brand.bg,
          markerAccent: bus?.markerAccent || route.markerAccent || brand.accent,
          markerText: bus?.markerTextColor || route.markerTextColor || brand.text || '#ffffff',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [
    trips,
    routeViewMode,
    routeById,
    busById,
    routeMetaById,
    companyName,
    simMinutes,
    selectedRouteId,
    selectedTripId,
  ]);

  const deferredBusTrips = useDeferredValue(renderedBusTrips);

  const selectedTripData = useMemo(() => {
    if (!selectedTripId) return null;
    return renderedBusTrips.find((item) => item.trip.id === selectedTripId) || null;
  }, [renderedBusTrips, selectedTripId]);

  const visibleStops = useMemo(() => {
    const renderedStopCoords: Array<[number, number]> = terminals.map((t) => t.coords);
    const list: Array<{
      id: string;
      coords: [number, number];
      isMeal: boolean;
      title: string;
      name: string;
    }> = [];

    routes.forEach((route) => {
      const isSelected = route.id === selectedRouteId;
      if (!isSelected && !showTowns) return;
      const refDeparture = route.selectedSchedules[0] || route.availableSchedules[0] || '06:00';
      route.intermediateStops.forEach((stop, idx) => {
        if (!isSelected && isNearAnyCoord(stop.coords, renderedStopCoords, 0.03)) return;
        renderedStopCoords.push(stop.coords);
        const isMeal = Boolean(stop.isMealStop);
        const estMins = Math.round(stop.progressOnRoute * route.durationMinutes);
        const passClock = computeClockAfterOffset(refDeparture, estMins);
        const mealLabel = getMealPeriodLabel(passClock.hour);
        list.push({
          id: `${route.id}-stop-${idx}-${stop.name}`,
          coords: stop.coords,
          isMeal,
          name: stop.name,
          title: isMeal
            ? `${stop.name} (${stop.department}) · Paradero comida (${mealLabel} ~${passClock.timeStr})`
            : `${stop.name} (${stop.department}) · Parada intermedia (+${formatDuration(estMins)})`,
        });
      });
    });

    if (showTowns) {
      COLOMBIA_TOWNS.forEach((town, idx) => {
        if (isNearAnyCoord(town.coords, renderedStopCoords, 0.03)) return;
        renderedStopCoords.push(town.coords);
        list.push({
          id: `nat-town-${idx}-${town.name}`,
          coords: town.coords,
          isMeal: Boolean(town.isMealStop),
          name: town.name,
          title: `${town.name} (${town.department}) · ${town.geography}`,
        });
      });
    }

    return list;
  }, [routes, terminals, selectedRouteId, showTowns]);

  const visiblePeajes = useMemo(() => {
    const renderedCoords: Array<[number, number]> = [];
    const list: Array<{
      id: string;
      coords: [number, number];
      title: string;
      name: string;
    }> = [];

    routes.forEach((route) => {
      if (route.id !== selectedRouteId && !showPeajes) return;
      route.peajes.forEach((peaje, idx) => {
        if (isNearAnyCoord(peaje.coords, renderedCoords, 0.015)) return;
        renderedCoords.push(peaje.coords);
        list.push({
          id: `${route.id}-peaje-${idx}-${peaje.name}`,
          coords: peaje.coords,
          name: peaje.name,
          title: `${peaje.name} · ${peaje.corridor} · Peaje Bus: ${formatCOP(peaje.busFeeCop)}`,
        });
      });
    });

    if (showPeajes) {
      COLOMBIA_PEAJES.forEach((peaje, idx) => {
        if (isNearAnyCoord(peaje.coords, renderedCoords, 0.02)) return;
        renderedCoords.push(peaje.coords);
        list.push({
          id: `nat-peaje-${idx}-${peaje.name}`,
          coords: peaje.coords,
          name: peaje.name,
          title: `${peaje.name} · Peaje Bus: ${formatCOP(peaje.busFeeCop)}`,
        });
      });
    }

    return list;
  }, [routes, selectedRouteId, showPeajes]);

  const visibleTerminals = useMemo(() => {
    return terminals.filter((term) => {
      const isOwned = Boolean(officeByTerminalId[term.id]);
      const isSelected = term.id === selectedTerminalId;
      const isRouteEndpoint =
        selectedRoute && (selectedRoute.originId === term.id || selectedRoute.destId === term.id);
      return (
        showAllTerminals ||
        isOwned ||
        isSelected ||
        isRouteEndpoint ||
        term.dailyDemandIndex >= 74 ||
        zoomLevel >= 8 ||
        is3dCloseView
      );
    });
  }, [
    terminals,
    officeByTerminalId,
    selectedTerminalId,
    selectedRoute,
    showAllTerminals,
    zoomLevel,
    is3dCloseView,
  ]);

  const visibleIncidents = useMemo(() => {
    return activeEvents
      .filter((ev) => ev.severity === 'alerta')
      .map((ev) => {
        let coords = ev.coords;
        if (!coords && ev.affectedRouteId) {
          const route = routeById[ev.affectedRouteId];
          if (route && route.path.length > 0) {
            coords = interpolateWithBearingAlongPath(
              route.path,
              ev.progressOnRoute ?? 0.45,
              'outbound'
            ).coords;
          }
        }
        if (!coords) return null;
        const isTotal = ev.roadClosureLevel === 'cierre_total' && !ev.detourActive;
        const bg = ev.detourActive ? '#0284c7' : isTotal ? '#dc2626' : '#d97706';
        const badgeLabel = ev.detourActive
          ? 'Desvío activo'
          : ev.incidentType === 'accidente'
          ? isTotal
            ? 'Accidente · Cierre'
            : 'Accidente vial'
          : ev.incidentType === 'derrumbe'
          ? 'Derrumbe'
          : ev.incidentType === 'cierre_puente'
          ? 'Puente cerrado'
          : 'Obra vial';
        const remainingMins = Math.max(0, Math.round(ev.expiresAtSimMinutes - simMinutes));
        return {
          ev,
          coords,
          bg,
          badgeLabel,
          title: `${ev.title} · Despeje est.: ${formatDuration(remainingMins)} · Retraso est.: +${
            ev.delayMinutesEstimate ?? 60
          } min`,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [activeEvents, routeById, simMinutes]);

  const handle3dError = useCallback(() => {
    setEarth3dFailed(true);
  }, []);

  const handleClearTrip = useCallback(() => {
    onSelectTrip?.(null);
  }, [onSelectTrip]);

  const handle2dZoomChanged = useCallback((ev: { detail: { zoom: number } }) => {
    setZoomLevel(ev.detail.zoom);
  }, []);

  const tripsRef = useRef(trips);
  tripsRef.current = trips;

  const handleBusSelectFrom3D = useCallback(
    (tripId: string) => {
      const trip = tripsRef.current.find((t) => t.id === tripId);
      if (trip) onSelectRoute(trip.routeId);
      onSelectTrip?.(tripId);
    },
    [onSelectRoute, onSelectTrip]
  );

  const trigger3dPreset = (camera: typeof DEFAULT_3D_CAMERA) => {
    actionCounterRef.current += 1;
    setCamera3dAction({ id: actionCounterRef.current, type: 'preset', camera });
  };

  const triggerFocusBus = (coords?: [number, number]) => {
    if (is3dEarthActive && coords) {
      actionCounterRef.current += 1;
      setCamera3dAction({ id: actionCounterRef.current, type: 'focus_bus', coords });
    } else {
      setFocusCounter((c) => c + 1);
    }
  };

  const handleCenterReset = () => {
    if (is3dEarthActive) {
      trigger3dPreset(DEFAULT_3D_CAMERA);
    } else {
      setResetCounter((c) => c + 1);
    }
  };

  const handle3dCameraChanged = useCallback((ev: Map3DCameraChangedEvent) => {
    const close = ev.detail.range < 320000;
    setIs3dCloseView((prev) => (prev === close ? prev : close));
  }, []);

  const activeTripRouteIds = useMemo(() => new Set(trips.map((t) => t.routeId)), [trips]);
  const activeTripRouteKey = useMemo(
    () => Array.from(activeTripRouteIds).sort().join('|'),
    [activeTripRouteIds]
  );
  const currentClock = formatSimClock(simMinutes);
  const googleMapTypeId =
    mapStyle === 'vial' ? 'roadmap' : mapStyle === 'relieve' ? 'terrain' : 'hybrid';

  return (
    <div className="relative w-full h-[580px] lg:h-[660px] bg-slate-900 border border-slate-200 rounded-xl overflow-hidden">
      {/* Top Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-1.5 text-[11px] text-slate-700 flex flex-wrap items-center gap-3 pointer-events-auto shadow-sm">
          <div className="flex items-center gap-1 pr-2 border-r border-slate-200">
            <Globe className="w-3.5 h-3.5 text-blue-700" />
            {(
              [
                { id: 'earth3d', label: '3D Earth' },
                { id: 'satelite', label: 'Satélite' },
                { id: 'relieve', label: 'Topográfico' },
                { id: 'vial', label: 'Vial limpio' },
              ] as Array<{ id: MapStyleMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setMapStyle(mode.id)}
                className={`px-2 py-0.5 rounded font-medium transition-colors ${
                  mapStyle === mode.id
                    ? mode.id === 'earth3d'
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 pr-2 border-r border-slate-200">
            <button
              type="button"
              onClick={() => setRouteViewMode('todas')}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                routeViewMode === 'todas'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Toda la red ({activeTripRouteIds.size}/{routes.length})
            </button>
            <button
              type="button"
              onClick={() => setRouteViewMode('foco')}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                routeViewMode === 'foco'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Ruta en foco
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showPeajes}
              onChange={(e) => setShowPeajes(e.target.checked)}
              className="rounded border-slate-300 text-amber-600"
            />
            <span>Peajes</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showTowns}
              onChange={(e) => setShowTowns(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            <span>Pueblos</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showBiomes}
              onChange={(e) => setShowBiomes(e.target.checked)}
              className="rounded border-slate-300 text-amber-700"
            />
            <span>Regiones</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showAllTerminals}
              onChange={(e) => setShowAllTerminals(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            <span>Todos los nodos</span>
          </label>
        </div>

        <button
          type="button"
          onClick={handleCenterReset}
          className="pointer-events-auto bg-white/95 border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow-sm"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Centrar
        </button>
      </div>

      {/* Secondary 3D Earth Camera Preset & Orbit Bar */}
      {is3dEarthActive ? (
        <div className="absolute top-[52px] left-3 z-20 flex flex-wrap items-center gap-1.5 pointer-events-auto bg-slate-950/85 backdrop-blur-sm text-white border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-[11px] shadow-md">
          <span className="text-sky-300 font-semibold inline-flex items-center gap-1 pr-1.5 border-r border-slate-700">
            <Mountain className="w-3.5 h-3.5" />
            Vistas 3D:
          </span>
          {EARTH_3D_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => trigger3dPreset(preset.camera)}
              className="px-2 py-0.5 rounded bg-slate-800/90 hover:bg-blue-700 text-slate-100 font-medium transition-colors"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              actionCounterRef.current += 1;
              setCamera3dAction({ id: actionCounterRef.current, type: 'orbit' });
            }}
            className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <Orbit className="w-3 h-3" />
            Orbitar
          </button>
          <button
            type="button"
            onClick={() => {
              actionCounterRef.current += 1;
              setCamera3dAction({ id: actionCounterRef.current, type: 'rotate', deltaHeading: -45 });
            }}
            title="Girar cámara -45°"
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              actionCounterRef.current += 1;
              setCamera3dAction({ id: actionCounterRef.current, type: 'rotate', deltaHeading: 45 });
            }}
            title="Girar cámara +45°"
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              actionCounterRef.current += 1;
              setCamera3dAction({ id: actionCounterRef.current, type: 'tilt', nextTilt: 65 });
            }}
            title="Inclinación panorámica 65°"
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1"
          >
            <Compass className="w-3 h-3" />
            65°
          </button>
          <button
            type="button"
            onClick={() => setEarthLabels((v) => !v)}
            className={`px-2 py-0.5 rounded inline-flex items-center gap-1 font-medium transition-colors ${
              earthLabels ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Layers className="w-3 h-3" />
            Rutas/Etiquetas
          </button>
        </div>
      ) : (
        mapStyle === 'satelite' && (
          <div className="absolute top-[52px] left-3 z-20 flex items-center gap-2 pointer-events-auto bg-slate-950/80 text-white rounded-lg px-2.5 py-1 text-[11px]">
            {mapStyle === 'satelite' && (
              <button
                type="button"
                onClick={() => setIs2dTilted((v) => !v)}
                className={`px-2 py-0.5 rounded font-semibold ${
                  is2dTilted ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-200'
                }`}
              >
                Perspectiva 45°: {is2dTilted ? 'Activa' : 'Plana'}
              </button>
            )}
            {(!webgl2Supported || earth3dFailed) && (
              <span className="text-amber-300">
                WebGL2 no disponible en este navegador — usando vista Satélite 45°
              </span>
            )}
          </div>
        )
      )}

      <APIProvider
        apiKey={apiKey}
        version="alpha"
        language="es"
        region="CO"
        libraries={GOOGLE_MAP_LIBRARIES}
      >
        <div className="w-full h-full">
          {is3dEarthActive ? (
            <Map3D
              id="rutas-colombia-3d"
              mode={earthLabels ? MapMode.HYBRID : MapMode.SATELLITE}
              defaultCenter={DEFAULT_3D_CAMERA.center}
              defaultRange={DEFAULT_3D_CAMERA.range}
              defaultHeading={DEFAULT_3D_CAMERA.heading}
              defaultTilt={DEFAULT_3D_CAMERA.tilt}
              defaultRoll={DEFAULT_3D_CAMERA.roll}
              gestureHandling={GestureHandling.GREEDY}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              onCameraChanged={handle3dCameraChanged}
              onError={handle3dError}
              style={MAP_CONTAINER_STYLE}
            >
              <Map3DCameraController cameraAction={camera3dAction} />

              <Map3DStaticLayers
                routes={routes}
                routePaths3D={routePaths3D}
                activeTripRouteKey={activeTripRouteKey}
                activeEvents={activeEvents}
                selectedRouteId={selectedRouteId}
                selectedTerminalId={selectedTerminalId}
                selectedRoute={selectedRoute}
                routeViewMode={routeViewMode}
                showBiomes={showBiomes}
                biomePolygons3D={biomePolygons3D}
                visibleStops={visibleStops}
                visiblePeajes={visiblePeajes}
                visibleTerminals={visibleTerminals}
                visibleIncidents={visibleIncidents}
                officeByTerminalId={officeByTerminalId}
                is3dCloseView={is3dCloseView}
                onSelectRoute={onSelectRoute}
                onSelectTerminal={onSelectTerminal}
              />

              {/* 3D Animated Buses */}
              {deferredBusTrips.map((item) => (
                <BusMarker3DItem
                  key={item.trip.id}
                  tripId={item.trip.id}
                  lat={item.coords[0]}
                  lng={item.coords[1]}
                  busClass={item.model?.busClass}
                  bg={item.markerBg}
                  accent={item.markerAccent}
                  initials={item.brand.initials}
                  plate={item.bus?.plate || 'BUS'}
                  label={
                    item.isSelectedTrip
                      ? `${item.bus?.plate || 'BUS'} · ${item.originCity} → ${item.destCity}`
                      : item.isHighlighted || is3dCloseView
                      ? `${item.brand.initials} ${item.bus?.plate || ''}`
                      : undefined
                  }
                  isSelectedTrip={item.isSelectedTrip}
                  isHighlighted={item.isHighlighted}
                  title={`${item.operator} · ${item.bus?.plate || 'BUS'} · ${item.originCity} → ${
                    item.destCity
                  } · ${item.viaSummary}`}
                  onSelect={handleBusSelectFrom3D}
                />
              ))}

              {/* 3D Popover for Selected Bus */}
              {selectedTripData && (
                <Popover
                  position={{
                    lat: selectedTripData.coords[0],
                    lng: selectedTripData.coords[1],
                    altitude: 95,
                  }}
                  altitudeMode={'RELATIVE_TO_GROUND'}
                  open={true}
                  onClose={handleClearTrip}
                  headerContent={
                    <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-950">
                      <span>{selectedTripData.operator}</span>
                      <span className="font-mono text-[11px] bg-slate-900 text-white px-1.5 py-0.5 rounded">
                        {selectedTripData.bus?.plate || 'BUS'}
                      </span>
                    </div>
                  }
                >
                  <div className="text-xs text-slate-900 space-y-1.5 min-w-[230px] max-w-[290px]">
                    <div className="bg-blue-50 border border-blue-200 rounded-md px-2 py-1.5 space-y-0.5">
                      <p className="font-bold text-blue-950 text-[12px] flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <span>
                          {selectedTripData.originCity} → {selectedTripData.destCity}
                        </span>
                      </p>
                      <p className="text-[11px] font-semibold text-blue-800 flex items-start gap-1 leading-snug">
                        <RouteIcon className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                        <span>{selectedTripData.viaSummary}</span>
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {selectedTripData.model?.name || 'Bus'} · {selectedTripData.trip.passengers}/
                      {selectedTripData.trip.seatsTotal} pax ·{' '}
                      {Math.round(selectedTripData.trip.progress * 100)}%
                    </p>
                    <button
                      type="button"
                      onClick={() => triggerFocusBus(selectedTripData.coords)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      Acercar cámara 3D a este bus
                    </button>
                  </div>
                </Popover>
              )}
            </Map3D>
          ) : (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={DEFAULT_MAP_CENTER}
              defaultZoom={DEFAULT_MAP_ZOOM}
              minZoom={5}
              maxZoom={18}
              tilt={mapStyle === 'satelite' && is2dTilted ? 45 : 0}
              mapTypeId={googleMapTypeId}
              gestureHandling="greedy"
              disableDefaultUI={true}
              zoomControl={true}
              onZoomChanged={handle2dZoomChanged}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
            >
              <MapCameraController
                resetCounter={resetCounter}
                focusCoords={selectedTripData?.coords ?? null}
                focusCounter={focusCounter}
              />

              <MapVectorOverlays
                routes={routes}
                activeTripRouteKey={activeTripRouteKey}
                activeEvents={activeEvents}
                selectedRouteId={selectedRouteId}
                routeViewMode={routeViewMode}
                showBiomes={showBiomes}
                onSelectRoute={onSelectRoute}
              />

              {showBiomes &&
                COLOMBIA_BIOME_ZONES.map((zone) => (
                  <AdvancedMarker
                    key={zone.id}
                    position={{ lat: zone.labelCoords[0], lng: zone.labelCoords[1] }}
                    zIndex={5}
                  >
                    <div
                      style={{
                        pointerEvents: 'none',
                        textAlign: 'center',
                        transform: 'translateY(50%)',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          color: zone.color,
                          background: 'rgba(255,255,255,0.86)',
                          padding: '1px 5px',
                          borderRadius: 4,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {zone.label}
                      </span>
                    </div>
                  </AdvancedMarker>
                ))}

              {showBiomes &&
                COLOMBIA_PEAKS.map((pk) => (
                  <AdvancedMarker
                    key={pk.name}
                    position={{ lat: pk.coords[0], lng: pk.coords[1] }}
                    zIndex={6}
                  >
                    <div
                      style={{
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                        transform: 'translateY(50%)',
                      }}
                    >
                      <span style={{ fontSize: 11, lineHeight: 1, color: '#7c2d12' }}>▲</span>
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 700,
                          color: '#7c2d12',
                          background: 'rgba(255,255,255,0.9)',
                          padding: '0 3px',
                          borderRadius: 3,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pk.name} ({pk.altitude})
                      </span>
                    </div>
                  </AdvancedMarker>
                ))}

              {visibleStops.map((stop) => (
                <AdvancedMarker
                  key={stop.id}
                  position={{ lat: stop.coords[0], lng: stop.coords[1] }}
                  title={stop.title}
                  zIndex={35}
                >
                  {stop.isMeal ? (
                    <div
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 9999,
                        background: '#ea580c',
                        border: '2px solid #ffffff',
                        color: '#ffffff',
                        fontSize: 8,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
                        transform: 'translateY(50%)',
                      }}
                    >
                      C
                    </div>
                  ) : (
                    <div
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 9999,
                        background: '#059669',
                        border: '1.8px solid #ffffff',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.35)',
                        transform: 'translateY(50%)',
                      }}
                    />
                  )}
                </AdvancedMarker>
              ))}

              {visiblePeajes.map((peaje) => (
                <AdvancedMarker
                  key={peaje.id}
                  position={{ lat: peaje.coords[0], lng: peaje.coords[1] }}
                  title={peaje.title}
                  zIndex={36}
                >
                  <div
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 3,
                      background: '#fef3c7',
                      border: '1.8px solid #b45309',
                      color: '#92400e',
                      fontSize: 8.5,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.32)',
                      transform: 'translateY(50%)',
                    }}
                  >
                    $
                  </div>
                </AdvancedMarker>
              ))}

              {visibleTerminals.map((term) => {
                const office = officeByTerminalId[term.id];
                const isOwned = Boolean(office);
                const isSelected = term.id === selectedTerminalId;
                const isRouteEndpoint = Boolean(
                  selectedRoute &&
                    (selectedRoute.originId === term.id || selectedRoute.destId === term.id)
                );
                const bg = isOwned
                  ? office?.ownsTerminalConcession
                    ? '#d97706'
                    : '#1d4ed8'
                  : term.nodeType === 'terminal_principal'
                  ? '#334155'
                  : '#059669';
                const size =
                  isOwned || isRouteEndpoint
                    ? 12
                    : term.nodeType === 'terminal_principal'
                    ? 10
                    : 8;
                const border =
                  isSelected || isRouteEndpoint ? '2.5px solid #f59e0b' : '2px solid #ffffff';
                const showCityLabel =
                  isOwned ||
                  isSelected ||
                  isRouteEndpoint ||
                  term.dailyDemandIndex >= 82 ||
                  zoomLevel >= 8;

                return (
                  <AdvancedMarker
                    key={term.id}
                    position={{ lat: term.coords[0], lng: term.coords[1] }}
                    onClick={() => onSelectTerminal(term.id)}
                    title={`${term.name} (${term.city}) · ${term.geographyZone || term.region} · ${
                      term.altitudeM
                    } msnm`}
                    zIndex={isSelected || isRouteEndpoint ? 60 : 40}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        cursor: 'pointer',
                        transform: 'translateY(50%)',
                      }}
                    >
                      <div
                        style={{
                          width: size,
                          height: size,
                          borderRadius: term.nodeType === 'terminal_principal' ? 9999 : 3,
                          background: bg,
                          border,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
                          flexShrink: 0,
                        }}
                      />
                      {showCityLabel && (
                        <span
                          style={{
                            background: 'rgba(255,255,255,0.94)',
                            color: '#0f172a',
                            padding: '1px 5px',
                            borderRadius: 4,
                            fontSize: 10,
                            fontWeight: isOwned || isRouteEndpoint ? 700 : 600,
                            whiteSpace: 'nowrap',
                            border: isSelected ? '1.5px solid #d97706' : '1px solid #cbd5e1',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                          }}
                        >
                          {term.city.replace(' D.C.', '')}
                        </span>
                      )}
                    </div>
                  </AdvancedMarker>
                );
              })}

              {visibleIncidents.map(({ ev, coords, bg, badgeLabel, title }) => (
                <AdvancedMarker
                  key={ev.id}
                  position={{ lat: coords[0], lng: coords[1] }}
                  onClick={() => {
                    if (ev.affectedRouteId) onSelectRoute(ev.affectedRouteId);
                  }}
                  title={title}
                  zIndex={80}
                >
                  <IncidentMarkerBadge
                    incidentType={ev.incidentType}
                    detourActive={ev.detourActive}
                    bg={bg}
                    label={badgeLabel}
                  />
                </AdvancedMarker>
              ))}

              {renderedBusTrips.map((item) => (
                <AdvancedMarker
                  key={item.trip.id}
                  position={{ lat: item.coords[0], lng: item.coords[1] }}
                  onClick={() => {
                    onSelectRoute(item.route.id);
                    onSelectTrip?.(item.trip.id);
                  }}
                  title={`${item.operator} · ${item.bus?.plate || 'BUS'} · ${item.originCity} → ${
                    item.destCity
                  } · ${item.viaSummary}`}
                  zIndex={item.isSelectedTrip ? 140 : item.isHighlighted ? 110 : 90}
                >
                  <BusVehicleMarker
                    busClass={item.model?.busClass}
                    bg={item.markerBg}
                    accent={item.markerAccent}
                    textColor={item.markerText}
                    initials={item.brand.initials}
                    plate={item.bus?.plate || 'BUS'}
                    passengers={item.trip.passengers}
                    seatsTotal={item.trip.seatsTotal}
                    delayMinutes={item.trip.delayMinutes}
                    usingDetour={item.trip.usingDetour}
                    isResting={item.isResting}
                    facingLeft={item.facingLeft}
                    tiltDeg={item.tiltDeg}
                    compact={zoomLevel < 8}
                    isHighlighted={item.isHighlighted}
                    isSelectedTrip={item.isSelectedTrip}
                  />
                </AdvancedMarker>
              ))}

              {selectedTripData && (
                <InfoWindow
                  position={{
                    lat: selectedTripData.coords[0],
                    lng: selectedTripData.coords[1],
                  }}
                  pixelOffset={[0, -26]}
                  maxWidth={320}
                  onCloseClick={() => onSelectTrip?.(null)}
                >
                  <div className="text-xs text-slate-900 space-y-1.5 min-w-[235px] max-w-[295px] p-0.5">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
                      <span className="font-bold text-slate-950 truncate">
                        {selectedTripData.operator}
                      </span>
                      <span className="font-mono text-[11px] font-bold bg-slate-900 text-white px-1.5 py-0.5 rounded">
                        {selectedTripData.bus?.plate || 'BUS'}
                      </span>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-md px-2 py-1.5 space-y-0.5">
                      <p className="font-bold text-blue-950 text-[12px] flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        <span>
                          {selectedTripData.originCity} → {selectedTripData.destCity}
                        </span>
                        <span className="text-[10px] font-semibold text-blue-700 ml-auto">
                          {selectedTripData.trip.direction === 'outbound' ? 'Ida' : 'Regreso'}
                        </span>
                      </p>
                      <p className="text-[11px] font-semibold text-blue-800 flex items-start gap-1 leading-snug">
                        <RouteIcon className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                        <span>{selectedTripData.viaSummary}</span>
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-600 space-y-0.5 tabular-nums">
                      <p>
                        <span className="font-semibold text-slate-800">Vehículo:</span>{' '}
                        {selectedTripData.model?.name || 'Bus Intermunicipal'}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-800">Pasajeros:</span>{' '}
                        {selectedTripData.trip.passengers}/{selectedTripData.trip.seatsTotal} ·{' '}
                        <span className="font-semibold text-slate-800">Avance:</span>{' '}
                        {Math.round(selectedTripData.trip.progress * 100)}%
                      </p>
                      {selectedTripData.trip.planillaCode && (
                        <p className="text-sky-800 font-semibold">
                          Planilla {selectedTripData.trip.planillaCode}
                          {selectedTripData.trip.coDriverId ? ' · 2 conductores' : ''}
                        </p>
                      )}
                      {selectedTripData.isResting && (
                        <p className="text-teal-700 font-bold">
                          En descanso en {selectedTripData.trip.restStopName || 'paradero'}
                        </p>
                      )}
                      {(() => {
                        const arr = formatSimClock(
                          selectedTripData.trip.departureSimMinutes +
                            selectedTripData.trip.estimatedTotalMinutes
                        );
                        return (
                          <p>
                            <span className="font-semibold text-slate-800">Llegada est.:</span>{' '}
                            {arr.timeStr} (Día {arr.day})
                          </p>
                        );
                      })()}
                      {selectedTripData.trip.delayMinutes &&
                      selectedTripData.trip.delayMinutes > 3 ? (
                        <p className="text-red-700 font-bold">
                          Retraso acumulado: +{Math.round(selectedTripData.trip.delayMinutes)} min
                        </p>
                      ) : null}
                    </div>

                    <div className="pt-0.5 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => triggerFocusBus(selectedTripData.coords)}
                        className="text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        Centrar cámara en este bus
                      </button>
                    </div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          )}
        </div>
      </APIProvider>

      {/* Live Arrival Earnings Ticker */}
      {lastArrivalBanner && (
        <div className="absolute top-[52px] right-3 z-20 bg-emerald-900/95 text-white border border-emerald-400/50 rounded-lg px-3 py-2 text-[11px] font-semibold shadow-md pointer-events-none max-w-xs tabular-nums">
          {lastArrivalBanner}
        </div>
      )}

      {/* Bottom Info Strip */}
      {(selectedTripData || selectedTerminal || selectedRoute) && (
        <div className="absolute bottom-3 left-3 right-3 z-20 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          {selectedTripData ? (
            <>
              <div className="space-y-0.5 min-w-0">
                <p className="font-semibold text-slate-900 text-sm flex flex-wrap items-center gap-1.5">
                  <span>
                    {selectedTripData.originCity} → {selectedTripData.destCity}
                  </span>
                  <span className="text-xs font-semibold text-blue-700">
                    · {selectedTripData.operator} ({selectedTripData.bus?.plate || 'BUS'})
                  </span>
                  <span className="text-[11px] font-bold bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                    {selectedTripData.viaSummary}
                  </span>
                </p>
                <p className="text-slate-500 tabular-nums">
                  Avance {Math.round(selectedTripData.trip.progress * 100)}% ·{' '}
                  {selectedTripData.trip.passengers}/{selectedTripData.trip.seatsTotal} pax ·{' '}
                  {selectedTripData.route.distanceKm} km ·{' '}
                  {formatDuration(selectedTripData.route.durationMinutes)} ·{' '}
                  {selectedTripData.route.peajes.length} peajes
                </p>
              </div>
              <div className="flex items-center gap-3 tabular-nums">
                <button
                  type="button"
                  onClick={() => triggerFocusBus(selectedTripData.coords)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                >
                  {is3dEarthActive ? 'Volar en 3D al bus' : 'Seguir bus'}
                </button>
                <span className="text-emerald-700 font-semibold">
                  {formatCOP(selectedTripData.route.ticketPriceCop)}
                </span>
              </div>
            </>
          ) : selectedRoute ? (
            <>
              <div>
                <p className="font-semibold text-slate-900 text-sm flex flex-wrap items-center gap-1.5">
                  <span>
                    {(terminalById[selectedRoute.originId]?.city || selectedRoute.originId).replace(
                      ' D.C.',
                      ''
                    )}{' '}
                    →{' '}
                    {(terminalById[selectedRoute.destId]?.city || selectedRoute.destId).replace(
                      ' D.C.',
                      ''
                    )}
                  </span>
                  {selectedRoute.operatorName && (
                    <span className="text-xs font-semibold text-blue-700">
                      · {selectedRoute.operatorName}
                    </span>
                  )}
                  <span className="text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded">
                    {getRouteViaSummary(selectedRoute)}
                  </span>
                  <span className="text-xs font-medium text-amber-700">
                    ({selectedRoute.terrainType})
                  </span>
                </p>
                <p className="text-slate-500 mt-0.5 tabular-nums">
                  {selectedRoute.distanceKm} km · {formatDuration(selectedRoute.durationMinutes)} ·{' '}
                  {selectedRoute.peajes.length} peajes ({formatCOP(selectedRoute.totalTollCop)})
                  {selectedRoute.distanceKm > 300 ? ' · Requiere 2 conductores' : ''}
                </p>
              </div>
              <div className="flex items-center gap-4 tabular-nums">
                <span className="text-slate-700 font-medium">
                  Hora: {currentClock.timeStr} · Tiquete {formatCOP(selectedRoute.ticketPriceCop)}
                </span>
                <span className="text-emerald-700 font-semibold">
                  {formatCOP(selectedRoute.totalRevenueCop)}
                </span>
              </div>
            </>
          ) : selectedTerminal ? (
            <>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 text-sm">
                  {selectedTerminal.name} · {selectedTerminal.city}
                </p>
                <p className="text-slate-500 tabular-nums">
                  {selectedTerminal.department} ·{' '}
                  {selectedTerminal.geographyZone || selectedTerminal.region} ·{' '}
                  {selectedTerminal.altitudeM} msnm · Tasa {formatCOP(selectedTerminal.tasaUsoCop)}
                </p>
                {selectedTerminal.modules && (
                  <p className="text-[11px] text-slate-700 flex flex-wrap items-center gap-2.5">
                    {selectedTerminal.modules.map((mod) => (
                      <span
                        key={mod.moduleNumber}
                        className="inline-flex items-center gap-1 font-medium"
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: mod.colorHex }}
                        />
                        M{mod.moduleNumber} ({mod.platforms.replace('Plataformas ', 'Plat. ')})
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 tabular-nums">
                {officeByTerminalId[selectedTerminal.id] ? (
                  <span className="text-blue-700 font-semibold">
                    Taquilla Nv.{officeByTerminalId[selectedTerminal.id].level}
                    {officeByTerminalId[selectedTerminal.id].ownsTerminalConcession
                      ? ' · Concesión propia'
                      : ''}
                  </span>
                ) : (
                  <span className="text-slate-700 font-medium">
                    Taquilla: {formatCOP(selectedTerminal.officePurchasePriceCop)}
                  </span>
                )}
                {onQuickNavigate && (
                  <button
                    type="button"
                    onClick={() => onQuickNavigate('terminales')}
                    className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                  >
                    Gestionar
                  </button>
                )}
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
});
ColombiaMap.displayName = 'ColombiaMap';
