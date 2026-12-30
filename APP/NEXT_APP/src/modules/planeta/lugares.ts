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
/** La ciudad o comuna más cercana, a `tope` kilómetros o menos. */
export function cercana(lista: Lista, lat: number, lon: number, tope = 25): { lugar: Lugar; d: number } | null {
    let mejor: Lista[number] | null = null, d = tope;
    for (const x of lista) { if (Math.abs(x[2] - lat) > 0.3) continue; const k = km(lat, lon, x[2], x[3]); if (k < d) { d = k; mejor = x; } }
    return mejor && { lugar: de(mejor), d };
}
/** El nombre de un punto: la ciudad o comuna si está a 25 km o menos; si no, sus coordenadas. */
export function nombreDe(lista: Lista, lat: number, lon: number): string {
    const c = cercana(lista, lat, lon);
    return c ? `${c.d > 5 ? "Cerca de " : ""}${c.lugar.nombre}` : escrito(lat, lon);
}
/** El centro de las fotos. Con «Mi ubicación» es la ciudad o comuna de al lado y no el punto de la persona, que sigue sin salir del equipo. */
export const centroDeFotos = (l: Lugar, lista: Lista | null): { lat: number; lon: number } => (l.cerca && lista && cercana(lista, ...l.cerca, 10)?.lugar) || l;
const grado = (x: number, mas: string, menos: string): string => `${Math.abs(x).toLocaleString("es-CL", { maximumFractionDigits: 1 })}° ${x < 0 ? menos : mas}`;
export const escrito = (lat: number, lon: number): string => `${grado(lat, "N", "S")}, ${grado(lon, "E", "O")}`;

/** La frontera del este: cada latitud con la longitud donde termina Chile. Sale del mapa de cambios, que está recortado en la frontera, con un error de hasta 15 km. Decide si van los avisos sobre datos chilenos y si se pregunta por el paisaje. */
const ESTE: readonly [number, number][] = [[-17.45, -69.44], [-18, -69.05], [-19, -68.76], [-19.25, -68.44], [-19.5, -68.4], [-20, -68.52], [-20.25, -68.66], [-20.5, -68.46], [-21.25, -68.17], [-22, -67.93], [-22.5, -67.83], [-22.75, -67.11], [-23, -66.99], [-24, -67.27], [-24.25, -67.56], [-24.5, -68.19], [-24.75, -68.48], [-25, -68.34], [-25.25, -68.37], [-26.25, -68.38], [-26.5, -68.49], [-26.75, -68.3], [-27, -68.26], [-27.25, -68.48], [-27.5, -68.88], [-28, -69.12], [-28.25, -69.3], [-29.25, -69.78], [-30.25, -69.8], [-30.5, -69.94], [-30.75, -70.24], [-31, -70.27], [-31.25, -70.36], [-31.5, -70.53], [-32, -70.2], [-33, -69.98], [-33.25, -69.77], [-33.5, -69.77], [-34.25, -69.79], [-35.5, -70.36], [-35.75, -70.31], [-36.25, -70.41], [-36.5, -70.67], [-36.75, -71.01], [-37.75, -71.12], [-38, -70.98], [-38.5, -70.82], [-38.75, -70.86], [-39, -71.31], [-39.75, -71.5], [-40.5, -71.68], [-42.25, -71.74], [-42.75, -72.09], [-43, -71.89], [-43.25, -71.73], [-43.5, -71.62], [-43.75, -71.58], [-44, -71.65], [-44.25, -71.78], [-44.5, -71.09], [-44.75, -71.19], [-45, -71.48], [-45.25, -71.32], [-45.5, -71.43], [-45.75, -71.67], [-46, -71.61], [-46.75, -71.64], [-47, -71.87], [-47.25, -71.85], [-47.75, -72.34], [-48.25, -72.22], [-48.5, -72.34], [-49, -72.69], [-49.25, -73.04], [-49.5, -73.04], [-49.75, -73.19], [-50, -73.43], [-50.25, -73.36], [-50.5, -72.35], [-50.75, -72.25], [-51.25, -72.25], [-51.5, -72.31], [-51.75, -71.95], [-52, -69.58], [-52.25, -68.41], [-52.5, -68.41], [-54.75, -68.59], [-55, -66.8], [-55.25, -66.42], [-55.5, -66.77], [-55.75, -66.78], [-56, -67.06]];
export function enChile(lat: number, lon: number): boolean {
    const i = ESTE.findIndex(([la]) => lat > la);
    // Las islas. Y Tacna, que queda al oeste de la línea pero al norte de Arica.
    if (lon < -76) return (lat < -26 && lat > -28 && lon > -110 && lon < -109) || (lat < -33 && lat > -34.5 && lon > -81);
    if (i < 1 || (lat > -18.3 && lon < -69.8)) return false;
    const [a, x] = ESTE[i - 1], [b, y] = ESTE[i];
    return lon <= x + ((y - x) * (lat - a)) / (b - a);
}
