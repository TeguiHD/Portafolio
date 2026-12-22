/**
 * Índice de Precios al Consumidor y reajustes. Los puntos son los del INE que publica el SII en su tabla mensual
 * (www.sii.cl/valores_y_fechas/utm/utmAAAA.htm), base 2023 = 100: empiezan en enero de 2024 porque la serie anterior usa
 * otra base y no se pueden dividir entre sí. El servidor agrega los meses nuevos solo (ipc.server.ts).
 */
/** Los puntos del mes y las tres variaciones que publica el INE: mensual, acumulada del año y de los últimos doce meses. */
export type MesIpc = readonly [puntos: number, mensual: number, acumulada: number, doce: number];
export type SerieIpc = Record<string, MesIpc>;

const TABLA: Record<number, MesIpc[]> = {
    2024: [[101.72, 0.7, 0.7, 3.8], [102.32, 0.6, 1.3, 4.5], [102.7, 0.4, 1.6, 3.7], [103.24, 0.5, 2.2, 4], [103.52, 0.3, 2.4, 4.1], [103.42, -0.1, 2.4, 4.2], [104.19, 0.7, 3.1, 4.6], [104.45, 0.3, 3.4, 4.7], [104.54, 0.1, 3.5, 4.1], [105.56, 1, 4.5, 4.7], [105.83, 0.2, 4.7, 4.2], [105.62, -0.2, 4.5, 4.5]],
    2025: [[106.74, 1.1, 1.1, 4.9], [107.16, 0.4, 1.5, 4.7], [107.7, 0.5, 2, 4.9], [107.91, 0.2, 2.2, 4.5], [108.12, 0.2, 2.4, 4.4], [107.68, -0.4, 1.9, 4.1], [108.62, 0.9, 2.8, 4.3], [108.66, 0, 2.9, 4], [109.14, 0.4, 3.3, 4.4], [109.19, 0, 3.4, 3.4], [109.47, 0.3, 3.7, 3.4], [109.26, -0.2, 3.5, 3.5]],
    2026: [[109.71, 0.4, 0.4, 2.8], [109.7, 0, 0.4, 2.4], [110.75, 1, 1.4, 2.8], [112.18, 1.3, 2.7, 4], [112.37, 0.2, 2.8, 3.9], [112.35, 0, 2.8, 4.3], [112.45, 0.1, 2.9, 3.5], [113.15, 0.6, 3.6, 4.1], [113.59, 0.4, 4, 4.1], [114.13, 0.5, 4.5, 4.5], [114.77, 0.6, 5, 4.8]],
};
/** La serie revisada el 22-12-2026. Si el SII no responde, se calcula con esta y la página dice hasta qué mes llega. */
export const IPC_REFERENCIA: SerieIpc = Object.fromEntries(Object.entries(TABLA).flatMap(([a, v]) => v.map((x, i) => [`${a}-${String(i + 1).padStart(2, "0")}`, x])));

export const ultimoMes = (s: SerieIpc) => Object.keys(s).sort().at(-1)!;
export function mesMas(mes: string, n: number): string {
    const [a, m] = mes.split("-").map(Number) as [number, number], t = a * 12 + m - 1 + n;
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/**
 * Variación en porcentaje desde el IPC de un mes hasta el de otro, con un decimal como la publica el INE. Si el par es de
 * los que el INE publica, va esa cifra: la calcula con más decimales que los del índice, y dividir los puntos da una décima
 * distinta en 6 de 80 casos (2024 a 2026).
 */
export function variacionIpc(serie: SerieIpc, desde: string, hasta: string): number | null {
    const a = serie[desde], b = serie[hasta];
    if (!a || !b || hasta < desde) return null;
    if (desde === hasta) return 0;
    if (desde === mesMas(hasta, -1)) return b[1];
    if (desde === `${Number(hasta.slice(0, 4)) - 1}-12`) return b[2];
    if (desde === mesMas(hasta, -12)) return b[3];
    return Math.round((b[0] / a[0] - 1) * 1000 + Number.EPSILON) / 10;
}
export const reajustar = (monto: number, porcentaje: number) => Math.round(Number((monto * (1 + porcentaje / 100)).toPrecision(15)));

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const numero = (t: string, forma: RegExp) => (forma.test(t) ? Number(t.replace(",", ".")) : null);
/** La tabla mensual del SII. Lo que no parece un índice de esta base se descarta: nada llega tal cual a la página. */
export function leerTablaSii(html: string, anio: number): SerieIpc {
    const serie: SerieIpc = {};
    for (const [, nombre, celdas] of html.matchAll(/<tr>\s*<th[^>]*>\s*([A-Za-z]{4,10})\s*<\/th>((?:\s*<td[^>]*>[^<]{0,24}<\/td>){6})/g)) {
        const mes = MESES.indexOf(nombre!), t = [...celdas!.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((c) => c[1]!.trim());
        const puntos = numero(t[2]!, /^\d{2,3},\d{1,2}$/), [m, a, d] = t.slice(3).map((x) => numero(x, /^-?\d{1,2},\d$/));
        if (mes < 0 || !puntos || puntos < 100 || puntos >= 200 || m == null || a == null || d == null) continue;
        serie[`${anio}-${String(mes + 1).padStart(2, "0")}`] = [puntos, m, a, d];
    }
    return serie;
}
