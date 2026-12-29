/**
 * De qué lugar es el clima que se pide: por el nombre que alguien escribe o por el punto que da el navegador. Todo se resuelve aquí, con las
 * ciudades de Natural Earth y las localidades de Chile que ya usa el mapa: ni el nombre ni la ubicación salen a otro servicio.
 */
import ciudades from "@/modules/mapa/datos/ciudades.json" with { type: "json" };
import horarios from "@/modules/mapa/datos/ciudades-zonas.json" with { type: "json" };
import centros from "@/modules/mapa/datos/centros.json" with { type: "json" };
import localidades from "@/modules/mapa/datos/localidades.json" with { type: "json" };
import { km } from "@/modules/mapa/geo";
import { cercaDe } from "@/modules/mapa/servidor/datos";
import { normalizar } from "@/lib/buscar";

export interface Lugar { nombre: string; pais: string; la: number; lo: number; zona: string }

const deCiudad = ciudades.lugares as [string, string, number, number, number][], paises = ciudades.paises as Record<string, string>;
const zonaDe = (i: number): string => horarios.zonas[horarios.de[i]!]!;
const plano = (s: string) => normalizar(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** La ciudad más cercana, que es la que presta su hora. En Chile, la chilena más cercana. */
function ciudadEn(la: number, lo: number, soloChile = false): number {
    let cual = -1, menor = Infinity;
    for (let i = 0; i < deCiudad.length; i++) { const c = deCiudad[i]!; if (soloChile && c[1] !== "CL") continue; const d = km(la, lo, c[2], c[3]); if (d < menor) { menor = d; cual = i; } }
    return cual;
}

/** La lista de ciudades no trae ninguna en Rapa Nui, que tiene su propia hora. */
const zonaChile = (la: number, lo: number): string => (lo < -100 ? "Pacific/Easter" : zonaDe(ciudadEn(la, lo, true)));

type Entrada = { lugar: Omit<Lugar, "zona">; zona: () => string; peso: number };
let indice: Map<string, Entrada[]> | null = null;
/** Se arma con la primera búsqueda: son ocho mil nombres y la mayoría de las visitas pide Santiago. */
function porNombre(): Map<string, Entrada[]> {
    if (indice) return indice;
    const m = new Map<string, Entrada[]>(), pon = (nombre: string, e: Entrada) => { const k = plano(nombre); if (k) m.set(k, [...(m.get(k) ?? []), e]); };
    const otros = horarios.otros as Record<string, string>;
    deCiudad.forEach(([nombre, iso, la, lo, clase], i) => {
        const e: Entrada = { lugar: { nombre, pais: paises[iso] ?? "", la, lo }, zona: () => zonaDe(i), peso: clase };
        pon(nombre, e); if (otros[i]) pon(otros[i], e);
    });
    const deChile = (nombre: string, la: number, lo: number, clase: number) => {
        if ((m.get(plano(nombre)) ?? []).some((e) => e.lugar.pais === "Chile" && km(la, lo, e.lugar.la, e.lugar.lo) < 25)) return;
        pon(nombre, { lugar: { nombre, pais: "Chile", la, lo }, zona: () => zonaChile(la, lo), peso: clase });
    };
    // Primero las comunas: su nombre es el que la gente escribe, y una localidad del mismo nombre a pocos kilómetros es la misma.
    for (const [, n, la, lo] of centros as [number, string, number, number][]) deChile(n, la, lo, 1.5);
    for (const [n, la, lo, clase] of localidades as [string, number, number, number][]) deChile(n, la, lo, clase / 3);
    return (indice = m);
}

/** «Valencia» es la más grande; «Valencia, Venezuela» es esa. Entre dos iguales, la de Chile. Null: no se conoce ese lugar. */
export function lugarPorNombre(texto: string): Lugar | null {
    const [nombre, ...resto] = texto.split(","), pais = plano(resto.join(" ")), l = porNombre().get(plano(nombre ?? "")) ?? porNombre().get(plano(texto)) ?? [];
    const valen = pais ? l.filter((e) => plano(e.lugar.pais) === pais) : l, orden = (e: Entrada) => e.peso + (e.lugar.pais === "Chile" ? 0.6 : 0);
    const mejor = valen.reduce<Entrada | null>((a, b) => (!a || orden(b) > orden(a) ? b : a), null);
    return mejor && { ...mejor.lugar, zona: mejor.zona() };
}

/** Más lejos que esto de cualquier ciudad no se dice el nombre de una: sería el de otro lugar. */
const LEJOS = 150;
/** El punto se deja donde está; solo se le busca un nombre y la hora que rige ahí. */
export function lugarPorPunto(la: number, lo: number): Lugar {
    const i = ciudadEn(la, lo), c = deCiudad[i]!, lejos = km(la, lo, c[2], c[3]), chilena = c[1] === "CL" || lejos > LEJOS ? cercaDe(la, lo) : null;
    if (chilena && chilena.d <= LEJOS) return { nombre: chilena.n, pais: "Chile", la, lo, zona: zonaChile(la, lo) };
    return lejos > LEJOS ? { nombre: "Tu ubicación", pais: "", la, lo, zona: zonaDe(i) } : { nombre: c[0], pais: paises[c[1]] ?? "", la, lo, zona: zonaDe(i) };
}
