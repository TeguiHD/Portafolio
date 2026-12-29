/**
 * Lo que se está viendo, en la dirección. Va detrás de «#»: el navegador no lo manda al servidor. (El pronóstico
 * del lugar sí se pide, por nodos de unos 25 km.)
 * Ejemplo: `/mapa#ver=lluvia&en=-33.45,-70.67&h=4`.
 */
import { INDICADORES, type Indicador } from "./filas";
import type { Fechas } from "./pasado";
import { DEL_MUNDO, esDeTiempo, type VerMundo } from "./planeta/filas";
import { aDia } from "./periodos";
import { esCapa, type Capa } from "./terreno";

/** «Todo»: lo último que pasó, de cualquier tipo. Es la vista de llegada. */
export type Ver = "todo" | Indicador;
export interface Vista { ver: Ver; en: { la: number; lo: number; /** Qué tan de cerca, si se miraba la calle. */ z?: number } | null; /** Pasos de tres horas desde ahora. */ paso: number; /** Null: se mira ahora. */ fechas: Fechas | null; fondo: Capa; /** Lo que se había tocado: su ficha va abierta. */ dato?: { la: number; lo: number } }

/** Desde este nivel se ven calles: el enlace guarda el acercamiento y un punto a un metro. */
export const DE_CERCA = 13;

/** Chile continental, las islas y la Antártica chilena, a grandes rasgos. */
const enRango = (la: number, lo: number) => Number.isFinite(la) && Number.isFinite(lo) && la <= -17 && la >= -90 && lo >= -110 && lo <= -53;

