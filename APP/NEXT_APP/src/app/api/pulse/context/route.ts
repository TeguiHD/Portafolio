import { huellaDe, redLimite } from "@/lib/ip-uso";
import { checkRateLimit, isRedisAvailable } from "@/lib/redis";
import { crearCache, pedirJson } from "@/modules/pulse/lib/red";
import type { PulseContextData } from "@/modules/pulse/types";
import { nombreDelPunto } from "@/modules/pulse/lib/lugar";
import { getWeatherLabel } from "@/modules/pulse/lib/server-utils";

/** Lo más largo que se acepta como nombre de ciudad. */
const MAX_CIUDAD = 60;

interface ResolvedLocation {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  /** Null: la que diga el pronóstico. */
  timezone: string | null;
  source: "coordinates" | "city";
}

/** La ciudad que sale si nadie elige otra: no hay para qué buscarla afuera. */
const SANTIAGO: ResolvedLocation = { name: "Santiago", country: "Chile", latitude: -33.45694, longitude: -70.64827, timezone: "America/Santiago", source: "city" };
const HORA = 3_600_000;

class SinCupo extends Error {}

/**
 * La fuente del tiempo da una cuota por día para todo el sitio: una misma persona hace salir 60 pedidos por hora, y lo guardado no gasta.
 * Sin Redis no se corta a nadie: queda el tope por minuto del proxy.
 */
const cupoDe = (cabeceras: Headers) => async () => {
  if ((await isRedisAvailable()) && !(await checkRateLimit(`tiempo:${huellaDe(redLimite(cabeceras))}`, 60, 3600)).allowed) throw new SinCupo();
};
type Cupo = ReturnType<typeof cupoDe>;

/**
 * Lo último que contestó cada dirección. Lo que caducó hace poco se entrega al momento y se renueva por detrás; si la fuente tropieza, queda lo
 * anterior. Antes, cada diez minutos alguien esperaba a la fuente, y si tardaba veía «no respondió» habiendo un dato reciente.
 */
const memoria = new Map<string, ReturnType<typeof crearCache<unknown>>>();
async function fetchJson<T>(url: string, frescoMs: number, sirveMs: number, gastarCupo?: Cupo): Promise<T> {
  let c = memoria.get(url);
  if (!c) {
    memoria.set(url, (c = crearCache<unknown>("tiempo", frescoMs, sirveMs)));
    if (memoria.size > 200) memoria.delete(memoria.keys().next().value as string);
  }
  try {
    return (await c.leer(async () => {
      await gastarCupo?.();
      return pedirJson(url, { plazo: 5000 });
    })).valor as T;
  } catch (error) {
    // Lo que no llegó no ocupa lugar: si no, los lugares que se niegan botaban de la memoria los que sí tienen dato.
    if (!c.verGuardado()) memoria.delete(url);
    throw error;
  }
}

/** La ciudad escrita no existe (o no parece un topónimo): se responde 404 para que la cápsula lo diga. */
class LugarNoEncontrado extends Error {}

/**
 * La ciudad la escribe quien visita y viaja dentro de una URL hacia el geocodificador:
 * se acota el largo y se dejan solo letras y los signos de un topónimo. Antes, lo que no
 * pasaba el filtro se cambiaba en silencio por Santiago: se pedía «Iquique 2» y se veía
 * el tiempo de Santiago sin aviso.
 */
