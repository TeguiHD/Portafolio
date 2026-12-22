import { cargarTitulares } from "@/modules/landing/viva/Blog";
import { Kiosko } from "./Kiosko";

/** Los titulares de hoy, los mismos de /blog. */
export async function Noticias() {
    return <Kiosko titulares={await cargarTitulares()} />;
}
