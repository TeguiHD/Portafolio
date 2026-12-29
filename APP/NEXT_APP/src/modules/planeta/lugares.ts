/** Elegir un lugar escribiendo: comunas de Chile, ciudades del mundo o coordenadas. */
import { km } from "./lector/lector";

/** Sin `nombre`, se busca en la lista cuando llegue. `cerca`: el punto exacto de la persona, que no sale del equipo y solo sirve para el nombre. */
export interface Lugar { nombre: string; lat: number; lon: number; cerca?: [number, number] }
/** [nombre, país, latitud, longitud]. Primero las comunas; después las ciudades, de la más poblada a la menos. */
export type Lista = readonly (readonly [string, string, number, number])[];

const limpia = (t: string): string => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const etiqueta = ([n, pais]: Lista[number]): string => `${n}, ${pais}`;
const de = (x: Lista[number]): Lugar => ({ nombre: x[1] === "Chile" ? x[0] : etiqueta(x), lat: x[2], lon: x[3] });

export function busca(lista: Lista, texto: string, cuantos = 8): Lista[number][] {
    const q = limpia(texto);
    if (q.length < 2) return [];
    const vistos = new Set<string>(), empieza: Lista[number][] = [], contiene: Lista[number][] = [];
    for (const x of lista) {
        const t = limpia(etiqueta(x)), donde = t.startsWith(q) ? empieza : t.includes(` ${q}`) ? contiene : null;
        if (!donde || vistos.has(etiqueta(x))) continue;
        vistos.add(etiqueta(x)); donde.push(x);
    }
    // «Santiago» antes que «Santiago de Cuba»: el nombre exacto manda.
    const exacto = (x: Lista[number]) => (limpia(x[0]) === q ? 0 : 1);
    return [...empieza.sort((a, b) => exacto(a) - exacto(b)), ...contiene].slice(0, cuantos);
}
/** «-33.45, -70.67», «-33,45; -70,67» o «-33,45, -70,67». «-33,45» solo es media coordenada. Null si no son coordenadas del planeta. */
export function coordenadas(texto: string): { lat: number; lon: number } | null {
    const t = texto.trim().replace(/[−–]/g, "-"), m = /^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(t) ?? /^(-?\d{1,2}(?:,\d+)?)\s*[; ]\s*(-?\d{1,3}(?:,\d+)?)$/.exec(t) ?? /^(-?\d{1,2},\d+),\s+(-?\d{1,3},\d+)$/.exec(t);
    if (!m || /^-?\d+,\d+$/.test(t)) return null;
    const [lat, lon] = [m[1], m[2]].map((x) => Number(x.replace(",", ".")));
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
export function resuelve(lista: Lista, texto: string): Lugar | null {
    const p = coordenadas(texto);
    if (p) return { nombre: escrito(p.lat, p.lon), ...p };
    const x = busca(lista, texto, 1)[0];
    return x ? de(x) : null;
}
export const deEtiqueta = (lista: Lista, texto: string): Lugar | null => { const x = lista.find((y) => etiqueta(y) === texto); return x ? de(x) : null; };
/** El nombre de un punto: la ciudad o comuna si está a 25 km o menos; si no, sus coordenadas. */
export function nombreDe(lista: Lista, lat: number, lon: number): string {
    let mejor: Lista[number] | null = null, d = 25;
    for (const x of lista) { if (Math.abs(x[2] - lat) > 0.3) continue; const k = km(lat, lon, x[2], x[3]); if (k < d) { d = k; mejor = x; } }
    return mejor ? `${d > 5 ? "Cerca de " : ""}${de(mejor).nombre}` : escrito(lat, lon);
}
const grado = (x: number, mas: string, menos: string): string => `${Math.abs(x).toLocaleString("es-CL", { maximumFractionDigits: 1 })}° ${x < 0 ? menos : mas}`;
export const escrito = (lat: number, lon: number): string => `${grado(lat, "N", "S")}, ${grado(lon, "E", "O")}`;

/** La frontera del este, a grandes rasgos: cada latitud con la longitud donde termina Chile. Solo decide si van los avisos sobre datos chilenos. */
const ESTE: readonly [number, number][] = [[-17.4, -69.4], [-20, -68.3], [-22, -67.8], [-24, -67.2], [-26, -68.3], [-28, -69.2], [-30, -69.9], [-32, -70.2], [-34, -69.8], [-36, -70.4], [-38, -70.9], [-40, -71.7], [-44, -71.5], [-46.7, -71.6], [-48, -72.3], [-50, -73], [-51.5, -72.2], [-52.3, -68.5], [-56.2, -66.5]];
export function enChile(lat: number, lon: number): boolean {
    const i = ESTE.findIndex(([la]) => lat > la);
    // Las islas. Y Tacna, que queda al oeste de la línea pero al norte de Arica.
    if (lon < -76) return (lat < -26 && lat > -28 && lon > -110 && lon < -109) || (lat < -33 && lat > -34.5 && lon > -81);
    if (i < 1 || (lat > -18.3 && lon < -69.8)) return false;
    const [a, x] = ESTE[i - 1], [b, y] = ESTE[i];
    return lon <= x + ((y - x) * (lat - a)) / (b - a);
}
