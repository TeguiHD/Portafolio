const PARTES = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });

/** Fecha y hora de Chile continental en un instante. */
export function enChile(ms: number) {
    const p: Record<string, number> = {}; for (const { type, value } of PARTES.formatToParts(ms)) if (type !== "literal") p[type] = Number(value);
    return { anho: p.year!, mes: p.month!, dia: p.day!, hora: p.hour!, minuto: p.minute! };
}
/** Milisegundos de una fecha escrita en hora de Chile continental, con el horario de invierno o verano que rija ese día. */
export function desdeChile(anho: number, mes: number, dia: number, hora: number, minuto = 0): number {
    const como = Date.UTC(anho, mes - 1, dia, hora, minuto); let t = como;
    for (let i = 0; i < 2; i++) { const c = enChile(t); t += como - Date.UTC(c.anho, c.mes - 1, c.dia, c.hora, c.minuto); }
    return t;
}
export const aMinuto = (ms: number) => Math.floor(ms / 60_000);
