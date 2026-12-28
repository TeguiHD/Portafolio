import type { Indicador, Indicadores } from "./indicadores";
import { mesMas } from "./ipc";

/**
 * Las tablas de la UF, la UTM y el dólar observado que publica el SII (sii.cl/valores_y_fechas), y cómo se juntan con
 * mindicador.cl. El SII es la fuente oficial, responde al tiro y trae la UF hasta el 9 del mes que viene, pero sube el dólar
 * con un día hábil de atraso y no trae el euro. mindicador.cl tiene los dos al día, y a ratos no responde.
 */
export type Valores = Partial<Omit<Indicadores, "fuente">>;
export interface Tablas { /** Por día, AAAA-MM-DD. */ uf: Map<string, number>; dolar: Map<string, number>; /** Por mes, AAAA-MM. */ utm: Map<string, number> }

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const CABEZA = new RegExp(MESES.map((m) => `<th>${m.slice(0, 3)}</th>`).join("\\s*"));
/** «41.654,38» → 41654.38. Lo que no tiene esa forma, o se sale del rango, se descarta: nada llega tal cual a la página. */
const numero = (t: string, [min, max]: readonly [number, number]) => { const v = /^\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?$/.test(t) ? Number(t.replaceAll(".", "").replace(",", ".")) : NaN; return v >= min && v <= max ? v : null; };
const dos = (n: number) => String(n).padStart(2, "0");

/** La tabla con un renglón por día y una columna por mes (UF y dólar). */
export function leerDias(html: string, anio: number, rango: readonly [number, number]): Map<string, number> {
    const sale = new Map<string, number>(), de = html.indexOf('id="table_export"'), a = html.indexOf("</table>", de), t = de < 0 || a < 0 ? "" : html.slice(de, a);
    if (!CABEZA.test(t)) return sale;
    for (const [, dia, celdas] of t.matchAll(/<th[^>]{0,80}>(\d{1,2})<\/th>((?:\s*<td[^>]{0,80}>[^<]{0,24}<\/td>){12})/g))
        [...celdas!.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].forEach(([, c], m) => { const v = numero(c!.trim(), rango), n = Number(dia); if (v !== null && n >= 1 && n <= new Date(Date.UTC(anio, m + 1, 0)).getUTCDate()) sale.set(`${anio}-${dos(m + 1)}-${dos(n)}`, v); });
    return sale;
}

/** La tabla con un renglón por mes: la UTM es la primera cifra. */
export function leerUtm(html: string, anio: number): Map<string, number> {
    const sale = new Map<string, number>();
    for (const [, mes, c] of html.matchAll(/<th>([A-Za-z]{4,10})<\/th>\s*<td[^>]{0,80}>([^<]{0,24})<\/td>/g)) { const m = MESES.indexOf(mes!), v = numero(c!.trim(), [40_000, 200_000]); if (m >= 0 && v !== null) sale.set(`${anio}-${dos(m + 1)}`, v); }
    return sale;
}

const DIA = 86_400_000;
/** Lo que sirve hoy. La UF tiene que ser la del día; el dólar, el último publicado, si no es de hace más de una semana. */
export function deLasTablas(t: Tablas, hoy: string): Valores {
    const mes = hoy.slice(0, 7), pasado = mesMas(mes, -1), de = (tabla: Map<string, number>, fecha: string): Indicador | undefined => { const valor = tabla.get(fecha); return valor === undefined ? undefined : { valor, fecha }; };
    const fin = (m: string) => { const [a, n] = m.split("-").map(Number) as [number, number]; return `${m}-${dos(new Date(Date.UTC(a, n, 0)).getUTCDate())}`; };
    const utm = t.utm.get(mes), dia = [...t.dolar.keys()].filter((f) => f <= hoy).sort().at(-1);
    return {
        uf: de(t.uf, hoy), utm: utm === undefined ? undefined : { valor: utm, fecha: `${mes}-01` }, dolar: dia && Date.parse(hoy) - Date.parse(dia) <= 7 * DIA ? de(t.dolar, dia) : undefined,
        ufFinDeMes: de(t.uf, fin(mes)), ufMesPasado: de(t.uf, fin(pasado)),
    };
}

/** Cuántos días atrás puede ser cada valor: la UF cambia a diario; el dólar y el euro no se publican en feriados ni fines de semana. */
const DIAS = { uf: 3, utm: 40, dolar: 7, euro: 7 };
/** De cada valor, el más reciente que no sea de mañana ni viejo; a igual fecha, el del SII. null si entre las dos falta la UF, la UTM o el dólar. */
export function juntar(sii: Valores | null, otra: Valores | null, hoy: string): Indicadores | null {
    const usadas = new Set<string>();
    const elige = (k: "uf" | "utm" | "dolar" | "euro") => {
        const [a, b] = [sii?.[k], otra?.[k]].map((x) => (x && x.fecha <= hoy && Date.parse(hoy) - Date.parse(x.fecha) <= DIAS[k] * DIA ? x : undefined)), gana = !b || (a && a.fecha >= b.fecha) ? a : b;
        if (gana) usadas.add(gana === a ? "SII" : "mindicador.cl"); return gana;
    };
    const uf = elige("uf"), utm = elige("utm"), dolar = elige("dolar"), euro = elige("euro"); if (!uf || !utm || !dolar) return null;
    const nombres = ["SII", "mindicador.cl"].filter((n) => usadas.has(n)).join(" y ");
    return {
        uf, utm, dolar, ...(euro ? { euro } : {}), ...(sii?.ufFinDeMes ? { ufFinDeMes: sii.ufFinDeMes } : {}), ...(sii?.ufMesPasado ? { ufMesPasado: sii.ufMesPasado } : {}),
        fuente: `${nombres}, con los valores del Banco Central de Chile${usadas.has("SII") ? "" : " y el SII"}`,
    };
}
