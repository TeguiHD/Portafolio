import type { PulseFinanceItem } from "@/modules/pulse/types";
import { crearCache, pedirJson } from "@/modules/pulse/lib/red";
import type { Indicador } from "@/lib/chile/indicadores";
import { leerIndicadores } from "@/lib/chile/indicadores.server";

const COINGECKO_API = "https://api.coingecko.com/api/v3";

interface Moneda {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number;
  sparkline_in_7d?: { price?: number[] };
  last_updated: string;
}

function tendencia(cambio: number): PulseFinanceItem["trend"] {
  if (cambio > 0.1) return "up";
  if (cambio < -0.1) return "down";
  return "flat";
}

function chispa(valores: Array<number | null | undefined>) {
  return valores.filter((v): v is number => typeof v === "number").slice(-12);
}

/** La UF, la UTM y el dólar llevan solo el valor y su día: no hay con qué comparar, y con «flat» las pantallas no muestran variación. */
function indicador(id: string, symbol: string, name: string, source: string, { valor, fecha }: Indicador): PulseFinanceItem {
  return { id, symbol, name, source, price: valor, currency: "CLP", changePercent: 0, trend: "flat", sparkline: [], lastUpdated: `${fecha}T12:00:00.000Z` };
}

async function cargarMonedas(): Promise<PulseFinanceItem[]> {
  const monedas = await pedirJson<Moneda[]>(
    `${COINGECKO_API}/coins/markets?vs_currency=usd&ids=bitcoin,ethereum&order=market_cap_desc&per_page=2&page=1&sparkline=true&price_change_percentage=24h`,
    { plazo: 5000 }
  );
  return monedas.map((m) => ({
    id: m.id,
    symbol: m.symbol.toUpperCase(),
    name: m.name,
    source: "CoinGecko",
    price: m.current_price,
    currency: "USD",
    changePercent: m.price_change_percentage_24h ?? 0,
    trend: tendencia(m.price_change_percentage_24h ?? 0),
    sparkline: chispa(m.sparkline_in_7d?.price ?? []),
    lastUpdated: m.last_updated,
  }));
}

/** El mismo lector de las herramientas: dos fuentes, y lo último bueno si fallan las dos. */
async function cargarIndicadores(): Promise<PulseFinanceItem[]> {
  const v = await leerIndicadores();
  if (!v) throw new Error("sin UF, UTM ni dólar del día");
  return [
    indicador("uf", "UF", "Unidad de Fomento", v.fuente, v.uf),
    indicador("utm", "UTM", "Unidad Tributaria Mensual", v.fuente, v.utm),
    indicador("usdclp", "USD/CLP", "Dólar observado", v.fuente, v.dolar),
  ];
}

const cache = crearCache<PulseFinanceItem[]>("finance", 5 * 60_000, 24 * 60 * 60_000);

/**
 * Mercado: cripto (CoinGecko) e indicadores chilenos (los de las herramientas).
 *
 * CoinGecko es público y sin clave, así que puede responder 429 en cualquier
 * momento. Las dos partes se piden por separado y se devuelve lo que haya llegado: antes,
 * un fallo de cualquiera de las dos dejaba la sección entera en error.
 */
export async function getPulseFinance(): Promise<PulseFinanceItem[]> {
  const [monedas, indicadores] = await Promise.allSettled([cargarMonedas(), cargarIndicadores()]);
  const items = [
    ...(monedas.status === "fulfilled" ? monedas.value : []),
    ...(indicadores.status === "fulfilled" ? indicadores.value : []),
  ];
  if (items.length === 0) {
    const motivo = [monedas, indicadores]
      .map((r) => (r.status === "rejected" ? String(r.reason?.message ?? r.reason) : null))
      .filter(Boolean)
      .join("; ");
    throw new Error(motivo || "sin datos de mercado");
  }
  return items;
}

/** Igual que el anterior, pero con memoria: si las fuentes fallan, sirve lo último bueno. */
export function getPulseFinanceCached(forzar = false) {
  return cache.leer(getPulseFinance, forzar);
}