function ciudadValida(valor: string | null): string {
  const limpio = (valor ?? "").trim().slice(0, MAX_CIUDAD);
  if (!limpio) return SANTIAGO.name;
  if (!/^[\p{L}\p{M}][\p{L}\p{M} '.,-]*$/u.test(limpio)) throw new LugarNoEncontrado(limpio);
  return limpio;
}

/** Coordenada dentro de su rango, a dos decimales (cerca de un kilómetro); cualquier otra cosa se descarta. */
function coordenadaValida(valor: string | null, tope: number): number | null {
  if (valor === null || valor.trim() === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) && Math.abs(n) <= tope ? Math.round(n * 100) / 100 : null;
}

async function resolveCityLocation(city: string, gastarCupo: Cupo): Promise<ResolvedLocation> {
  if (city.trim().toLowerCase() === SANTIAGO.name.toLowerCase()) return SANTIAGO;

  const geocoding = await fetchJson<{
    results?: Array<{
      name: string;
      country: string;
      country_code?: string;
      latitude: number;
      longitude: number;
      timezone: string;
    }>;
  }>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&language=es&count=1`,
    HORA / 2,
    24 * HORA,
    gastarCupo
  );

  const hallada = geocoding.results?.[0];
  if (!hallada) {
    throw new LugarNoEncontrado(city);
  }

  return {
    name: hallada.name,
    country: hallada.country,
    latitude: hallada.latitude,
    longitude: hallada.longitude,
    timezone: hallada.timezone,
    source: "city",
  };
}

/**
 * De dónde es el tiempo que se muestra.
 *
 * Solo dos caminos: las coordenadas que entrega el navegador cuando la persona da
 * permiso, o la ciudad que escribe. Antes había un tercero que enviaba la IP de quien
 * visitaba, en claro y por HTTP, a un servicio externo, y que además obedecía a una
 * cabecera que cualquiera puede falsificar; se retiró.
 */
async function resolveLocation(searchParams: URLSearchParams, gastarCupo: Cupo): Promise<ResolvedLocation> {
  const lat = coordenadaValida(searchParams.get("lat"), 90);
  const lon = coordenadaValida(searchParams.get("lon"), 180);

  // La hora del lugar llega con el pronóstico, que se pide con «timezone=auto».
  if (lat !== null && lon !== null) {
    const { nombre, pais } = nombreDelPunto(lat, lon);
    return { name: nombre, country: pais, latitude: lat, longitude: lon, timezone: null, source: "coordinates" };
  }

  return resolveCityLocation(ciudadValida(searchParams.get("city")), gastarCupo);
}

/**
 * «2026-11-20» (fecha local del lugar, sin hora) → «vie». Se lee en UTC: `new Date("2026-11-20")` es la medianoche UTC
 * y, formateada con la zona del servidor (Santiago, UTC−3), caía en el día anterior: el pronóstico decía «jue» para hoy.
 */
function buildDayLabel(value: string) {
  return new Intl.DateTimeFormat("es-CL", {
    weekday: "short",
    timeZone: "UTC",
  })
    .format(new Date(value))
    .replace(".", "");
}

export async function GET(request: Request) {
  try {
    const gastarCupo = cupoDe(request.headers), location = await resolveLocation(new URL(request.url).searchParams, gastarCupo);

    const weather = await fetchJson<{
      timezone?: string;
      current?: {
        time: string;
        temperature_2m: number;
        weather_code: number;
        is_day: number;
        wind_speed_10m: number;
      };
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        sunrise: string[];
        sunset: string[];
      };
    }>(
      `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,weather_code,is_day,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&forecast_days=3&timezone=auto`,
      HORA / 6,
      HORA,
      // Santiago es el que sale para todas las visitas: no depende del cupo de quien lo pide.
      location === SANTIAGO ? undefined : gastarCupo
    );

    if (!weather.current) {
      throw new Error("Weather unavailable");
    }

    const data: PulseContextData = {
      city: location.name,
      country: location.country,
      timezone: location.timezone ?? weather.timezone ?? "America/Santiago",
      currentTime: weather.current.time,
      temperature: weather.current.temperature_2m,
      weatherCode: weather.current.weather_code,
      weatherLabel: getWeatherLabel(weather.current.weather_code),
      isDay: weather.current.is_day === 1,
      windSpeed: weather.current.wind_speed_10m,
      sunrise: weather.daily?.sunrise?.[0],
      sunset: weather.daily?.sunset?.[0],
      forecast: weather.daily?.time?.map((day, index) => ({
        dayLabel: buildDayLabel(day),
        tempMax: weather.daily?.temperature_2m_max?.[index] ?? 0,
        tempMin: weather.daily?.temperature_2m_min?.[index] ?? 0,
        weatherCode: weather.daily?.weather_code?.[index] ?? 0,
        weatherLabel: getWeatherLabel(weather.daily?.weather_code?.[index] ?? 0),
      })) ?? [],
      coordinates: {
        latitude: location.latitude,
        longitude: location.longitude,
      },
    };

    const cacheControl =
      location.source === "coordinates"
        ? "private, max-age=600"
        : "public, s-maxage=600, stale-while-revalidate=1800";

    return Response.json(
      {
        data,
        generatedAt: new Date().toISOString(),
        locationSource: location.source,
      },
      {
        headers: {
          "Cache-Control": cacheControl,
        },
      }
    );
  } catch (error) {
    if (error instanceof LugarNoEncontrado) {
      return Response.json({ error: "No encontré esa ciudad." }, { status: 404 });
    }
    if (error instanceof SinCupo) return Response.json({ error: "Muchos lugares seguidos. Prueba de nuevo en un rato." }, { status: 429 });
    // Solo el motivo: el error trae la dirección pedida, y en ella va el lugar de quien visita.
    console.error("[tiempo]", error instanceof Error ? error.message : "falla");
    return Response.json({ error: "No fue posible cargar contexto local." }, { status: 500 });
  }
}
