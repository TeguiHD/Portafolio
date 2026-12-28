import "server-only";
import { pedirJson, pedirTexto } from "@/modules/pulse/lib/red";
import { getCached, setCached } from "@/lib/redis";
import { crearLectorFijo, crearLectorIndicadores, type Guardado } from "./lector-indicadores";
import type { Indicador, Indicadores } from "./indicadores";
import { mesMas } from "./ipc";
import { deLasTablas, juntar, leerDias, leerUtm, type Tablas, type Valores } from "./sii";

const CLAVE = "indicadores-cl:ultimo", TRES_DIAS = 3 * 24 * 60 * 60_000;

/**
 * UF, UTM, dólar observado y euro, de dos fuentes públicas y sin clave que se piden a la vez: las tablas del SII y
 * mindicador.cl. Cada una cubre lo que a la otra le falta (ver sii.ts). El 28-12-2026 mindicador.cl estuvo caído y hasta ese
 * día era la única. Frescos 30 minutos; si fallan las dos, lo último bueno hasta 3 días, guardado también en Redis para que
 * un reinicio no lo pierda. Sin nada que mostrar, null: las herramientas dejan escribir el valor a mano.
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

const hoyCL = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

/** Lo último de mindicador.cl. A ratos tarda 12 s: lo que llega tarde se usa en la vuelta siguiente. */
let otra: Valores | null = null;
async function deMindicador(): Promise<void> {
    const d = await pedirJson<Crudo>("https://mindicador.cl/api", { plazo: 15_000 }), [uf, utm, dolar, euro] = [d.uf, d.utm, d.dolar, d.euro].map((x) => leer(x) ?? undefined);
    otra = { uf, utm, dolar, euro };
}

async function delSii(hoy: string): Promise<Valores> {
    const anio = Number(hoy.slice(0, 4)), pagina = (que: string, a: number) => pedirTexto(`https://www.sii.cl/valores_y_fechas/${que}/${que}${a}.htm`, { plazo: 10_000, tipos: ["html"], cabeceras: { "User-Agent": "indicadores/1.0" } }).catch(() => "");
    // En enero, el mes pasado y el último dólar están todavía en las tablas del año anterior.
    const anios = hoy.slice(5, 7) === "01" ? [anio - 1, anio] : [anio];
    const t: Tablas = { uf: new Map(), utm: new Map(), dolar: new Map() };
    await Promise.all(anios.map(async (a) => {
        const [uf, utm, dolar] = await Promise.all(["uf", "utm", "dolar"].map((q) => pagina(q, a)));
        for (const [f, v] of leerDias(uf!, a, [20_000, 100_000])) t.uf.set(f, v); for (const [f, v] of leerUtm(utm!, a)) t.utm.set(f, v); for (const [f, v] of leerDias(dolar!, a, [300, 3_000])) t.dolar.set(f, v);
    }));
    return deLasTablas(t, hoy);
}

async function cargar(): Promise<Indicadores> {
    const hoy = hoyCL(), pedido = deMindicador().catch(() => { /* basta con el SII */ }), sii = await delSii(hoy);
    // Con el SII en la mano no se espera los 15 s a la otra: se le da un momento, y si no, va lo que haya traído antes.
    await (sii.uf && sii.utm && sii.dolar ? Promise.race([pedido, new Promise((r) => setTimeout(r, 1500))]) : pedido);
    // Recién encendido y con mindicador.cl caído, el euro sale de lo que se guardó la última vez.
    otra ??= (await getCached<Guardado<Indicadores>>(CLAVE).catch(() => null))?.valor ?? null;
    const v = juntar(sii, otra, hoy);
    if (!v) throw new Error("ni el SII ni mindicador.cl respondieron con la UF, la UTM y el dólar");
    return v;
}

/**
 * La UF del último día de un mes: la del mes en curso pasa a pesos los topes imponibles (el Banco Central la publica el
 * día 9) y la del mes pasado, el tope de las indemnizaciones. Vienen en la tabla del SII; si no se pudo leer, se le piden a
 * mindicador.cl por detrás, sin hacer esperar a la página, y se guardan. Mientras no llegan, las calculadoras usan la UF del
 * día y lo dicen.
 */
const mesActual = () => hoyCL().slice(0, 7);
const finDe = crearLectorFijo<Indicador>({
    async pedir(mes) {
        const [a, m] = mes.split("-").map(Number) as [number, number], dia = new Date(Date.UTC(a, m, 0)).getUTCDate();
        const r = await pedirJson<{ serie?: { valor?: number; fecha?: string }[] }>(`https://mindicador.cl/api/uf/${String(dia).padStart(2, "0")}-${String(m).padStart(2, "0")}-${a}`, { plazo: 15_000 });
        return leer(r.serie?.[0]) ?? undefined;
    },
    guardar: (mes, v) => setCached(`uf-fin-de-mes:${mes}`, v, 70 * 24 * 3600),
    leerGuardado: (mes) => getCached<Indicador>(`uf-fin-de-mes:${mes}`),
    esperaMs: 500,
    pausaMs: 10 * 60_000,
});

async function conFinales(ind: Indicadores): Promise<Indicadores> {
    // Lo guardado puede ser de antes del cambio de mes: se mira a qué mes pertenece cada uno.
    const { ufFinDeMes, ufMesPasado, ...resto } = ind, mes = mesActual(), tiene = (m: string) => [ufFinDeMes, ufMesPasado].find((x) => x?.fecha.startsWith(m));
    const [este, pasado] = await Promise.all([mes, mesMas(mes, -1)].map((m) => tiene(m) ?? finDe(m)));
    return { ...resto, ...(este ? { ufFinDeMes: este } : {}), ...(pasado ? { ufMesPasado: pasado } : {}) };
}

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
