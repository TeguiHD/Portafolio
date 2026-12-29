import { type Dias, type Familia } from "./cuenta";
import { CONDICIONES, DE_LA_CASA, TOMAS, type Condicion } from "./textos";

/** Lo que la persona anotó. Vive solo en su equipo (localStorage): lleva datos de salud y no va en la dirección, en las mediciones ni en lo que se comparte. */
export const CLAVE = "kit-emergencia";
export type Quien = "personas" | "guaguas" | "gatos" | "perros";
export interface Estado { dias: Dias; personas: number; guaguas: number; gatos: number; perros: number; toma: "" | (typeof TOMAS)[number][0]; papilla: boolean; cond: Partial<Record<Condicion, number>>; oxigeno: { flujo?: number; horas?: number; watts?: number }; tengo: Record<string, number> }
export const LIMITES: Record<Quien, [number, number]> = { personas: [1, 15], guaguas: [0, 4], gatos: [0, 9], perros: [0, 9] };
export const TOPES_OXIGENO = { flujo: 15, horas: 24, watts: 2000 } as const;
export const nuevo = (): Estado => ({ dias: 3, personas: 1, guaguas: 0, gatos: 0, perros: 0, toma: "", papilla: false, cond: {}, oxigeno: {}, tengo: {} });

const IDS: ReadonlySet<string> = new Set(CONDICIONES.flatMap(([, l]) => l.map(([id]) => id)));
const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const entre = (x: unknown, a: number, b: number, si: number) => (typeof x === "number" && Number.isInteger(x) ? Math.min(b, Math.max(a, x)) : si);

/** Lee lo guardado. Lo que no calza se descarta en vez de romper la página: pudo escribirlo una versión anterior. */
export function lee(texto: string | null): Estado {
    let o: Record<string, unknown>; try { o = objeto(JSON.parse(texto ?? "{}")); } catch { o = {}; }
    const e = nuevo(), ox = objeto(o.oxigeno);
    if (o.dias === 7 || o.dias === 14) e.dias = o.dias;
    for (const k of Object.keys(LIMITES) as Quien[]) e[k] = entre(o[k], ...LIMITES[k], e[k]);
    e.toma = TOMAS.find(([id]) => id === o.toma)?.[0] ?? ""; e.papilla = o.papilla === true;
    for (const [k, v] of Object.entries(objeto(o.cond))) if (IDS.has(k)) { const n = entre(v, 0, LIMITES.personas[1], 0); if (n) e.cond[k as Condicion] = n; }
    for (const k of Object.keys(TOPES_OXIGENO) as (keyof typeof TOPES_OXIGENO)[]) { const v = ox[k]; if (typeof v === "number" && v > 0 && v <= TOPES_OXIGENO[k]) e.oxigeno[k] = v; }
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
    const { flujo, horas, watts } = e.oxigeno;
    f.parametros = { ...(flujo && { flujo_lpm: flujo }), ...(horas && { horas_dia: horas }), ...(watts && { potencia_w: watts }) };
    return f;
}
/** Con lo anotado, la cuenta todavía no puede decir cuánta agua pide la guagua. */
export const faltaLaToma = (e: Estado) => e.guaguas > 0 && !e.toma;
