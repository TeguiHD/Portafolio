import { azarCon, barajar, semillaDe } from "../comun/azar";

/** Comuna: adivinar una comuna de Chile por su silueta. Cada intento dice a cuántos kilómetros quedó y hacia dónde hay que ir. Sin DOM. */
export interface Comuna {
    /** Código único territorial, nombre, región (1 a 16), provincia, habitantes (censo 2017) y superficie en km². */
    c: string; n: string; r: number; p: string; g: number; a: number;
    /** Centro (longitud, latitud), esquina de arriba a la izquierda, km del lado mayor y los anillos como pasos en una cuadrícula de 1.000. */
    x: number; y: number; o: [number, number]; k: number; s: number[][];
}
export interface Datos { regiones: string[]; comunas: Comuna[] }
export const INTENTOS = 6;
export type Modo = "dia" | "faciles" | "todas";

const RAD = Math.PI / 180;
export function kilometros(a: Comuna, b: Comuna) {
    const dy = (b.y - a.y) * RAD, dx = (b.x - a.x) * RAD, h = Math.sin(dy / 2) ** 2 + Math.cos(a.y * RAD) * Math.cos(b.y * RAD) * Math.sin(dx / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
}
/** Hacia dónde está b mirando desde a, en grados: 0 es el norte y 90 el este (hacia la cordillera). */
export function rumbo(a: Comuna, b: Comuna) {
    const dx = (b.x - a.x) * RAD, y = Math.sin(dx) * Math.cos(b.y * RAD), x = Math.cos(a.y * RAD) * Math.sin(b.y * RAD) - Math.sin(a.y * RAD) * Math.cos(b.y * RAD) * Math.cos(dx);
    return (Math.atan2(y, x) / RAD + 360) % 360;
}
const PUNTOS = ["al norte", "al noreste", "al este", "al sureste", "al sur", "al suroeste", "al oeste", "al noroeste"];
export const hacia = (grados: number) => PUNTOS[Math.round(grados / 45) % 8]!;
/** «región del Maule», «región Metropolitana», «región de Ñuble». */
export const region = (n: string) => (n === "Metropolitana" ? `región ${n}` : `región ${/^(Maule|Biobío)$/.test(n) ? "del" : "de"} ${n}`);
/** De 0 (la otra punta del país) a 1 (ahí mismo). En escala logarítmica: acercarse de 40 a 10 km se nota tanto como de 1.000 a 300. */
export const cercania = (km: number) => Math.max(0, 1 - Math.log1p(km / 8) / Math.log1p(4300 / 8));

export const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
/** Primero las que parten igual, después las que lo tienen al comienzo de otra palabra («maipo» → Isla de Maipo) y al final el resto. */
export function buscar(lista: Comuna[], texto: string, tope = 7): Comuna[] {
    const q = plano(texto); if (!q) return [];
    return lista.map((c) => { const n = plano(c.n), i = n.indexOf(q); return { c, v: i < 0 ? 9 : i === 0 ? (n === q ? 0 : 1) : n[i - 1] === " " ? 2 : 3 }; }).filter((o) => o.v < 9).sort((a, b) => a.v - b.v || a.c.n.localeCompare(b.c.n, "es")).slice(0, tope).map((o) => o.c);
}

export const faciles = (lista: Comuna[]) => lista.filter((c) => c.g >= 90_000);
/** El número de días desde el 1 de enero de 2027 decide la del día sobre una baraja fija: no se repite ninguna hasta que salen las 345. */
export function delDia(lista: Comuna[], fecha: string): Comuna {
    const dias = Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.UTC(2027, 0, 1)) / 86_400_000), n = lista.length, orden = barajar(lista.map((_, i) => i), azarCon(semillaDe("comuna del día")));
    return lista[orden[((dias % n) + n) % n]!]!;
}