export function leeEnlace(hash: string): Vista {
    const q = new URLSearchParams(hash.replace(/^#/, "")), ver = q.get("ver") as Indicador, paso = Number(q.get("h")), z = Number(q.get("z")), p = leePunto(q.get("en") ?? ""), en = p && (p.tal ?? { la: p.la, lo: p.lo });
    return { ver: INDICADORES.includes(ver) ? ver : "todo", en: en && Number.isInteger(z) && z >= DE_CERCA && z <= 18 ? { ...en, z } : en, paso: Number.isInteger(paso) && paso > 0 && paso < 64 ? paso : 0, fechas: leeFechas(q), fondo: esCapa(q.get("fondo")) ? (q.get("fondo") as Capa) : "relieve", ...(leeDato(q) && { dato: leeDato(q)! }) };
}

const leeDato = (q: URLSearchParams) => { const p = leePunto(q.get("dato") ?? ""); return p && { la: p.la, lo: p.lo }; };
function leeFechas(q: URLSearchParams): Fechas | null {
    const de = q.get("de") ?? "", a = q.get("a") ?? "", x = aDia(de), y = aDia(a), contra = q.get("contra");
    return x !== null && y !== null && x <= y ? { de, a, contra: contra === "antes" || contra === "nada" ? contra : "anio" } : null;
}

export function escribeEnlace(v: Vista): string {
    const p = [v.ver === "todo" ? "" : `ver=${v.ver}`, v.en ? `en=${v.en.la.toFixed(v.en.z ? 5 : 4)},${v.en.lo.toFixed(v.en.z ? 5 : 4)}${v.en.z ? `&z=${v.en.z}` : ""}` : "", v.dato ? `dato=${v.dato.la.toFixed(3)},${v.dato.lo.toFixed(3)}` : "", v.paso ? `h=${v.paso}` : "", v.fechas ? `de=${v.fechas.de}&a=${v.fechas.a}${v.fechas.contra === "anio" ? "" : `&contra=${v.fechas.contra}`}` : "", v.fondo === "relieve" ? "" : `fondo=${v.fondo}`].filter(Boolean);
    return p.length ? `#${p.join("&")}` : "";
}

/**
 * Coordenadas como las copia la gente: «-33.4489, -70.6693», «-33,4489; -70,6693», «33.45 S 70.67 O», «33°26'56" S, 70°40'09" O».
 * De cualquier parte del mundo. Sin signo ni letra se dan vuelta si podrían ser de Chile, y `tal` guarda las que se escribieron: «18.94, 72.83» puede ser
 * el mar frente a Arica o Bombay, y eso lo decide quien sabe si ahí hay una comuna. Null si no son coordenadas.
 */
export function leePunto(texto: string): { la: number; lo: number; tal?: { la: number; lo: number } } | null {
    const t = texto.trim().toUpperCase().replace(/[−–]/g, "-"), grados = [...t.matchAll(/(-?\d{1,3})\s*°\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["”″]|''))?\s*([NSOWE])?/g)];
    let a: number, b: number, tal: { la: number; lo: number } | undefined;
    if (grados.length === 2) {
        const v = grados.map(([, g, m, s, l]) => { const x = Math.abs(Number(g)) + Number(m) / 60 + Number((s ?? "0").replace(",", ".")) / 3600; return l === "N" || l === "E" ? x : g!.startsWith("-") || l ? -x : x; });
        [a, b] = v as [number, number];
    } else {
        const m = /^(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NS])?\s*(?:[;,]\s*|\s+)(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([OWE])?$/.exec(t);
        if (!m) return null;
        a = Number(m[1]!.replace(",", ".")); b = Number(m[3]!.replace(",", "."));
        if (m[2] === "S") a = -Math.abs(a);
        if (m[4] === "O" || m[4] === "W") b = -Math.abs(b);
        // Sin signo ni letra, en Chile son sur y oeste.
        if (!m[2] && !m[4] && a > 0 && b > 0 && enRango(-a, -b)) { tal = { la: a, lo: b }; a = -a; b = -b; }
        // Lejos de Chile, dos números enteros sueltos pueden ser cualquier cosa.
        if (!enRango(a, b) && !(/[.,°]/.test(m[1]!) && /[.,°]/.test(m[3]!))) return null;
    }
    return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { la: a, lo: b, ...(tal && { tal }) } : null;
}

/**
 * «Todo el mundo» va aparte: `/mapa#mundo=sismos&en=35.68,139.69`. Los enlaces que no lo traen siguen siendo los de Chile.
 * Sin `z`, lo que haya cerca de ese punto; con `z`, ese punto exacto: `#mundo=graves&en=35.68120,139.76710&z=16`.
 * Un solo país: `#pais=AR&ver=fuego`.
 */
/** «Todo»: no hay ninguna línea abierta. */
export type VerMundoTodo = VerMundo | "todo";
export interface VistaMundo { ver: VerMundoTodo; /** Dos letras, si es un solo país. */ pais?: string; en: { la: number; lo: number; z?: number } | null; /** Pasos de tres horas desde ahora, en lo que se pronostica. */ paso?: number }
export function leeMundo(hash: string): VistaMundo | null {
    const q = new URLSearchParams(hash.replace(/^#/, "")), iso = /^[A-Z]{2}$/.exec(q.get("pais") ?? "")?.[0], ver = (iso ? (q.get("ver") ?? "") : q.get("mundo")) as VerMundo | null, m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(q.get("en") ?? "");
    if (ver === null) return null;
    const la = Number(m?.[1]), lo = Number(m?.[2]), z = Number(q.get("z")), paso = Number(q.get("h"));
    return {
        ver: DEL_MUNDO.includes(ver) ? ver : "todo", ...(iso && { pais: iso }), en: m && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? { la, lo, ...(Number.isInteger(z) && z >= 1 && z <= 18 && { z }) } : null,
        ...(esDeTiempo(ver) && Number.isInteger(paso) && paso > 0 && paso <= 16 && { paso }),
    };
}
export const escribeMundo = (v: VistaMundo): string => `#${v.pais ? `pais=${v.pais}${v.ver === "todo" ? "" : `&ver=${v.ver}`}` : `mundo=${v.ver}`}${v.en ? `&en=${escribePunto(v.en)}${v.en.z ? `&z=${v.en.z}` : ""}` : ""}${v.paso ? `&h=${v.paso}` : ""}`;
/** Con calles a la vista, hasta el metro; de lejos, el kilómetro basta. */
export const escribePunto = (p: { la: number; lo: number; z?: number }, separa = ","): string => { const d = (p.z ?? 0) >= DE_CERCA ? 5 : 2; return `${p.la.toFixed(d)}${separa}${p.lo.toFixed(d)}`; };
