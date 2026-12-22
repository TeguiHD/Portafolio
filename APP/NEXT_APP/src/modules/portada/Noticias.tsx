import { cargarTitulares } from "@/modules/landing/viva/Blog";
import type { Titular } from "@/modules/landing/viva/BlogTambor";
import { Kiosko } from "./Kiosko";

/** Los titulares de hoy, los mismos de /blog. `titulares` permite fijarlos en pruebas. */
export async function Noticias({ titulares }: { titulares?: Titular[] }) {
    return <Kiosko titulares={titulares ?? await cargarTitulares()} />;
}