/** El trazo de la silueta en su cuadrícula. Con `lugar`, en km dentro de un mapa común con las vecinas. */
export function trazo(c: Comuna, lugar?: { x0: number; y0: number; lat: number }): string {
    const e = lugar ? c.k / 1000 : 1, giro = lugar ? Math.cos(lugar.lat * RAD) / Math.cos(c.y * RAD) : 1, ox = lugar ? (c.o[0] - lugar.x0) * 111.32 * Math.cos(lugar.lat * RAD) : 0, oy = lugar ? (lugar.y0 - c.o[1]) * 110.57 : 0;
    return c.s.map((s) => { let x = 0, y = 0, d = ""; for (let i = 0; i < s.length; i += 2) { x += s[i]!; y += s[i + 1]!; d += `${i ? "L" : "M"}${+(ox + x * e * giro).toFixed(2)} ${+(oy + y * e).toFixed(2)}`; } return `${d}Z`; }).join("");
}
/** Ancho y alto de la silueta en la cuadrícula. */
export function caja(c: Comuna): [number, number] {
    let w = 0, h = 0; for (const s of c.s) { let x = 0, y = 0; for (let i = 0; i < s.length; i += 2) { x += s[i]!; y += s[i + 1]!; w = Math.max(w, x); h = Math.max(h, y); } }
    return [w, h];
}
/** La región completa alrededor de la comuna, sin las islas lejanas (Rapa Nui no cabe en el mapa de Valparaíso). */
export function mapaRegion(datos: Datos, c: Comuna) {
    const v = datos.comunas.filter((o) => o.r === c.r && (o === c || kilometros(o, c) < 520)), lat = c.y, km = 111.32 * Math.cos(lat * RAD);
    const x0 = Math.min(...v.map((o) => o.o[0])), y0 = Math.max(...v.map((o) => o.o[1])), lugar = { x0, y0, lat };
    let w = 0, h = 0; const comunas = v.map((o) => { const [cw, ch] = caja(o); w = Math.max(w, (o.o[0] - x0) * km + (cw * o.k) / 1000); h = Math.max(h, (y0 - o.o[1]) * 110.57 + (ch * o.k) / 1000); return { c: o, d: trazo(o, lugar), x: (o.x - x0) * km, y: (y0 - o.y) * 110.57 }; });
    return { w, h, comunas };
}

export interface Cuentas { jugadas: number; ganadas: number; racha: number; mejor: number; ultima: string | null; reparto: number[] }
export const VACIAS: Cuentas = { jugadas: 0, ganadas: 0, racha: 0, mejor: 0, ultima: null, reparto: [0, 0, 0, 0, 0, 0] };
/** Anota el resultado del día, una sola vez por fecha. La racha sigue solo si ayer también se acertó. */
export function anotar(c: Cuentas, fecha: string, intentos: number, gano: boolean): Cuentas {
    if (c.ultima === fecha) return c;
    const ayer = new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10), racha = gano ? (c.ultima === ayer ? c.racha : 0) + 1 : 0;
    return { jugadas: c.jugadas + 1, ganadas: c.ganadas + (gano ? 1 : 0), racha, mejor: Math.max(c.mejor, racha), ultima: fecha, reparto: c.reparto.map((n, i) => n + (gano && i === intentos - 1 ? 1 : 0)) };
}
const FLECHAS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
export function compartir(fecha: string, meta: Comuna, intentos: Comuna[]): string {
    const gano = intentos.at(-1)?.c === meta.c, [a, m, d] = fecha.split("-");
    return [`Comuna del ${d}-${m}-${a}: ${gano ? intentos.length : "no la encontré, en"} ${gano ? "de " : ""}${INTENTOS}`, ...intentos.map((c) => (c.c === meta.c ? "Ahí está" : `${FLECHAS[Math.round(rumbo(c, meta) / 45) % 8]} ${Math.round(kilometros(c, meta)).toLocaleString("es-CL")} km`)), "https://devnico.cl/juegos/comuna"].join("\n");
}
