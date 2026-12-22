import "server-only";
import { pedirJson } from "@/modules/pulse/lib/red";
import { getCached, setCached } from "@/lib/redis";
import { crearLectorIndicadores, type Guardado } from "./lector-indicadores";
import type { Indicador, Indicadores } from "./indicadores";
import { mesMas } from "./ipc";

/**
 * UF, UTM, dólar observado y euro desde mindicador.cl (público y sin clave; toma los datos del Banco Central y del SII).
 * Frescos 30 minutos; si la fuente falla, lo último bueno hasta 3 días (la UF cambia una vez al día y la UTM una vez al
 * mes), guardado también en Redis para que un reinicio no lo pierda. mindicador.cl a ratos tarda hasta 12 s (24-11-2026):
 * se le dan 15 s, pero la página espera como mucho 2,5 s y la carga sigue por detrás. Sin nada que mostrar, null: las
 * herramientas dejan escribir el valor a mano.
 */
type Crudo = Partial<Record<"uf" | "utm" | "dolar" | "euro", { valor?: number; fecha?: string }>>;

/** mindicador entrega la fecha a las 00:00 de Chile expresada en UTC (03:00 o 04:00 Z): se lleva al día chileno. */
function diaCL(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

function leer(crudo: Crudo[keyof Crudo]): Indicador | null {
    if (!crudo || typeof crudo.valor !== "number" || !(crudo.valor > 0) || !crudo.fecha) return null;
    return { valor: crudo.valor, fecha: diaCL(crudo.fecha) };
}

async function cargar(): Promise<Indicadores> {
    const datos = await pedirJson<Crudo>("https://mindicador.cl/api", { plazo: 15_000 });
    const uf = leer(datos.uf), utm = leer(datos.utm), dolar = leer(datos.dolar), euro = leer(datos.euro);
    if (!uf || !utm || !dolar) throw new Error("mindicador.cl respondió sin UF, UTM o dólar");
    return { uf, utm, dolar, ...(euro ? { euro } : {}), fuente: "mindicador.cl (Banco Central de Chile y SII)" };
}

/**
 * La UF del último día de un mes: la del mes en curso pasa a pesos los topes imponibles (el Banco Central la publica el
 * día 9) y la del mes pasado, el tope de las indemnizaciones. Esa consulta tarda varios segundos: se pide por detrás, sin
 * hacer esperar a la página, y se guarda. Mientras no llega, las calculadoras usan la UF del día y lo dicen.
 */
const finales = new Map<string, Indicador>(), pidiendo = new Set<string>();
const mesActual = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" }).slice(0, 7);
function finDe(mes: string): Indicador | undefined {
    const listo = finales.get(mes);
    if (listo || pidiendo.has(mes)) return listo;
    const [a, m] = mes.split("-").map(Number) as [number, number], dia = new Date(Date.UTC(a, m, 0)).getUTCDate();
    pidiendo.add(mes);
    pedirJson<{ serie?: { valor?: number; fecha?: string }[] }>(`https://mindicador.cl/api/uf/${String(dia).padStart(2, "0")}-${String(m).padStart(2, "0")}-${a}`, { plazo: 15000 })
        .then((r) => { const v = leer(r.serie?.[0]); if (v) { if (finales.size > 6) finales.clear(); finales.set(mes, v); } })
        .catch(() => { /* se vuelve a intentar en la próxima visita */ })
        .finally(() => pidiendo.delete(mes));
}

function conFinales(ind: Indicadores): Indicadores {
    const mes = mesActual(), este = finDe(mes), pasado = finDe(mesMas(mes, -1));
    return { ...ind, ...(este ? { ufFinDeMes: este } : {}), ...(pasado ? { ufMesPasado: pasado } : {}) };
}

const CLAVE = "indicadores-cl:ultimo", TRES_DIAS = 3 * 24 * 60 * 60_000;
const lector = crearLectorIndicadores<Indicadores>({
    cargar,
    guardar: (v) => setCached(CLAVE, v, TRES_DIAS / 1000),
    leerGuardado: () => getCached<Guardado<Indicadores>>(CLAVE),
    frescoMs: 30 * 60_000,
    rancioMs: TRES_DIAS,
    esperaMs: 2500,
    pausaTrasFalloMs: 60_000,
});

export async function leerIndicadores(): Promise<Indicadores | null> {
    const ind = await lector();
    return ind ? conFinales(ind) : null;
}
