/** Cómo se dice lo que sale de la cuenta: horas, rumbos, alturas y el archivo para el calendario. */
import { enLugar, km, type Eclipse, type Lugar, type LunaVista, type SolVisto } from "./cuenta";

/** Los grupos con que se ordena la lista: las regiones de Chile de norte a sur y, después, los países vecinos. */
export const GRUPOS: readonly [codigo: number, nombre: string, corto?: string][] = [
    [15, "Arica y Parinacota"], [1, "Tarapacá"], [2, "Antofagasta"], [3, "Atacama"], [4, "Coquimbo"], [5, "Valparaíso"], [13, "Metropolitana"], [6, "O’Higgins"], [7, "Maule"], [16, "Ñuble"],
    [8, "Biobío"], [9, "La Araucanía"], [14, "Los Ríos"], [10, "Los Lagos"], [11, "Aysén"], [12, "Magallanes"], [101, "Argentina", "ar"], [102, "Uruguay", "uy"], [103, "Paraguay", "py"],
];
export const nombreGrupo = (g: number) => GRUPOS.find((x) => x[0] === g)![1];
export const enChile = (g: number) => g < 100;

/** Un lugar de la lista. `conSol`: de cada 10 días de comienzos de febrero, en cuántos se vio el Sol a la hora del eclipse. */
export type Fila = readonly [nombre: string, grupo: number, la: number, lo: number, conSol: number | null];
export interface Sitio { nombre: string; grupo: number | null; la: number; lo: number; conSol: number | null; clave: string; /** La zona de su reloj. Sin ella, la del equipo de quien mira. */ zona: string | undefined }

export const llano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").toLowerCase().trim();
const enRuta = (s: string) => llano(s).replace(/[^a-z0-9]+/g, "-");
/** El reloj de cada lugar. Aysén y Magallanes no cambian la hora en invierno. */
const ZONAS: Readonly<Record<number, string>> = { 11: "America/Punta_Arenas", 12: "America/Punta_Arenas", 101: "America/Argentina/Buenos_Aires", 102: "America/Montevideo", 103: "America/Asuncion" };
const zonaDe = (grupo: number, lo: number) => (lo < -100 ? "Pacific/Easter" : ZONAS[grupo] ?? "America/Santiago");
/** La lista con la clave que va en la dirección. Si dos países comparten un nombre, el de Chile se queda con el corto. */
export function abrir(filas: readonly Fila[]): Sitio[] {
    const usadas = new Set<string>();
    return filas.map(([nombre, grupo, la, lo, conSol]) => { let clave = enRuta(nombre); if (usadas.has(clave)) clave += `-${GRUPOS.find((x) => x[0] === grupo)?.[2] ?? grupo}`; usadas.add(clave); return { nombre, grupo, la, lo, conSol, clave, zona: zonaDe(grupo, lo) }; });
}

