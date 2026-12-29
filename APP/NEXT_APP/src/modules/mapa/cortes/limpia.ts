/** Lo que llega de afuera es texto hostil: se limpia aquí y en ningún otro lado. */
import type { Punto } from "./tipos";

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", ordm: "º", deg: "°", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ndash: "–", mdash: "—", hellip: "…", iexcl: "¡", iquest: "¿" };
const letra = (n: number) => n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
export const entidades = (s: string) => s.replace(/&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([A-Za-z]{2,8}));/g, (e, d, h, n) => d ? letra(+d) : h ? letra(parseInt(h, 16)) : ENTIDADES[n] ?? e);

/** Una línea de texto plano, sin etiquetas, sin controles ni letras que cambian el sentido de lectura, y con tope. */
export function texto(x: unknown, tope = 160): string {
    if (typeof x !== "string" && typeof x !== "number") return "";
    // Lo que no cabe en veinte veces el tope no se mira: así un campo enorme no cuesta nada.
    let s = String(x).slice(0, tope * 20 + 2000);
    // Dos vueltas: hay fuentes que mandan «&lt;b&gt;». Lo que quede de un signo de etiqueta se borra.
    for (let i = 0; i < 2; i++) s = entidades(s.replace(/<(?:script|style)\b[\s\S]*?(?:<\/(?:script|style)\s*>|$)/gi, " ").replace(/<\/?[A-Za-z!?][^<>]*(?:>|$)/g, " "));
    s = s.replace(/[<>]/g, " ").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\s]+/gu, " ").trim();
    return s.length <= tope ? s : s.slice(0, tope).replace(/[\uD800-\uDBFF]$/, "").replace(/\s+\S{0,24}$/, "") + "…";
}
/** Para comparar: minúsculas, sin tildes ni signos. */
export const llano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Número escrito como se escribe un número. «12abc», «» y `null` no lo son. */
export const numero = (x: unknown): number | null => {
    if (typeof x === "number") return Number.isFinite(x) ? x : null;
    return typeof x === "string" && /^\s*[-+]?\d{1,15}(?:[.,]\d{1,20})?\s*$/.test(x) ? Number(x.replace(",", ".")) : null;
};
export const objeto = (x: unknown): Record<string, unknown> => x && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {};
export const lista = (x: unknown): unknown[] => Array.isArray(x) ? x : [];

