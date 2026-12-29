import { contar, type Dias, type Familia, type Regla } from "./cuenta";
import { CONDICIONES, DE_LA_CASA, ESPERAN, TOMAS, TOMAS_HOY, TRAMITES, type Condicion } from "./textos";

/** Lo que la persona anotó. Vive solo en su equipo (localStorage): lleva datos de salud y no va en la dirección, en las mediciones ni en lo que se comparte. */
export const CLAVE = "kit-emergencia";
export type Quien = "personas" | "guaguas" | "gatos" | "perros";
export interface Estado { dias: Dias; personas: number; guaguas: number; gatos: number; perros: number; toma: "" | (typeof TOMAS)[number][0]; papilla: boolean; /** Quien lleva otra dieta no es quien se dializa. */ otraDieta: boolean; cond: Partial<Record<Condicion, number>>; oxigeno: { flujo?: number; horas?: number; watts?: number }; tengo: Record<string, number> }
export const LIMITES: Record<Quien, [number, number]> = { personas: [1, 15], guaguas: [0, 4], gatos: [0, 9], perros: [0, 9] };
/** Entre qué números se saca la cuenta del oxígeno. Fuera de aquí no se cambia lo escrito: se pide revisarlo. */
export const OXIGENO = { flujo: [0, 15], horas: [0, 24], watts: [20, 2000] } as const;
export type Dato = keyof typeof OXIGENO;
export const calza = (k: Dato, v: number) => v > 0 && v >= OXIGENO[k][0] && v <= OXIGENO[k][1];

/**
 * Lee un número como se escribe en Chile: el punto separa miles y la coma, decimales. Acepta la unidad detrás («6 litros»).
 * Vacío es undefined; lo que no se entiende es NaN, para decirlo en vez de botarlo.
 */
export function numero(texto: string): number | undefined {
    const t = texto.trim(); if (!t) return undefined;
    const m = /^(?:([1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d+))?|(\d+)(?:[.,](\d+))?)\s*(?:l(?:itros?|ts?|pm|\/min)?(?: por minuto)?|h(?:oras?|rs?)?|w(?:atts?)?)?\.?$/i.exec(t);
    return m ? Number(`${(m[1] ?? m[3])!.replaceAll(".", "")}.${m[2] ?? m[4] ?? "0"}`) : NaN;
}
export const nuevo = (): Estado => ({ dias: 3, personas: 1, guaguas: 0, gatos: 0, perros: 0, toma: "", papilla: false, otraDieta: false, cond: {}, oxigeno: {}, tengo: {} });

const IDS: ReadonlySet<string> = new Set(CONDICIONES.flatMap(([, l]) => l.map(([id]) => id)));
const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const entre = (x: unknown, a: number, b: number, si: number) => (typeof x === "number" && Number.isInteger(x) ? Math.min(b, Math.max(a, x)) : si);

/** Lee lo guardado. Lo que no calza se descarta en vez de romper la página: pudo escribirlo una versión anterior. */
export function lee(texto: string | null): Estado {
    let o: Record<string, unknown>; try { o = objeto(JSON.parse(texto ?? "{}")); } catch { o = {}; }
    const e = nuevo(), ox = objeto(o.oxigeno);
    if (o.dias === 7 || o.dias === 14) e.dias = o.dias;
    for (const k of Object.keys(LIMITES) as Quien[]) e[k] = entre(o[k], ...LIMITES[k], e[k]);
    e.toma = TOMAS.find(([id]) => id === o.toma && TOMAS_HOY.some(([hoy]) => hoy === id))?.[0] ?? ""; e.papilla = o.papilla === true; e.otraDieta = o.otraDieta === true;
    for (const [k, v] of Object.entries(objeto(o.cond))) if (IDS.has(k) && !ESPERAN.has(k)) { const n = entre(v, 0, LIMITES.personas[1], 0); if (n) e.cond[k as Condicion] = n; }
    for (const k of Object.keys(OXIGENO) as Dato[]) { const v = ox[k]; if (typeof v === "number" && calza(k, v)) e.oxigeno[k] = v; }
    for (const [k, v] of Object.entries(objeto(o.tengo))) if (/^[a-z_:]{3,40}$/.test(k) && typeof v === "number" && Number.isFinite(v) && (v > 0 || v === -1)) e.tengo[k] = v;
    return e;
}

