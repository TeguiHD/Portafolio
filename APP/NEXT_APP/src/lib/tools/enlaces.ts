/**
 * Enlaces que abren una app con todo escrito: WhatsApp, correo, calendario y cómo llegar. Sin intermediarios: cada uno
 * es la dirección oficial de su servicio.
 */

/** Espacios, guiones, puntos y paréntesis no cuentan. */
const soloNumero = (t: string) => t.replace(/[\s\-().]/g, "");
export const telefonoValido = (t: string): boolean => /^\+?\d{6,20}$/.test(soloNumero(t));

/** wa.me exige el código de país. Un celular chileno escrito sin él (9 dígitos que empiezan con 9) recibe el 56. */
export function numeroWhatsApp(telefono: string): string {
    const n = soloNumero(telefono);
    if (n.startsWith("+")) return n.slice(1);
    if (n.startsWith("00")) return n.slice(2); // «00» es el prefijo internacional al marcar (0056 9…)
    return /^9\d{8}$/.test(n) ? `56${n}` : n;
}

/** Los saltos de línea se conservan donde sirven (mensaje, cuerpo); en asuntos y títulos pasan a espacios. */
const codificar = (t: string, conSaltos = false) => encodeURIComponent(conSaltos ? t.replace(/\r\n?/g, "\n") : t.replace(/[\r\n]+/g, " "));

/** Sin número, WhatsApp pregunta a quién mandarlo: sirve de botón «Compartir». */
export function enlaceWhatsApp(telefono: string, mensaje: string): string | null {
    const conNumero = telefono.trim() !== "";
    if (conNumero ? !telefonoValido(telefono) : !mensaje.trim()) return null;
    return `https://wa.me/${conNumero ? numeroWhatsApp(telefono) : ""}${mensaje.trim() ? `?text=${codificar(mensaje, true)}` : ""}`;
}

