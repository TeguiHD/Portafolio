import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { leerIndicadores } from "@/lib/chile/indicadores.server";
import { fechaRespaldo, tasaConPesos, tieneTasa } from "@/lib/finanzas/tasa-pesos";

/**
 * Las tasas de cambio de Finanzas, para el convertidor y para guardar un movimiento en otra moneda. Antes eran dos códigos: el de
 * los movimientos le pedía el peso chileno a Frankfurter, que no lo publica, y al no encontrarlo usaba 1 (23-12-2026).
 */
const FRANKFURTER_API = "https://api.frankfurter.app";
const CACHE_TTL_HOURS = 4;

export type Tasa = { tasa: number; /** «Tasa del 20-11-2026» si el dólar es un respaldo de otro día. */ nota?: string } | { error: string; estado: 400 | 502 };

/** Cuántas unidades de `a` da una de `de`; con `fecha`, la de ese día. Nunca inventa una: si no la hay, dice por qué. */
export async function tasaEntre(de: string, a: string, fecha?: string): Promise<Tasa> {
    if (de === a) return { tasa: 1 };
    const sinTasa = [de, a].find((m) => !tieneTasa(m));
    if (sinTasa) return { error: `Sin tasa para ${sinTasa}: ninguna de las fuentes la publica`, estado: 400 };
    let tasa: number | null, nota: string | undefined;
    if (de === "CLP" || a === "CLP") {
        // Frankfurter no publica el peso chileno: dólar y euro del día de mindicador.cl, otras monedas vía el dólar.
        if (fecha) return { error: "Sin tasa histórica del peso chileno", estado: 400 };
        const ind = await indicadoresPesos();
        if (!ind) return { error: "No se pudo obtener el dólar del día: intenta de nuevo en un rato", estado: 502 };
        tasa = await tasaConPesos(de, a, ind, (m) => tasaDelDia("USD", m)); nota = ind.nota;
    } else tasa = fecha ? await tasaDeUnDia(de, a, fecha) : await tasaDelDia(de, a);
    return tasa && Number.isFinite(tasa) && tasa > 0 ? { tasa, ...(nota ? { nota } : {}) } : { error: "No se pudo obtener la tasa de cambio", estado: 502 };
}

/**
 * Dólar y euro en pesos: los del día de mindicador.cl, que se guardan cada vez que cambian; si mindicador.cl no
 * responde, lo último guardado (el 24-11-2026 su HTTPS no respondía). Sin nada guardado, null. Se guardan con base CLP
 * (dólares y euros por un peso): las demás consultas de la tabla leen solo la base EUR de Frankfurter y no las ven.
 */
let guardado = "";
async function indicadoresPesos(): Promise<{ dolar: number; euro?: number; nota?: string } | null> {
    const ind = await leerIndicadores();
    if (ind) {
        const valores = { dolar: ind.dolar.valor, euro: ind.euro?.valor };
        const clave = `${valores.dolar}|${valores.euro ?? ""}`;
        if (clave !== guardado) {
            const filas: [string, number][] = [["USD", valores.dolar]];
            if (valores.euro) filas.push(["EUR", valores.euro]);
            await Promise.all(filas.map(([moneda, pesos]) => prisma.exchangeRateCache.upsert({
                where: { baseCurrency_targetCurrency: { baseCurrency: "CLP", targetCurrency: moneda } },
                update: { rate: 1 / pesos, fetchedAt: new Date() },
                create: { baseCurrency: "CLP", targetCurrency: moneda, rate: 1 / pesos },
            }))).then(() => { guardado = clave; }).catch((e) => logger.error("[Tasas] No se guardó el dólar del día", e));
        }
        return valores;
    }
    // El euro guardado solo se usa si es del mismo día que el dólar (no se mezcla un dólar de hoy con un euro viejo).
    const filas = await prisma.exchangeRateCache.findMany({ where: { baseCurrency: "CLP", targetCurrency: { in: ["USD", "EUR"] } } });
    const usd = filas.find((f) => f.targetCurrency === "USD"), eur = filas.find((f) => f.targetCurrency === "EUR");
    if (!usd) return null;
    const { vigente, texto } = fechaRespaldo(usd.fetchedAt);
    if (!vigente) return null;
    const mismoDia = eur && eur.fetchedAt.toDateString() === usd.fetchedAt.toDateString();
    return { dolar: 1 / usd.rate, ...(mismoDia && eur ? { euro: 1 / eur.rate } : {}), ...(texto ? { nota: texto } : {}) };
}

async function tasaDelDia(from: string, to: string): Promise<number> {
    const cacheExpiry = new Date(Date.now() - CACHE_TTL_HOURS * 60 * 60 * 1000);

    // EUR is the base in Frankfurter
    if (from === "EUR") {
        // Direct lookup: EUR -> target
        const cached = await prisma.exchangeRateCache.findFirst({
            where: {
                baseCurrency: "EUR",
                targetCurrency: to,
                fetchedAt: { gte: cacheExpiry },
            },
        });

        if (cached) return cached.rate;

        // Fetch fresh
        return await pedirTasa(from, to);
    }

    if (to === "EUR") {
        // Inverse: from -> EUR
        const cached = await prisma.exchangeRateCache.findFirst({
            where: {
                baseCurrency: "EUR",
                targetCurrency: from,
                fetchedAt: { gte: cacheExpiry },
            },
        });

        if (cached) return 1 / cached.rate;

        // Fetch fresh
        return await pedirTasa(from, to);
    }

    // Cross rate: from -> EUR -> to
    const [fromToEur, eurToTarget] = await Promise.all([
        prisma.exchangeRateCache.findFirst({
            where: {
                baseCurrency: "EUR",
                targetCurrency: from,
                fetchedAt: { gte: cacheExpiry },
            },
        }),
        prisma.exchangeRateCache.findFirst({
            where: {
                baseCurrency: "EUR",
                targetCurrency: to,
                fetchedAt: { gte: cacheExpiry },
            },
        }),
    ]);

    if (fromToEur && eurToTarget) {
        return eurToTarget.rate / fromToEur.rate;
    }

    // Fetch fresh
    return await pedirTasa(from, to);
}

async function pedirTasa(from: string, to: string): Promise<number> {
    try {
        const response = await fetch(`${FRANKFURTER_API}/latest?from=${from}&to=${to}`, { signal: AbortSignal.timeout(6000), redirect: "error" });

        if (!response.ok) {
            throw new Error(`Frankfurter API error: ${response.status}`);
        }

        const data = await response.json();
        return data.rates[to];
    } catch (error) {
        logger.error("[Tasas] Frankfurter no respondió", error);
        return 0;
    }
}

async function tasaDeUnDia(from: string, to: string, date: string): Promise<number> {
    try {
        const response = await fetch(`${FRANKFURTER_API}/${date}?from=${from}&to=${to}`, { signal: AbortSignal.timeout(6000), redirect: "error" });

        if (!response.ok) {
            throw new Error(`Frankfurter API error: ${response.status}`);
        }

        const data = await response.json();
        return data.rates[to];
    } catch (error) {
        logger.error("[Tasas] Sin la tasa de ese día", error);
        return 0;
    }
}
