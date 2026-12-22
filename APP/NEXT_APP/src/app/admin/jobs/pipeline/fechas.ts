/** Fechas de una postulación en palabras. Puro, para probarlo sin navegador. */
const ZONA = "America/Santiago";
const diaDe = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);
const DIA = 86_400_000;

/** «hoy a las 15:30», «mañana a las 9:00», «jueves 24 de diciembre a las 11:00», o «era el lunes…» si ya pasó. */
export function cuandoEs(iso: string, ahora = new Date()): { texto: string; pasada: boolean; dias: number } {
    const d = new Date(iso), dias = Math.round((Date.parse(diaDe(d)) - Date.parse(diaDe(ahora))) / DIA);
    const hora = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, hour: "numeric", minute: "2-digit", hour12: false }).format(d).replace(/^0(\d)/, "$1");
    const fecha = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" }).format(d).replace(",", "");
    const pasada = d < ahora, cual = dias === 0 ? "hoy" : dias === 1 ? "mañana" : dias === -1 ? "ayer" : `el ${fecha}`;
    return { texto: `${pasada ? "era " : ""}${cual} a las ${hora}`, pasada, dias };
}

/** Cuánto creció la fila de postulantes desde la primera revisión. */
export function crecimiento(v: { count: number; at: string }[]): string | null {
    if (v.length < 2) return null;
    const a = v[0]!, b = v[v.length - 1]!, mas = b.count - a.count, dias = Math.round((Date.parse(b.at) - Date.parse(a.at)) / DIA);
    return mas <= 0 ? null : `${mas.toLocaleString("es-CL")} más ${dias < 1 ? "desde hoy" : dias === 1 ? "en un día" : `en ${dias} días`}`;
}

/** Días sin novedad desde el último cambio: pasada una semana y media conviene escribir. */
export const convieneInsistir = (estado: string, desde: string, ahora = Date.now()) => ["CV_SENT", "SCREENING", "TECH_TEST", "INTERVIEW"].includes(estado) && ahora - Date.parse(desde) > 10 * DIA;

/** Valor para un <input type="datetime-local"> en la hora del equipo. */
export function paraCampo(iso: string | null): string {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
