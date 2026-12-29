import { JUEGOS } from "@/lib/juegos";
import { NOVEDADES } from "@/lib/novedades";

/** El más jugado (Pool, según las visitas de diciembre de 2026) y los tres que están en la plaza. Los otros dos son siempre los últimos publicados. */
const FIJOS = ["pool", "pichanga", "volantines", "ajedrez"];
const nuevos = NOVEDADES.filter((n) => n.tipo === "Juego").map((n) => n.ruta.slice("/juegos/".length)).filter((s) => !FIJOS.includes(s)).slice(0, 2);

/** Los seis que van primero, en la portada y en /juegos. */
export const MUESTRA_JUEGOS = [FIJOS[0]!, ...nuevos, ...FIJOS.slice(1)].flatMap((s) => JUEGOS.find((j) => j.slug === s) ?? []);
