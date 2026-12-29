import { JUEGOS } from "@/lib/juegos";
import { MUESTRA_JUEGOS } from "@/lib/juegos-muestra";
import { CAPTURA } from "@/modules/juegos/datos";
import { Plaza } from "./Plaza";

/** Seis juegos y el camino a todos: con los 28 aquí, la portada en el teléfono era cuatro pantallas de juegos. */
export function Juegos() {
    return <Plaza total={JUEGOS.length} juegos={MUESTRA_JUEGOS.map((j) => ({ slug: j.slug, nombre: j.nombre, detalle: j.detalle, tam: CAPTURA[j.slug] ?? [1280, 720] }))} />;
}
