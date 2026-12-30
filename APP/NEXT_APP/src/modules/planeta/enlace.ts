/** Lo que se está viendo, en la dirección, detrás de «#»: el navegador no lo manda al servidor. `/planeta#en=-33.45,-70.67&antes=1971-1990&despues=2006-2025` */
import type { Periodo } from "./lector/lector";
import { PRIMERO, type Id } from "./tiras";

/** null: todo el planeta. */
export interface Vista { en: { lat: number; lon: number } | null; antes: Periodo; despues: Periodo; /** La línea abierta; null si están todas cerradas. */ ver: Id | null }
/** Cómo se llama el lugar con que abre la página. */
export const NOMBRE_INICIO = "Santiago";
export const INICIO: Vista = { en: { lat: -33.45, lon: -70.67 }, antes: { de: 1971, a: 1990 }, despues: { de: 2006, a: 2025 }, ver: "temperatura" };
const VER: readonly string[] = ["paisaje", "temperatura", "lluvia", "sismos", "pozos", "agua", "fuego"] satisfies Id[];

function epoca(t: string | null, cierre: number): Periodo | null {
    const m = /^(\d{4})-(\d{4})$/.exec(t ?? ""), de = Number(m?.[1]), a = Number(m?.[2]);
    return m && de >= PRIMERO && a <= cierre && a - de >= 4 && a - de < 50 ? { de, a } : null;
}
/** «#contenido», el salto para el teclado, no es una vista: no debe borrar lo elegido. */
export const traeVista = (hash: string): boolean => hash.length < 2 || /[#&](en|antes|despues|ver)=/.test(hash);
export function leeEnlace(hash: string, cierre: number): Vista {
    const q = new URLSearchParams(hash.replace(/^#/, "")), m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(q.get("en") ?? ""), lat = Number(m?.[1]), lon = Number(m?.[2]);
    const antes = epoca(q.get("antes"), cierre), despues = epoca(q.get("despues"), cierre), ver = q.get("ver"), bien = antes && despues && antes.a < despues.de;
    return { en: q.get("en") === "planeta" ? null : m && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : INICIO.en, antes: bien ? antes : INICIO.antes, despues: bien ? despues : INICIO.despues, ver: ver === "nada" ? null : ver && VER.includes(ver) ? (ver as Id) : INICIO.ver };
}
export function escribeEnlace(v: Vista): string {
    const p = `en=${v.en ? `${+v.en.lat.toFixed(2)},${+v.en.lon.toFixed(2)}` : "planeta"}&antes=${v.antes.de}-${v.antes.a}&despues=${v.despues.de}-${v.despues.a}${v.ver === INICIO.ver ? "" : `&ver=${v.ver ?? "nada"}`}`;
    return p === "en=-33.45,-70.67&antes=1971-1990&despues=2006-2025" ? "" : `#${p}`;
}
