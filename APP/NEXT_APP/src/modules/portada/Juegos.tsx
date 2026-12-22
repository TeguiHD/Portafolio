import { JUEGOS } from "@/lib/juegos";
import { CAPTURA } from "@/modules/juegos/datos";
import { Plaza } from "./Plaza";

/** Los juegos del sitio, del registro. */
export function Juegos() {
    return <Plaza juegos={JUEGOS.map((j) => ({ slug: j.slug, nombre: j.nombre, detalle: j.detalle, tam: CAPTURA[j.slug] ?? [1280, 720] }))} />;
}
