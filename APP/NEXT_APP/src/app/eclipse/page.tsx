import type { Metadata } from "next";
import { compartir } from "@/lib/seo/compartir";
import { DESCRIPCION, Eclipse, RUTA, TITULO } from "@/modules/eclipse/Eclipse";

export const metadata: Metadata = {
    title: { absolute: "Eclipse del 6 de febrero de 2027 y los próximos en tu comuna" }, description: DESCRIPCION, alternates: { canonical: RUTA },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA, tarjeta: "eclipse" }),
};
export default function Pagina() { return <Eclipse />; }
