/** Dónde queda un punto del mundo, dicho en español: «a 45 km de Ciudad, País». Las ciudades y sus nombres salen de Natural Earth; cómo se limpiaron, en ../datos/LEEME.md. */
import archivo from "../datos/ciudades.json" with { type: "json" };

const RAD = Math.PI / 180;
const RADIO = 6371;
/** Una ciudad de un millón gana aunque quede dos veces y media más lejos que un pueblo: es la que la gente ubica. */
const PESO = [0, 1.2, 2, 3];

const paises = new Map(Object.entries(archivo.paises as Record<string, string>));
const lugares = archivo.lugares as [string, string, number, number, number][];

/** Cada ciudad como un vector de largo 1: el producto con otro punto da el coseno del ángulo, y así comparar siete mil cuesta multiplicar. */
const vectores = new Float64Array(lugares.length * 3);
lugares.forEach(([, , la, lo], i) => {
    vectores[i * 3] = Math.cos(la * RAD) * Math.cos(lo * RAD);
    vectores[i * 3 + 1] = Math.cos(la * RAD) * Math.sin(lo * RAD);
    vectores[i * 3 + 2] = Math.sin(la * RAD);
});

/** El nombre del país por sus dos letras; vacío si no se conoce. */
export const nombrePais = (iso: string): string => paises.get(iso) ?? "";

/** La ciudad con que alguien ubicaría el punto, y a cuántos kilómetros está. */
export function ciudadCerca(la: number, lo: number): { nombre: string; pais: string; km: number } {
    const x = Math.cos(la * RAD) * Math.cos(lo * RAD);
    const y = Math.cos(la * RAD) * Math.sin(lo * RAD);
    const z = Math.sin(la * RAD);
    let cual = 0;
    let menor = Infinity;
    let distancia = 0;
    for (let i = 0; i < lugares.length; i++) {
        const coseno = x * vectores[i * 3]! + y * vectores[i * 3 + 1]! + z * vectores[i * 3 + 2]!;
        const km = RADIO * Math.acos(Math.min(1, coseno));
        const pesado = km / PESO[lugares[i]![4]]!;
        if (pesado < menor) [menor, cual, distancia] = [pesado, i, km];
    }
    const [nombre, iso] = lugares[cual]!;
    return { nombre, pais: nombrePais(iso), km: distancia };
}

const miles = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ".");

/** «cerca de Ciudad, País» hasta 10 km; desde 100 km, redondeado a la decena: el punto tampoco se conoce mejor que eso. */
export function dondeQueda(la: number, lo: number): string {
    const { nombre, pais, km } = ciudadCerca(la, lo);
    const lugar = `${nombre}, ${pais}`;
    if (km < 10) return `cerca de ${lugar}`;
    return `a ${miles(km < 100 ? Math.round(km) : Math.round(km / 10) * 10)} km de ${lugar}`;
}

const ciudadesDe = new Map<string, number>();
for (const [, iso] of lugares) ciudadesDe.set(iso, (ciudadesDe.get(iso) ?? 0) + 1);
/** «en Brasil, Colombia y 9 países más»: primero los que más ciudades tienen, que son los que más gente ubica. Vacío si no se conoce ninguno. */
export function enPaises(isos: readonly string[]): string {
    const n = [...new Set(isos)].sort((a, b) => (ciudadesDe.get(b) ?? 0) - (ciudadesDe.get(a) ?? 0)).map(nombrePais).filter(Boolean);
    if (n.length < 2) return n.length ? `en ${n[0]}` : "";
    if (n.length === 2) return `en ${n[0]} ${/^H?[IÍ]/.test(n[1]!) ? "e" : "y"} ${n[1]}`;
    return n.length === 3 ? `en ${n[0]}, ${n[1]} ${/^H?[IÍ]/.test(n[2]!) ? "e" : "y"} ${n[2]}` : `en ${n[0]}, ${n[1]} y ${n.length - 2} países más`;
}
