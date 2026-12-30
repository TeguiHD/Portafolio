/** Cómo se dice lo que sale de la cuenta: horas, rumbos, alturas y el archivo para el calendario. */
import type { Eclipse } from "./cuenta";

/** Los grupos con que se ordena la lista: las regiones de Chile de norte a sur y, después, los países vecinos. */
export const GRUPOS: readonly [codigo: number, nombre: string, corto?: string][] = [
    [15, "Arica y Parinacota"], [1, "Tarapacá"], [2, "Antofagasta"], [3, "Atacama"], [4, "Coquimbo"], [5, "Valparaíso"], [13, "Metropolitana"], [6, "O’Higgins"], [7, "Maule"], [16, "Ñuble"],
    [8, "Biobío"], [9, "La Araucanía"], [14, "Los Ríos"], [10, "Los Lagos"], [11, "Aysén"], [12, "Magallanes"], [101, "Argentina", "ar"], [102, "Uruguay", "uy"], [103, "Paraguay", "py"],
];
export const nombreGrupo = (g: number) => GRUPOS.find((x) => x[0] === g)![1];
export const enChile = (g: number) => g < 100;

/** Un lugar de la lista. `conSol`: de cada 10 días de comienzos de febrero, en cuántos se vio el Sol a la hora del eclipse. */
export type Fila = readonly [nombre: string, grupo: number, la: number, lo: number, conSol: number | null];
export interface Sitio { nombre: string; grupo: number | null; la: number; lo: number; conSol: number | null; clave: string; /** Horas que se le restan al tiempo universal. */ resta: number }

export const llano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").toLowerCase().trim();
const enRuta = (s: string) => llano(s).replace(/[^a-z0-9]+/g, "-");
/** En febrero todo Chile continental, Argentina, Uruguay y Paraguay van tres horas detrás del tiempo universal. Rapa Nui, cinco. */
const RESTA = 3, RAPA_NUI = 5;
/** La lista con la clave que va en la dirección. Si dos países comparten un nombre, el de Chile se queda con el corto. */
export function abrir(filas: readonly Fila[]): Sitio[] {
    const usadas = new Set<string>();
    return filas.map(([nombre, grupo, la, lo, conSol]) => { let clave = enRuta(nombre); if (usadas.has(clave)) clave += `-${GRUPOS.find((x) => x[0] === grupo)?.[2] ?? grupo}`; usadas.add(clave); return { nombre, grupo, la, lo, conSol, clave, resta: lo < -100 ? RAPA_NUI : RESTA }; });
}

const dos = (n: number) => String(n).padStart(2, "0");
/** La hora del reloj de ese lugar, al minuto más cercano o con segundos. */
export function hora(ms: number, resta: number, segundos = false): string {
    const paso = segundos ? 1000 : 60_000, d = new Date(Math.round(ms / paso) * paso - resta * 3_600_000);
    return `${dos(d.getUTCHours())}:${dos(d.getUTCMinutes())}${segundos ? `:${dos(d.getUTCSeconds())}` : ""}`;
}
/** Cuánto dura el anillo: «4 min 26 s», sin que se corte al final de un renglón. */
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
/** El eclipse como evento de calendario, con aviso media hora antes. */
export function calendario(s: Pick<Sitio, "nombre" | "clave" | "resta">, e: Eclipse, ahora: Date): string {
    const parte = e.sale ?? e.empieza, llega = e.pone ?? e.termina, maximo = `El máximo es a las ${hora(e.maximo, s.resta)}: se tapa el ${Math.round(e.vista.tapado * 100)} % del Sol.`;
    return [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//eclipse//ES", "BEGIN:VEVENT", `UID:eclipse-20270206-${s.clave}@devnico.cl`, `DTSTAMP:${enCalendario(ahora.getTime())}`,
        `DTSTART:${enCalendario(parte)}`, `DTEND:${enCalendario(llega)}`, `SUMMARY:${escapa("Eclipse de Sol")}`, `LOCATION:${escapa(s.nombre)}`,
        `DESCRIPTION:${escapa(`${maximo}${e.anillo ? ` El anillo dura ${dura(e.anillo.hasta - e.anillo.desde)}, desde las ${hora(e.anillo.desde, s.resta, true)}.` : ""} No lo mires sin lentes con la norma ISO 12312-2, tampoco durante el anillo.`)}`,
        `URL:https://devnico.cl/eclipse#${s.clave}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Eclipse de Sol", "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
    ].map(dobla).join("\r\n");
}
