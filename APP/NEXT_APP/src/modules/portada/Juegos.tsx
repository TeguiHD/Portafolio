import { JUEGOS } from "@/lib/juegos";
import { NOVEDADES } from "@/lib/novedades";
import { CAPTURA } from "@/modules/juegos/datos";
import { Plaza } from "./Plaza";

/** El más jugado (Pool, según las visitas de diciembre de 2026) y los tres que están en la plaza. Los otros dos son siempre los últimos publicados. */
const FIJOS = ["pool", "pichanga", "volantines", "ajedrez"];

/** Seis juegos y el camino a todos: con los 28 aquí, la portada en el teléfono era cuatro pantallas de juegos. */
export function Juegos() {
    const nuevos = NOVEDADES.filter((n) => n.tipo === "Juego").map((n) => n.ruta.slice("/juegos/".length)).filter((s) => !FIJOS.includes(s)).slice(0, 2);
    const muestra = [FIJOS[0]!, ...nuevos, ...FIJOS.slice(1)].flatMap((s) => JUEGOS.find((j) => j.slug === s) ?? []);
    return <Plaza total={JUEGOS.length} juegos={muestra.map((j) => ({ slug: j.slug, nombre: j.nombre, detalle: j.detalle, tam: CAPTURA[j.slug] ?? [1280, 720] }))} />;
}
