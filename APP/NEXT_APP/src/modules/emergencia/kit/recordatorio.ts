/** El recordatorio para cambiar el agua, como archivo de calendario (RFC 5545): se guarda en el teléfono, sin cuenta ni correo. No dice nada de quienes viven en la casa. */
const dos = (n: number) => String(n).padStart(2, "0"), dia = (d: Date) => `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}`;
const texto = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`);
/** Ninguna línea pasa de 75 octetos: lo que sigue va en otra que parte con un espacio. */
function dobla(l: string): string {
    const partes: string[] = []; let a = "", n = 0;
    for (const c of l) { const o = new TextEncoder().encode(c).length; if (n + o > 74) { partes.push(a); a = " "; n = 1; } a += c; n += o; }
    return [...partes, a].join("\r\n");
}
/** El día 29, 30 y 31 no existen en todos los meses: el aviso cae el 28 y así se repite siempre. */
export const enSeisMeses = (hoy: Date) => new Date(hoy.getFullYear(), hoy.getMonth() + 6, Math.min(28, hoy.getDate()));
export function recordatorio(hoy: Date, url: string): string {
    const d = enSeisMeses(hoy), sigue = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    return [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//kit de emergencia//ES", "BEGIN:VEVENT", `UID:agua-${dia(d)}@devnico.cl`, `DTSTAMP:${hoy.toISOString().replace(/[-:]|\.\d+/g, "")}`,
        `DTSTART;VALUE=DATE:${dia(d)}`, `DTEND;VALUE=DATE:${dia(sigue)}`, "RRULE:FREQ=MONTHLY;INTERVAL=6", `SUMMARY:${texto("Cambiar el agua del kit de emergencia")}`,
        `DESCRIPTION:${texto("Vacía las botellas, lávalas y llénalas de nuevo. Mira también las fechas de la comida.")}`, `URL:${url}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${texto("Cambiar el agua del kit de emergencia")}`, "TRIGGER:PT10H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
    ].map(dobla).join("\r\n");
}