export type Caja = readonly [oeste: number, sur: number, este: number, norte: number];
/** Coordenada dentro del territorio de la fuente. (0, 0) y otra proyección quedan fuera por la caja. */
export function lugar(lo: unknown, la: unknown, caja: Caja): Punto | null {
    const x = numero(lo), y = numero(la);
    return x === null || y === null || x < caja[0] || x > caja[2] || y < caja[1] || y > caja[3] ? null : [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
}
/** Una línea con a lo más `tope` vértices. Con uno solo malo se descarta entera: una línea a medias dibuja un camino que no existe. */
export function linea(xs: readonly (readonly [unknown, unknown])[], caja: Caja, tope = 200): Punto[] | null {
    if (!xs.length || xs.length > 20_000) return null;
    const p: Punto[] = []; for (const [lo, la] of xs) { const q = lugar(lo, la, caja); if (!q) return null; const u = p.at(-1); if (!u || u[0] !== q[0] || u[1] !== q[1]) p.push(q); }
    if (p.length <= tope) return p;
    const paso = (p.length - 1) / (tope - 1); return Array.from({ length: tope }, (_, i) => p[Math.round(i * paso)]!);
}

const AÑO0 = Date.UTC(1990, 0, 1) / 60_000, AÑO9 = Date.UTC(2100, 0, 1) / 60_000;
const minutos = (ms: number): number | null => { const m = Math.floor(ms / 60_000); return Number.isFinite(m) && m >= AÑO0 && m < AÑO9 ? m : null; };
/** Milisegundos desde 1970, como los da ArcGIS. */
export const deMs = (x: unknown): number | null => { const n = numero(x); return n === null || n <= 0 ? null : minutos(n); };
/** Pasa una hora de reloj de una zona a UTC. En la hora que se repite al cambiar de horario toma la primera. */
export function enZona(a: number, m: number, d: number, h: number, mi: number, zona: string): number | null {
    if (m < 1 || m > 12 || d < 1 || d > 31 || h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    const f = new Date(Date.UTC(a, m - 1, d, h, mi)); if (f.getUTCDate() !== d || f.getUTCFullYear() !== a) return null;
    const reloj = (ms: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(ms).map(x => [x.type, Number(x.value)])); return Date.UTC(p.year!, p.month! - 1, p.day, p.hour, p.minute); };
    let t = f.getTime(); for (let i = 0; i < 2; i++) t += f.getTime() - reloj(t);
    return minutos(t);
}
/** ISO 8601. Sin huso, hay que decir en qué zona está; si no se dice, no se adivina. */
export function iso(x: unknown, zona?: string): number | null {
    const m = typeof x === "string" && x.length < 45 ? /^\s*(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?)?\s*$/.exec(x) : null; if (!m) return null;
    const [a, me, d, h, mi] = [m[1], m[2], m[3], m[4] ?? 0, m[5] ?? 0].map(Number) as [number, number, number, number, number], z = m[6];
    if (!z) return zona ? enZona(a, me, d, h, mi, zona) : null;
    if (enZona(a, me, d, h, mi, "UTC") === null) return null;
    const des = z === "Z" ? 0 : (z[0] === "-" ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(-2)));
    return Math.abs(des) > 14 * 60 ? null : minutos(Date.UTC(a, me - 1, d, h, mi) - des * 60_000);
}
/** «28/12/2026 14:00», con el día primero. */
export function diaMes(x: unknown, zona: string): number | null {
    const m = typeof x === "string" ? /^\s*(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T,-]+(\d{1,2}):(\d\d)(?::\d\d)?)?\s*(?:h(?:rs?)?\.?)?\s*$/.exec(x) : null;
    return m ? enZona(+m[3]!, +m[2]!, +m[1]!, +(m[4] ?? 0), +(m[5] ?? 0), zona) : null;
}
const MESES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** La fecha de un RSS: «Mon, 28 Dec 2026 20:24:00 -0300». Con «EST» y parecidos no se adivina. */
export function rfc822(x: unknown): number | null {
    const m = typeof x === "string" ? /^\s*(?:[A-Za-z]{3},?\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})\s+(\d\d):(\d\d)(?::\d\d)?\s*(GMT|UTC|UT|Z|[+-]\d{4})\s*$/.exec(x) : null; if (!m) return null;
    const me = MESES.indexOf(m[2]!.toLowerCase()) + 1, z = m[6]!; if (!me) return null;
    return iso(`${m[3]}-${String(me).padStart(2, "0")}-${m[1]!.padStart(2, "0")}T${m[4]}:${m[5]}:00${/^[+-]/.test(z) ? `${z.slice(0, 3)}:${z.slice(3)}` : "Z"}`);
}
/** Dirección para un enlace: `https`, de un servidor de la lista, sin usuario ni puerto. */
export function enlace(x: unknown, hosts: readonly string[]): string | null {
    if (typeof x !== "string" || x.length > 600 || !/^https:\/\//i.test(x.trim())) return null;
    try { const u = new URL(x.trim()); return u.protocol === "https:" && !u.username && !u.password && !u.port && hosts.some(h => u.hostname === h || u.hostname.endsWith(`.${h}`)) ? u.href : null; } catch { return null; }
}
const RAD = Math.PI / 180;
export const kmEntre = (a: Punto, b: Punto) => { const x = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2; return 12742.02 * Math.asin(Math.min(1, Math.sqrt(x))); };
