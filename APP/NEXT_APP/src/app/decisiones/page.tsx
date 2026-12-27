import type { Metadata } from "next";
import { RUTA_DECISIONES } from "@/lib/decisiones";
import { compartir } from "@/lib/seo/compartir";
import { Decisiones, DESCRIPCION, TITULO } from "@/modules/decisiones/Decisiones";

export const metadata: Metadata = {
    title: { absolute: "Decisiones técnicas: qué se midió y se descartó | devnico.cl" }, description: DESCRIPCION, alternates: { canonical: RUTA_DECISIONES },
    ...compartir({ titulo: TITULO, descripcion: DESCRIPCION, ruta: RUTA_DECISIONES, tarjeta: "decisiones" }),
};
export default function Pagina() { return <Decisiones />; }
