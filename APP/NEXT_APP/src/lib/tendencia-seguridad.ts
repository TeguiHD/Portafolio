/**
 * Los tramos del gráfico de incidentes, en hora de Chile. El servidor corre en UTC: si los días se cortan con su
 * reloj, en el panel cada uno aparece con el nombre del día anterior. Aquí cada tramo es una clave de texto
 * («2026-12-24T14», «2026-12-24» o «2026-12») que la base y el navegador leen igual.
 */
export const RANGOS = ["24h", "7d", "30d", "365d"] as const;
export type RangoTendencia = (typeof RANGOS)[number];

export const rangoValido = (v: string | null | undefined): RangoTendencia => RANGOS.find((r) => r === v) ?? "24h";

/** Cómo escribe Postgres la clave de cada tramo (`to_char`). */
export const FORMATO: Record<RangoTendencia, string> = { "24h": 'YYYY-MM-DD"T"HH24', "7d": "YYYY-MM-DD", "30d": "YYYY-MM-DD", "365d": "YYYY-MM" };

const enChile = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
const HORA = 3_600_000;

/** Las claves del rango, de la más antigua a la actual, con los tramos sin incidentes incluidos. */
export function clavesDeTendencia(rango: RangoTendencia, ahora: Date): string[] {
    const clave = (d: Date) => { const p = Object.fromEntries(enChile.formatToParts(d).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}`; };
    // Al atrasar el reloj hay una hora que se repite: el Set la deja una sola vez.
    if (rango === "24h") return [...new Set(Array.from({ length: 24 }, (_, i) => clave(new Date(ahora.getTime() - (23 - i) * HORA))))];
    const [a, m, d] = clave(ahora).slice(0, 10).split("-").map(Number) as [number, number, number];
    if (rango === "365d") return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(a, m - 1 - (11 - i), 1)).toISOString().slice(0, 7));
    const dias = rango === "7d" ? 7 : 30;
    return Array.from({ length: dias }, (_, i) => new Date(Date.UTC(a, m - 1, d - (dias - 1 - i))).toISOString().slice(0, 10));
}

/** Dónde empieza un tramo, como hora de Chile sin zona («2026-12-24 14:00»), para que la base la convierta. */
export function inicioDeClave(clave: string): string {
    return `${clave.length === 7 ? `${clave}-01` : clave.slice(0, 10)} ${clave.slice(11) || "00"}:00`;
}

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CL", { ...o, timeZone: "UTC" });
const semana = f({ weekday: "short" }), dia = f({ weekday: "short", day: "numeric", month: "short" }), mes = f({ month: "short" }), mesLargo = f({ month: "long", year: "numeric" });
const fecha = (clave: string) => new Date(`${inicioDeClave(clave).replace(" ", "T")}:00Z`);

/** El rótulo bajo el eje: «14 h», «jue», «24/12» o «dic». */
export function rotuloCorto(clave: string, rango: RangoTendencia): string {
    if (rango === "24h") return `${Number(clave.slice(11))} h`;
    if (rango === "30d") return `${Number(clave.slice(8))}/${Number(clave.slice(5, 7))}`;
    return (rango === "7d" ? semana : mes).format(fecha(clave));
}

/** El mismo tramo dicho completo: «jue 24 dic, 14 h», «jue 24 dic» o «diciembre de 2026». */
export function rotuloLargo(clave: string, rango: RangoTendencia): string {
    if (rango === "365d") return mesLargo.format(fecha(clave));
    const d = dia.format(fecha(clave)).replace(",", "");
    return rango === "24h" ? `${d}, ${Number(clave.slice(11))} h` : d;
}
