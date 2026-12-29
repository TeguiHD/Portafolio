import type { Luz, Minuto } from "../tipos";
import { comunas } from "./datos";
import { aMinuto, desdeChile } from "./hora";
import { numero, objeto, pedirJson, texto, type Pedir } from "./red";

const RAIZ = "https://apps.sec.cl/INTONLINEv1/ClientesAfectados/";
const plano = (s: string) => s.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "");
/** Cómo escribe la SEC algunas comunas → código único territorial. «Sierra;rda» llega así, con el nombre roto. */
const OTROS: Record<string, number> = {
    sierrarda: 2203, sierragorda: 2203, punitagui: 4304, paiguano: 4105, calera: 5502, llaillay: 5703, llayllay: 5703, tiltil: 13303, mostazal: 6110, sanvicente: 6117, marchihue: 6204,
    treguaco: 16207, coihaique: 11101, aisen: 11201, puertoaisen: 11201, ohiggins: 11302, navarino: 12201,
};
const porNombre = new Map(comunas.lista.map((c) => [plano(c.n), c.c]));
export const codigoComuna = (nombre: string): number | null => porNombre.get(plano(nombre)) ?? OTROS[plano(nombre)] ?? null;

export interface CortesLuz { t: Minuto; total: number; /** El total de ayer a la misma hora, que viene en la misma respuesta. */ ayer: number | null; comunas: [number, number][]; sinUbicar: Luz["sinUbicar"] }

/** La lista de horas que trae la fuente: la última es la más nueva con datos, y así la lee también su propia página. */
export function ultimaHora(j: unknown) {
    if (!Array.isArray(j)) throw new Error("SEC: respuesta sin horas");
    let mejor: { t: number; pide: { anho: number; mes: number; dia: number; hora: number }; total: number } | null = null; const totales = new Map<number, number>();
    for (const x of j) {
        const o = objeto(x), [anho, mes, dia, hora, total] = ["anho", "mes", "dia", "hora", "clientes_afectados"].map((k) => numero(o[k]));
        if (anho == null || mes == null || dia == null || hora == null || total == null || anho < 2020 || anho > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31 || hora < 0 || hora > 23 || total < 0) continue;
        const t = desdeChile(anho, mes, dia, hora); totales.set(t, total); if (!mejor || t > mejor.t) mejor = { t, pide: { anho, mes, dia, hora }, total };
    }
    if (!mejor) throw new Error("SEC: ninguna hora reconocible");
    return { ...mejor, ayer: totales.get(mejor.t - 864e5) ?? null };
}
export function leerCortes(j: unknown, t: Minuto, totalNacional: number, ayer: number | null = null): CortesLuz {
    if (!Array.isArray(j)) throw new Error("SEC: respuesta sin comunas");
    const suma = new Map<number, number>(); let total = 0; const sin = { nombres: 0, clientes: 0 };
    for (const x of j) {
        const o = objeto(x), n = numero(o.CLIENTES_AFECTADOS), c = codigoComuna(texto(o.NOMBRE_COMUNA));
        if (n === null || n < 0) throw new Error("SEC: fila sin clientes");
        total += n; if (!n) continue;
        if (c === null) { sin.nombres++; sin.clientes += n; } else suma.set(c, (suma.get(c) ?? 0) + n);
    }
    // Las dos consultas cuentan lo mismo. Si una viene vacía y la otra no, falta algo: no se muestra «nadie sin luz».
    if (!total && totalNacional > 0) throw new Error("SEC: la hora todavía no trae comunas");
    return { t, total, ayer, comunas: [...suma].sort((a, b) => b[1] - a[1]), sinUbicar: sin };
}
export const pedirLuz = (p: Pedir) => async (): Promise<CortesLuz> => {
    const o = { maxBytes: 1_000_000 }, h = ultimaHora(await pedirJson(p, `${RAIZ}Get`, { ...o, json: {} }));
    return leerCortes(await pedirJson(p, `${RAIZ}GetPorFecha`, { ...o, json: h.pide }), aMinuto(h.t), h.total, h.ayer);
};