export type TramoWhatsApp = { texto: string; estilo?: "negrita" | "cursiva" | "tachado" | "codigo" };
const MARCAS = { "*": "negrita", _: "cursiva", "~": "tachado", "`": "codigo" } as const;
/** *negrita*, _cursiva_, ~tachado~ y `código`, como los muestra WhatsApp: pegados a la palabra y en la misma línea. */
export function tramosWhatsApp(mensaje: string): TramoWhatsApp[] {
    const tramos: TramoWhatsApp[] = [], re = /(?<![\p{L}\p{N}])([*_~`])(?!\s)([^\n]*?[^\s])\1(?![\p{L}\p{N}])/gu;
    let fin = 0;
    for (const m of mensaje.matchAll(re)) {
        if (m.index > fin) tramos.push({ texto: mensaje.slice(fin, m.index) });
        tramos.push({ texto: m[2]!, estilo: MARCAS[m[1] as keyof typeof MARCAS] });
        fin = m.index + m[0].length;
    }
    if (fin < mensaje.length) tramos.push({ texto: mensaje.slice(fin) });
    return tramos;
}

const CORREO = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
/** Uno o varios correos separados por coma, punto y coma o espacio. Null si alguno está mal escrito. */
export function leerCorreos(texto: string): string[] | null {
    const partes = texto.split(/[\s,;]+/).filter(Boolean);
    return partes.every((c) => CORREO.test(c)) ? partes : null;
}
export interface Correo { para: string; copia: string; asunto: string; cuerpo: string }
export function enlaceCorreo({ para, copia, asunto, cuerpo }: Correo): string | null {
    const a = leerCorreos(para), cc = leerCorreos(copia);
    if (!a?.length || !cc) return null;
    // «@» sin codificar: algunos clientes de correo no entienden «%40» en el destinatario. Los saltos van como CRLF (RFC 6068 §5).
    const direcciones = (l: string[]) => l.map((c) => encodeURIComponent(c).replace(/%40/g, "@")).join(",");
    const params = [cc.length ? `cc=${direcciones(cc)}` : "", asunto.trim() ? `subject=${codificar(asunto)}` : "", cuerpo.trim() ? `body=${encodeURIComponent(cuerpo.replace(/\r\n?|\n/g, "\r\n"))}` : ""].filter(Boolean);
    return `mailto:${direcciones(a)}${params.length ? `?${params.join("&")}` : ""}`;
}

/* ---------- Calendario ---------- */

/** Sin hora de inicio es de día completo; sin término dura una hora; si termina antes de empezar, es al día siguiente. */
export interface Horario { todoElDia: boolean; inicio: Date; fin: Date; alDiaSiguiente: boolean }
export function horarioEvento(fecha: string, hora: string, horaFin: string): Horario | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
    if (!m) return null;
    const a = Number(m[1]), mes = Number(m[2]) - 1, d = Number(m[3]);
    if (!hora) return { todoElDia: true, inicio: new Date(a, mes, d), fin: new Date(a, mes, d + 1), alDiaSiguiente: false };
    const [h = 0, min = 0] = hora.split(":").map(Number), inicio = new Date(a, mes, d, h, min);
    if (Number.isNaN(inicio.getTime())) return null;
    if (!horaFin) return { todoElDia: false, inicio, fin: new Date(inicio.getTime() + 3_600_000), alDiaSiguiente: false };
    const [hf = 0, mf = 0] = horaFin.split(":").map(Number), fin = new Date(a, mes, d, hf, mf);
    return fin > inicio ? { todoElDia: false, inicio, fin, alDiaSiguiente: false } : { todoElDia: false, inicio, fin: new Date(a, mes, d + 1, hf, mf), alDiaSiguiente: true };
}

export type Repetir = "" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export interface Evento { titulo: string; fecha: string; hora: string; horaFin: string; lugar: string; descripcion: string; repetir: Repetir }

const dos = (n: number) => String(n).padStart(2, "0");
/** «20261120T173000Z»: en UTC, así cada calendario la muestra en la zona de quien abre el enlace. */
const utcCompacta = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const utcIso = (d: Date) => d.toISOString().replace(/\.\d{3}/, "");
const diaCompacto = (d: Date) => `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}`;
const diaIso = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** Texto de un campo iCalendar (RFC 5545 §3.3.11). */
const textoIcs = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n?|\n/g, "\\n");
/** Líneas de más de 75 octetos se pliegan con CRLF + espacio (RFC 5545 §3.1). */
function plegar(linea: string): string {
    const largo = (t: string) => new TextEncoder().encode(t).length;
    if (largo(linea) <= 75) return linea;
    const partes: string[] = []; let actual = "";
    for (const c of linea) {
        if (largo(actual + c) > (partes.length ? 74 : 75)) { partes.push(actual); actual = ""; }
        actual += c;
    }
    return [...partes, actual].join("\r\n ");
}

export function enlacesEvento(e: Evento, uid: string, ahora = new Date()): { google: string; outlook: string; ics: string } | null {
    const h = e.titulo.trim() ? horarioEvento(e.fecha, e.hora, e.horaFin) : null;
    if (!h) return null;
    const titulo = codificar(e.titulo.trim()), lugar = codificar(e.lugar.trim()), detalle = codificar(e.descripcion.trim(), true);
    const regla = e.repetir ? `RRULE:FREQ=${e.repetir}` : "";
    const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${h.todoElDia ? `${diaCompacto(h.inicio)}/${diaCompacto(h.fin)}` : `${utcCompacta(h.inicio)}/${utcCompacta(h.fin)}`}`
        + (lugar ? `&location=${lugar}` : "") + (detalle ? `&details=${detalle}` : "") + (regla ? `&recur=${encodeURIComponent(regla)}` : "");
    const outlook = `https://outlook.live.com/calendar/0/deeplink/compose?subject=${titulo}&${h.todoElDia ? `startdt=${diaIso(h.inicio)}&enddt=${diaIso(h.fin)}&allday=true` : `startdt=${utcIso(h.inicio)}&enddt=${utcIso(h.fin)}`}`
        + (lugar ? `&location=${lugar}` : "") + (detalle ? `&body=${detalle}` : "");
    const ics = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//Generador de links//ES", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
        `UID:${uid}@devnico.cl`, `DTSTAMP:${utcCompacta(ahora)}`, // obligatorios: sin ellos varios calendarios rechazan o duplican el evento
        ...(h.todoElDia ? [`DTSTART;VALUE=DATE:${diaCompacto(h.inicio)}`, `DTEND;VALUE=DATE:${diaCompacto(h.fin)}`] : [`DTSTART:${utcCompacta(h.inicio)}`, `DTEND:${utcCompacta(h.fin)}`]),
        ...(regla ? [regla] : []), `SUMMARY:${textoIcs(e.titulo.trim())}`,
        ...(e.lugar.trim() ? [`LOCATION:${textoIcs(e.lugar.trim())}`] : []), ...(e.descripcion.trim() ? [`DESCRIPTION:${textoIcs(e.descripcion.trim())}`] : []),
        "END:VEVENT", "END:VCALENDAR",
    ].map(plegar).join("\r\n") + "\r\n";
    return { google, outlook, ics };
}

/* ---------- Cómo llegar ---------- */

/** Una dirección, el nombre de un lugar o unas coordenadas. */
export function enlacesMapa(destino: string): { google: string; waze: string; apple: string } | null {
    const d = destino.trim().replace(/\s+/g, " ");
    if (d.length < 3) return null;
    const m = /^(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(d);
    const c = m && Math.abs(Number(m[1])) <= 90 && Math.abs(Number(m[2])) <= 180 ? `${m[1]},${m[2]}` : null, q = encodeURIComponent(c ?? d);
    return {
        google: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
        waze: `https://waze.com/ul?${c ? `ll=${q}` : `q=${q}`}&navigate=yes`,
        apple: `https://maps.apple.com/?daddr=${q}`,
    };
}

/** El enlace como botón para pegar en una página. */
export function botonHtml(enlace: string, texto: string): string {
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const otra = enlace.startsWith("http") ? ' target="_blank" rel="noopener"' : "";
    return `<a href="${esc(enlace)}"${otra} style="display:inline-block;padding:12px 20px;border-radius:8px;background:#0f766e;color:#fff;font:600 16px system-ui;text-decoration:none">${esc(texto)}</a>`;
}