/** Cuántas personas tienen esa condición: nunca más que las que viven ahí. */
export const cuantas = (e: Estado, k: Condicion) => Math.min(e.cond[k] ?? 0, DE_LA_CASA.has(k) ? 1 : e.personas);

/** La familia como la pide la cuenta. */
export function familia(e: Estado): Familia {
    const f: Familia = { dias: e.dias, persona: e.personas + e.guaguas, guagua: e.guaguas, gato: e.gatos, perro: e.perros };
    for (const k of IDS) { const n = cuantas(e, k as Condicion); if (n && k !== "cilindro") f[k] = n; }
    const oxigeno = Math.max(cuantas(e, "concentrador"), cuantas(e, "cilindro")); if (oxigeno) f.oxigeno = oxigeno;
    // Si la guagua toma pecho, alguien amamanta aunque no se marque.
    if (e.guaguas) { if (e.toma === "pecho") { f.guagua_pecho = e.guaguas; f.lactancia = Math.max(1, cuantas(e, "lactancia")); } else if (e.toma) f[`guagua_polvo_${e.toma}`] = e.guaguas; if (e.papilla) f.guagua_solidos = e.guaguas; }
    const dializa = cuantas(e, "dialisis"), dieta = cuantas(e, "dieta_especial");
    // Quien se dializa ya tiene su comida: si es la misma persona de «otra dieta», se cuenta una vez y no dos.
    if (dializa && dieta) { const n = e.otraDieta ? Math.min(dieta, e.personas - dializa) : dieta - dializa; if (n > 0) f.dieta_especial = n; else delete f.dieta_especial; }
    // Y si en la casa no caben por separado, quien se dializa es también quien amamanta: no se le suma agua para beber.
    const amamanta = Number(f.lactancia ?? 0), ambas = Math.min(amamanta, dializa + amamanta - e.personas); if (dializa && ambas > 0) f.dializa_y_amamanta = ambas;
    const { flujo, horas, watts } = e.oxigeno;
    f.parametros = { ...(flujo && { flujo_lpm: flujo }), ...(horas && { horas_dia: horas }), ...(watts && { potencia_w: watts }) };
    return f;
}
/** Con lo anotado, la cuenta todavía no puede decir cuánta agua pide la guagua. */
export const faltaLaToma = (e: Estado) => e.guaguas > 0 && !e.toma;
/** Las dos marcas a la vez, en una casa donde pueden ser dos personas: hay que preguntar. */
export const preguntaDieta = (e: Estado) => cuantas(e, "dialisis") > 0 && cuantas(e, "dieta_especial") > 0 && e.personas > cuantas(e, "dialisis");
/** Una persona con concentrador y otra con cilindro: la cuenta es de una, y se dice. Si vive sola, es la misma. */
export const variasConOxigeno = (e: Estado) => e.personas > 1 && cuantas(e, "concentrador") + cuantas(e, "cilindro") > 1;

/** Al quitar una condición se borra también lo que dependía de ella: son datos de salud, y guardados sin que se vean nadie sabría que siguen ahí. */
export function limpia(e: Estado, reglas: readonly Regla[]): void {
    const f = familia(e), hay = (k: string) => contar(k, f) > 0, suya = (k: string) => IDS.has(k) || k.startsWith("guagua");
    if (!hay("oxigeno")) e.oxigeno = {}; else if (!hay("concentrador")) delete e.oxigeno.watts;
    if (!cuantas(e, "dialisis") || !cuantas(e, "dieta_especial")) e.otraDieta = false;
    for (const k of Object.keys(e.tengo)) {
        const r = reglas.find((x) => x.id === k), de = k.startsWith("t:") ? (TRAMITES.find((t) => `t:${t.id}` === k)?.si ?? []) : r ? [r.cuenta, ...(r.activa ?? [])] : [];
        if ((k.startsWith("t:") || de.some(suya)) && !de.some(hay)) delete e.tengo[k];
    }
}
