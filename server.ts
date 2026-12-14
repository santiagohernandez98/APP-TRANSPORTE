import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from '@google/genai';
import {
  detectPeajesAlongPath,
  detectTownsAlongPath,
} from './src/data/colombiaPeajesAndTowns';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function samplePath(coords: [number, number][], maxPoints = 150): [number, number][] {
  if (coords.length <= maxPoints) return coords;
  const result: [number, number][] = [coords[0]];
  const step = (coords.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    result.push(coords[Math.round(i * step)]);
  }
  result.push(coords[coords.length - 1]);
  return result;
}

async function fetchOsrmRoute(
  originCoords: [number, number],
  destCoords: [number, number],
  waypoints: [number, number][] = []
): Promise<{
  distanceKm: number;
  durationMinutes: number;
  path: [number, number][];
  roadNames: string[];
  source: string;
}> {
  const allPoints = [originCoords, ...waypoints, destCoords];
  const coordString = allPoints.map(([lat, lon]) => `${lon},${lat}`).join(';');
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson&steps=true`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9500);
  try {
    const res = await fetch(osrmUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'RutasDeColombiaSimulator/2.0' },
    });
    if (!res.ok) {
      throw new Error(`OSRM HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates: [number, number][] };
        legs?: Array<{
          summary?: string;
          steps?: Array<{ name?: string; ref?: string }>;
        }>;
      }>;
    };
    const route = data.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      throw new Error('OSRM sin geometría');
    }

    const latLonPath = route.geometry.coordinates.map(
      ([lon, lat]) => [Number(lat.toFixed(5)), Number(lon.toFixed(5))] as [number, number]
    );
    const roadNamesSet = new Set<string>();
    route.legs?.forEach((leg) => {
      if (leg.summary) roadNamesSet.add(leg.summary);
      leg.steps?.forEach((st) => {
        if (st.ref && st.ref.trim()) roadNamesSet.add(st.ref.trim());
        else if (st.name && st.name.length > 4 && /ruta|autopista|troncal|vía|carretera/i.test(st.name)) {
          roadNamesSet.add(st.name.trim());
        }
      });
    });

    const busMinutes = Math.round((route.duration / 60) * 1.2);
    return {
      distanceKm: Math.round(route.distance / 1000),
      durationMinutes: busMinutes,
      path: samplePath(latLonPath, 160),
      roadNames: Array.from(roadNamesSet).slice(0, 4),
      source: 'OSRM OpenStreetMap Colombia Highway Graph',
    };
  } catch {
    const [lat1, lon1] = originCoords;
    const [lat2, lon2] = destCoords;
    const straight = haversineKm(lat1, lon1, lat2, lon2);
    const roadEstimate = Math.round(straight * 1.42);
    const busMinutes = Math.round((roadEstimate / 54) * 60);
    const midLat = (lat1 + lat2) / 2 + (lon2 - lon1) * 0.04;
    const midLon = (lon1 + lon2) / 2 - (lat2 - lat1) * 0.04;
    return {
      distanceKm: roadEstimate,
      durationMinutes: busMinutes,
      path: [
        originCoords,
        ...waypoints,
        [Number(midLat.toFixed(4)), Number(midLon.toFixed(4))],
        destCoords,
      ],
      roadNames: [],
      source: 'Estimación topográfica andina (sin respuesta OSRM)',
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function scrapeHtmlPage(url: string): Promise<{
  url: string;
  title: string;
  description: string;
  excerpts: string[];
  detectedPricesCop: string[];
  detectedOperators: string[];
  status: 'ok' | 'error';
  error?: string;
}> {
  if (!isSafeExternalUrl(url)) {
    return {
      url,
      title: '',
      description: '',
      excerpts: [],
      detectedPricesCop: [],
      detectedOperators: [],
      status: 'error',
      error: 'URL no permitida o inválida.',
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; RutasDeColombiaBot/2.0; +https://es.wikipedia.org)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const html = await res.text();
    const $ = cheerio.load(html);
    $('script, style, noscript, svg').remove();

    const title = $('title').first().text().trim() || $('h1').first().text().trim() || url;
    const description =
      $('meta[name="description"]').attr('content')?.trim() ||
      $('p').first().text().trim().slice(0, 240);

    const snippets: string[] = [];
    $('p, li, td').each((_, el) => {
      const txt = $(el).text().replace(/\s+/g, ' ').trim();
      if (
        txt.length >= 35 &&
        txt.length <= 280 &&
        /bus|terminal|pasaje|ruta|peaje|kilómetro|km|bogot|medell|cali|barranquilla|viaje|transporte|carretera|cop|\$/i.test(
          txt
        )
      ) {
        if (snippets.length < 8 && !snippets.includes(txt)) {
          snippets.push(txt);
        }
      }
    });

    const fullText = $('body').text().replace(/\s+/g, ' ');
    const priceMatches = fullText.match(/\$\s?\d{2,3}[.,]\d{3}|\d{2,3}[.,]\d{3}\s?COP/gi) || [];
    const knownOps = [
      'Expreso Bolivariano',
      'Copetran',
      'Expreso Brasilia',
      'Rápido Ochoa',
      'Flota Magdalena',
      'Coomotor',
      'Velotax',
      'Berlinas del Fonce',
      'Expreso Palmira',
      'Libertadores',
    ];
    const detectedOperators = knownOps.filter((op) =>
      fullText.toLowerCase().includes(op.toLowerCase())
    );

    return {
      url,
      title: title.slice(0, 120),
      description: description.slice(0, 260),
      excerpts: snippets,
      detectedPricesCop: Array.from(new Set(priceMatches)).slice(0, 6),
      detectedOperators,
      status: 'ok',
    };
  } catch (err) {
    return {
      url,
      title: '',
      description: '',
      excerpts: [],
      detectedPricesCop: [],
      detectedOperators: [],
      status: 'error',
      error: err instanceof Error ? err.message : 'Error al hacer scraping',
    };
  } finally {
    clearTimeout(timeout);
  }
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim();
  const codeBlockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = codeBlockMatch ? codeBlockMatch[1].trim() : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function inferOperatorsByCities(originCity: string, destCity: string): string[] {
  const pair = `${originCity} ${destCity}`.toLowerCase();
  const ops = new Set<string>();
  if (/cartagena|barranquilla|santa marta|monter|valledupar|riohacha|sincelejo|maicao|magangu|lorica/.test(pair)) {
    ops.add('Expreso Brasilia');
    ops.add('Rápido Ochoa');
    ops.add('Copetran');
  }
  if (/cali|pasto|ipiales|popay|buenaventura|tulu|buga|cartago|tumaco/.test(pair)) {
    ops.add('Expreso Bolivariano');
    ops.add('Expreso Palmira');
    ops.add('Velotax');
  }
  if (/bucaramanga|cúcuta|cucuta|tunja|duitama|sogamoso|san gil|socorro|pamplona|oca|barrancabermeja|chiquinquir/.test(pair)) {
    ops.add('Copetran');
    ops.add('Berlinas del Fonce');
    ops.add('Libertadores');
  }
  if (/neiva|florencia|ibagu|pitalito|garz|mocoa|melgar|espinal|girardot/.test(pair)) {
    ops.add('Coomotor');
    ops.add('Flota Magdalena');
    ops.add('Velotax');
  }
  if (/villavicencio|yopal|arauca|granada|guaviare|puerto l/.test(pair)) {
    ops.add('Flota Magdalena');
    ops.add('Libertadores');
    ops.add('Expreso Bolivariano');
  }
  if (/medell|pereira|manizales|armenia|bogot|apartad|turbo|rionegro|quibd/.test(pair)) {
    ops.add('Expreso Bolivariano');
    ops.add('Flota Magdalena');
    ops.add('Rápido Ochoa');
  }
  if (ops.size === 0) {
    ops.add('Expreso Bolivariano');
    ops.add('Flota Magdalena');
  }
  return Array.from(ops).slice(0, 5);
}

function inferTerrainType(originCity: string, destCity: string): string {
  const pair = `${originCity} ${destCity}`.toLowerCase();
  if (/florencia|mocoa|guaviare|puerto as/.test(pair)) {
    return 'Selva Amazónica';
  }
  if (/barranquilla|cartagena|santa marta|monter|sincelejo|valledupar|riohacha|maicao|magangu|apartad/.test(pair)) {
    return 'Troncal Caribe';
  }
  if (/villavicencio|yopal|arauca|granada/.test(pair)) {
    return 'Piedemonte Llanero';
  }
  if (/cali|tulu|buga|palmira|cartago/.test(pair) && !/bogot|ibagu|pasto|medell/.test(pair)) {
    return 'Valle Interandino';
  }
  if (/tunja|duitama|sogamoso|bogot/.test(pair) && /tunja|duitama|sogamoso/.test(pair)) {
    return 'Autopista Doble Calzada';
  }
  return 'Montaña Andina';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'rutas-de-colombia-api' });
  });

  // Lightweight Real Highway Geometry endpoint for map upgrades
  app.post('/api/osrm/path', async (req, res) => {
    try {
      const { originCoords, destCoords, waypoints } = req.body as {
        originCoords: [number, number];
        destCoords: [number, number];
        waypoints?: [number, number][];
      };
      if (!Array.isArray(originCoords) || !Array.isArray(destCoords)) {
        return res.status(400).json({ error: 'Coordenadas inválidas' });
      }
      const safeWaypoints = Array.isArray(waypoints) ? waypoints : [];
      const osrm = await fetchOsrmRoute(originCoords, destCoords, safeWaypoints);
      return res.json(osrm);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Error OSRM',
      });
    }
  });

  // Real Route Web Scraping & Data Mining Endpoint (Resilient to AI Quota Limits)
  app.post('/api/scrape/route', async (req, res) => {
    try {
      const {
        originName,
        originCity,
        originCoords,
        destName,
        destCity,
        destCoords,
        waypoints,
        customUrl,
      } = req.body as {
        originName: string;
        originCity: string;
        originCoords: [number, number];
        destName: string;
        destCity: string;
        destCoords: [number, number];
        waypoints?: [number, number][];
        customUrl?: string;
      };

      if (
        !originCity ||
        !destCity ||
        !Array.isArray(originCoords) ||
        !Array.isArray(destCoords)
      ) {
        return res.status(400).json({ error: 'Faltan parámetros válidos de origen o destino.' });
      }

      const targetWikiUrl =
        customUrl && customUrl.trim().length > 0
          ? customUrl.trim()
          : `https://es.wikipedia.org/wiki/${encodeURIComponent(destCity.replace(/\s+/g, '_'))}`;

      const safeWaypoints = Array.isArray(waypoints) ? waypoints : [];
      const [osrmData, scrapedHtml] = await Promise.all([
        fetchOsrmRoute(originCoords, destCoords, safeWaypoints),
        scrapeHtmlPage(targetWikiUrl),
      ]);

      // Match real INVÍAS/ANI peajes and real Colombian intermediate municipalities along the OSRM highway
      const detectedPeajes = detectPeajesAlongPath(osrmData.path);
      const detectedTowns = detectTownsAlongPath(osrmData.path, originCity, destCity);

      const fallbackTollsCount = Math.max(1, Math.round(osrmData.distanceKm / 78));
      const finalPeajes =
        detectedPeajes.length > 0
          ? detectedPeajes
          : Array.from({ length: fallbackTollsCount }).map((_, idx) => {
              const prog = (idx + 1) / (fallbackTollsCount + 1);
              const ptIdx = Math.min(
                osrmData.path.length - 1,
                Math.floor(prog * (osrmData.path.length - 1))
              );
              return {
                id: `peaje-est-${idx}`,
                name: `Peaje Tramo ${idx + 1}`,
                corridor: `${originCity} - ${destCity}`,
                coords: osrmData.path[ptIdx],
                busFeeCop: 23800,
                progressOnRoute: Number(prog.toFixed(2)),
              };
            });

      const totalPeajeCop = finalPeajes.reduce((acc, p) => acc + p.busFeeCop, 0);
      const baseAvgTicket = Math.round((Math.max(22000, osrmData.distanceKm * 238)) / 1000) * 1000;
      const defaultOperators =
        scrapedHtml.detectedOperators.length > 0
          ? scrapedHtml.detectedOperators
          : inferOperatorsByCities(originCity, destCity);
      const defaultSchedules = ['05:00', '07:00', '09:30', '12:30', '15:30', '18:30', '21:30', '23:00'];

      let aiParsed: Record<string, unknown> | null = null;
      let webSources: Array<{ url: string; title: string }> = [];
      let aiNote: string | undefined;

      const ai = getGeminiClient();
      if (ai) {
        try {
          const prompt = `Eres un analista de transporte intermunicipal en Colombia.
Ruta real: "${originCity}" (${originName}) ↔ "${destCity}" (${destName}).
Distancia carretera OSRM: ${osrmData.distanceKm} km (${Math.round(osrmData.durationMinutes / 60)}h ${
            osrmData.durationMinutes % 60
          }m).
Vías detectadas: ${osrmData.roadNames.join(', ') || 'Red Vial Nacional'}.
Peajes detectados en ruta: ${finalPeajes.map((p) => p.name).join(', ')}.
Municipios intermedios: ${detectedTowns.map((t) => t.name).join(', ')}.

Devuelve ÚNICAMENTE JSON válido:
{
  "corridorName": "Nombre real del corredor vial en Colombia",
  "terrainType": "Autopista Doble Calzada | Montaña Andina | Troncal Caribe | Piedemonte Llanero | Valle Interandino",
  "avgTicketCop": ${baseAvgTicket},
  "minTicketCop": ${Math.round((baseAvgTicket * 0.8) / 1000) * 1000},
  "maxTicketCop": ${Math.round((baseAvgTicket * 1.35) / 1000) * 1000},
  "operators": ${JSON.stringify(defaultOperators)},
  "availableSchedules": ["05:30", "07:30", "10:00", "13:30", "16:30", "20:00", "22:30"],
  "dailyDemandEstimate": 175,
  "recommendedBusClass": "Doble Piso G8 | Intermunicipal Ejecutivo | Busetón Andino | Microbús Aerovan",
  "miningSummary": "Resumen breve en español sobre peajes, vía y demanda."
}`;

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
            },
          });

          aiParsed = extractJsonObject(response.text || '');
          const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          webSources = chunks
            .map((c) => c.web)
            .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
            .map((w) => ({
              url: w.uri,
              title: w.title || w.uri,
            }));
        } catch (aiErr) {
          const msg = aiErr instanceof Error ? aiErr.message : String(aiErr);
          if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
            aiNote =
              'Cuota de búsqueda IA temporalmente agotada; datos reales extraídos vía OSRM + Catálogo de Peajes ANI + Wikipedia ES.';
          } else {
            aiNote =
              'Enriquecimiento IA no disponible en este momento; datos calculados vía OSRM + Catálogo Vial + Scraping HTML.';
          }
        }
      }

      if (scrapedHtml.status === 'ok' && !webSources.some((w) => w.url === scrapedHtml.url)) {
        webSources.unshift({
          url: scrapedHtml.url,
          title: scrapedHtml.title || scrapedHtml.url,
        });
      }

      const rawSchedules =
        aiParsed && Array.isArray(aiParsed.availableSchedules)
          ? aiParsed.availableSchedules.map(String).filter((s) => /^\d{2}:\d{2}$/.test(s))
          : [];
      const availableSchedules =
        rawSchedules.length >= 3 ? rawSchedules.slice(0, 8) : defaultSchedules;

      const corridorLabel =
        (aiParsed?.corridorName && String(aiParsed.corridorName)) ||
        (osrmData.roadNames.length > 0
          ? `${originCity} – ${destCity} (${osrmData.roadNames[0]})`
          : `Corredor ${originCity} – ${destCity}`);

      const terrainLabel =
        (aiParsed?.terrainType && String(aiParsed.terrainType)) ||
        inferTerrainType(originCity, destCity);

      return res.json({
        geospatial: osrmData,
        scrapedPage: scrapedHtml,
        minedIntelligence: {
          corridorName: corridorLabel,
          terrainType: terrainLabel,
          avgTicketCop: Number(aiParsed?.avgTicketCop) || baseAvgTicket,
          minTicketCop:
            Number(aiParsed?.minTicketCop) || Math.round((baseAvgTicket * 0.8) / 1000) * 1000,
          maxTicketCop:
            Number(aiParsed?.maxTicketCop) || Math.round((baseAvgTicket * 1.38) / 1000) * 1000,
          peajes: finalPeajes,
          estimatedTollsCount: finalPeajes.length,
          estimatedTotalTollCop: totalPeajeCop,
          operators:
            aiParsed && Array.isArray(aiParsed.operators)
              ? aiParsed.operators.map(String).slice(0, 6)
              : defaultOperators,
          intermediateStops: detectedTowns,
          availableSchedules,
          dailyDemandEstimate:
            Number(aiParsed?.dailyDemandEstimate) ||
            Math.max(95, Math.min(240, Math.round(210 - osrmData.distanceKm * 0.08))),
          recommendedBusClass:
            (aiParsed?.recommendedBusClass && String(aiParsed.recommendedBusClass)) ||
            (osrmData.distanceKm > 380
              ? 'Doble Piso G8'
              : osrmData.distanceKm > 160
              ? 'Intermunicipal Ejecutivo'
              : 'Microbús Aerovan'),
          miningSummary:
            (aiParsed?.miningSummary && String(aiParsed.miningSummary)) ||
            `Ruta real de ${osrmData.distanceKm} km con ${finalPeajes.length} peajes identificados (${detectedTowns
              .slice(0, 4)
              .map((t) => t.name)
              .join(', ') || 'tramo directo'}).`,
          aiNote,
        },
        webSources,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error interno en scraping de ruta';
      return res.status(500).json({ error: message });
    }
  });

  // Real Terminal Web Scraping Endpoint (Resilient to AI Quota Limits)
  app.post('/api/scrape/terminal', async (req, res) => {
    try {
      const { terminalName, city, department, customUrl } = req.body as {
        terminalName: string;
        city: string;
        department: string;
        customUrl?: string;
      };

      if (!terminalName || !city) {
        return res.status(400).json({ error: 'Faltan datos de la terminal.' });
      }

      const targetUrl =
        customUrl && customUrl.trim().length > 0
          ? customUrl.trim()
          : `https://es.wikipedia.org/wiki/${encodeURIComponent(city.replace(/\s+/g, '_'))}`;

      const scrapedHtml = await scrapeHtmlPage(targetUrl);
      const ai = getGeminiClient();

      let parsed: Record<string, unknown> | null = null;
      let webSources: Array<{ url: string; title: string }> = [];

      if (ai) {
        try {
          const prompt = `Investiga datos REALES sobre la "${terminalName}" en ${city}, ${department}, Colombia.
Devuelve ÚNICAMENTE JSON válido:
{
  "platformsCount": 40,
  "dailyPassengersEstimate": 25000,
  "tasaUsoPromedioCop": 4500,
  "mainCompanies": ["Expreso Bolivariano", "Copetran"],
  "topCorridors": ["Bogotá", "Medellín"],
  "summary": "Descripción realista de 2 frases sobre infraestructura y operación."
}`;
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
            },
          });

          parsed = extractJsonObject(response.text || '');
          const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          webSources = chunks
            .map((c) => c.web)
            .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
            .map((w) => ({
              url: w.uri,
              title: w.title || w.uri,
            }));
        } catch {
          // Graceful fallback to Wikipedia scraped data
        }
      }

      if (scrapedHtml.status === 'ok') {
        webSources.unshift({
          url: scrapedHtml.url,
          title: scrapedHtml.title || scrapedHtml.url,
        });
      }

      return res.json({
        scrapedPage: scrapedHtml,
        terminalIntel: parsed || {
          platformsCount: 32,
          dailyPassengersEstimate: 18500,
          tasaUsoPromedioCop: 4500,
          mainCompanies:
            scrapedHtml.detectedOperators.length > 0
              ? scrapedHtml.detectedOperators
              : inferOperatorsByCities(city, 'Bogotá'),
          topCorridors: ['Bogotá', 'Medellín', 'Cali'],
          summary:
            scrapedHtml.description ||
            `Nodo estratégico intermunicipal de ${city}, ${department} conectado a la red vial nacional.`,
        },
        webSources,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al minar información de terminal';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rutas de Colombia servidor activo en http://0.0.0.0:${PORT}`);
  });
}

startServer();