/** Armar un formato con zona es caro: se guarda cada uno. */
const formatos = new Map<string, Intl.DateTimeFormat>();
function formato(zona: string | undefined, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat { const k = `${zona}${JSON.stringify(o)}`; let f = formatos.get(k); if (!f) formatos.set(k, (f = new Intl.DateTimeFormat("es-CL", { ...o, timeZone: zona }))); return f; }
/** La hora del reloj de ese lugar, al minuto más cercano o con segundos. */
export function hora(ms: number, zona: string | undefined, segundos = false): string {
    const paso = segundos ? 1000 : 60_000;
    return formato(zona, { hour: "2-digit", minute: "2-digit", ...(segundos ? { second: "2-digit" } : {}), hourCycle: "h23" }).format(Math.round(ms / paso) * paso);
}
/** «sábado 6 de febrero de 2027», en el calendario de ese lugar. */
export const fechaLarga = (ms: number, zona: string | undefined) => formato(zona, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(ms).replace(",", "");
/** «6 feb 2027». */
export function fechaCorta(ms: number, zona: string | undefined): string { const p = formato(zona, { day: "numeric", month: "short", year: "numeric" }).formatToParts(ms), de = (t: string) => p.find((x) => x.type === t)!.value; return `${de("day")} ${de("month").replace(/\./g, "").slice(0, 3)} ${de("year")}`; }
/** Cuánto dura: «4 min 26 s», sin que se corte al final de un renglón. */
export function dura(ms: number): string { const s = Math.round(ms / 1000), m = Math.floor(s / 60); return [m ? `${m}\u00a0min` : "", s % 60 ? `${s % 60}\u00a0s` : ""].filter(Boolean).join("\u00a0"); }

const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];
export const rumbo = (azimut: number) => RUMBOS[Math.round(azimut / 45) % 8]!;
const CUANTOS = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
/** Un puño con el brazo estirado tapa unos 10 grados de cielo: sirve para medir la altura sin instrumentos. */
export function punos(altura: number): string { const m = Math.max(1, Math.round(altura / 5)), n = Math.floor(m / 2), medio = m % 2 === 1; return n ? `${CUANTOS[n]} puño${n > 1 ? "s" : ""}${medio ? " y medio" : ""}` : "medio puño"; }

/** «8 de cada 10». Con siete veranos medidos, la cifra no da para más detalle. */
export const deCadaDiez = (d: number) => `${Math.round(d)}\u00a0de\u00a0cada\u00a010`;

const enCalendario = (ms: number) => new Date(Math.round(ms / 60_000) * 60_000).toISOString().replace(/[-:]|\.\d+/g, "");
const escapa = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`);
/** Ninguna línea pasa de 75 octetos: lo que sigue va en otra que parte con un espacio (RFC 5545). */
function dobla(l: string): string {
    const partes: string[] = []; let a = "", n = 0;
    for (const c of l) { const o = new TextEncoder().encode(c).length; if (n + o > 74) { partes.push(a); a = " "; n = 1; } a += c; n += o; }
    return [...partes, a].join("\r\n");
}
export type Visto = SolVisto | LunaVista;
/** Lo que alcanza a verse, de principio a fin: si el astro sale o se pone a mitad, desde o hasta ahí. En la Luna cuenta desde que la sombra la muerde: antes casi no se nota. */
export function tramo(v: Visto): [desde: number, hasta: number] {
    const f = v.de === "luna" ? (v.fases.find((x) => x.fase === "parcial") ?? v.fases[0]!) : { desde: v.empieza, hasta: v.termina }, { sale, pone } = v;
    if (sale !== null && pone !== null && pone < sale) return v.mejor <= pone ? [f.desde, Math.min(pone, f.hasta)] : [Math.max(sale, f.desde), f.hasta];
    return [Math.max(sale ?? 0, f.desde), Math.min(pone ?? Infinity, f.hasta)];
}
export const cien = (x: number) => Math.round(x * 100);
/** Lo mismo, sin llegar nunca a 100 si no se tapa entero. */
export const porCien = (v: Visto) => (v.clase === "total" ? 100 : Math.min(99, cien(v.vista.tapado)));
/** Cuánto dura lo mejor: la sombra entera, el anillo o la Luna entera en la sombra. */
export function centro(v: Visto): { desde: number; hasta: number } | null { if (v.de === "sol") return v.centro; const f = v.clase === "total" ? v.fases.find((x) => x.fase === "total")! : null; return f && { desde: f.desde, hasta: f.hasta }; }
/** Lo que se ve, en pocas palabras, para una fila. */
export function resumen(v: Visto): string {
    const m = centro(v), largo = m ? dura(m.hasta - m.desde) : "";
    return v.de === "sol" ? (v.clase === "total" ? `El Sol entero, ${largo}` : v.clase === "anular" ? `Anillo de Sol, ${largo}` : `El Sol, ${porCien(v)}\u00a0%`) : v.clase === "total" ? "La Luna entera" : `La Luna, ${porCien(v)}\u00a0%`;
}
/** El lugar de la lista más cercano donde se ve la sombra entera o el anillo. */
export function masCercano<T extends Lugar>(e: Eclipse, desde: Lugar, lista: readonly T[]): { s: T; d: number } | null {
    if (e.de === "luna" || e.tipo === "parcial") return null; let mejor: { s: T; d: number } | null = null;
    for (const s of lista) { const d = km(desde, s); if ((!mejor || d < mejor.d) && enLugar(e, s)?.centro) mejor = { s, d }; }
    return mejor;
}

/** El eclipse como evento de calendario, con aviso media hora antes. */
export function calendario(s: Pick<Sitio, "nombre" | "clave" | "zona">, v: Visto, e: Eclipse, ahora: Date): string {
    const [parte, llega] = tramo(v), m = centro(v), que = v.de === "sol" ? "Eclipse de Sol" : "Eclipse de Luna", astro = v.de === "sol" ? "del Sol" : "de la Luna", h = (ms: number) => hora(ms, s.zona, true);
    const mas = m ? ` ${v.de === "sol" ? (v.clase === "total" ? "El Sol queda entero tapado" : "El anillo dura") : "La Luna queda entera en la sombra"} ${dura(m.hasta - m.desde)}, desde las ${h(m.desde)}.` : "";
    return [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//eclipse//ES", "BEGIN:VEVENT", `UID:eclipse-${e.clave.replaceAll("-", "")}-${s.clave || "aqui"}@devnico.cl`, `DTSTAMP:${enCalendario(ahora.getTime())}`,
        `DTSTART:${enCalendario(parte)}`, `DTEND:${enCalendario(llega)}`, `SUMMARY:${escapa(que)}`, `LOCATION:${escapa(s.nombre)}`,
        `DESCRIPTION:${escapa(`El máximo es a las ${hora(v.mejor, s.zona)}: se tapa el ${porCien(v)} % ${astro}.${mas}${v.de === "sol" ? " No lo mires sin lentes con la norma ISO 12312-2." : ""}`)}`,
        `URL:https://devnico.cl/eclipse#${enlace(e.clave, s.clave)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${que}`, "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
    ].map(dobla).join("\r\n");
}

/** Lo que va después del # de la dirección: «2064-08-12-santiago». El de febrero de 2027 va solo con el lugar, como en los enlaces que ya circulan. */
export const enlace = (eclipse: string, lugar: string) => (eclipse === "2027-02-06" && lugar ? lugar : [eclipse, lugar].filter(Boolean).join("-"));
export function delEnlace(t: string): { eclipse: string | null; lugar: string | null } {
    const m = /^(\d{4}-\d{2}-\d{2})(?:-(.+))?$/.exec(t); if (m) return { eclipse: m[1]!, lugar: m[2] ?? null };
    return { eclipse: t ? "2027-02-06" : null, lugar: t || null };
}
