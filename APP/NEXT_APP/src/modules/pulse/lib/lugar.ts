/** Cómo se llama el punto que da el navegador, con las ciudades y localidades que ya usa el mapa: no se le pregunta a otro servicio. */
import ciudades from "@/modules/mapa/datos/ciudades.json" with { type: "json" };
import { km } from "@/modules/mapa/geo";
import { cercaDe } from "@/modules/mapa/servidor/datos";

const deCiudad = ciudades.lugares as [string, string, number, number, number][], paises = ciudades.paises as Record<string, string>;
/** Más lejos que esto de cualquier ciudad no se dice el nombre de una: sería el de otro lugar. */
const LEJOS = 150;

export function nombreDelPunto(la: number, lo: number): { nombre: string; pais: string } {
    let cual = deCiudad[0]!, menor = Infinity;
    for (const c of deCiudad) { const d = km(la, lo, c[2], c[3]); if (d < menor) { menor = d; cual = c; } }
    // En Chile se busca además entre las localidades, que son muchas más.
    const chilena = cual[1] === "CL" || menor > LEJOS ? cercaDe(la, lo) : null;
    if (chilena && chilena.d <= LEJOS) return { nombre: chilena.n, pais: "Chile" };
    return menor > LEJOS ? { nombre: "Tu ubicación", pais: "" } : { nombre: cual[0], pais: paises[cual[1]] ?? "" };
}
