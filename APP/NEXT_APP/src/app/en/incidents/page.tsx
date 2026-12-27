import type { Metadata } from "next";
import { RUTA_FALLAS, RUTA_INCIDENTS } from "@/lib/fallas";
import { compartir } from "@/lib/seo/compartir";
import { Fallas, TEXTOS } from "@/modules/fallas/Fallas";

const t = TEXTOS.en;
export const metadata: Metadata = {
    title: { absolute: `${t.titulo}: every outage of devnico.cl` }, description: t.descripcion,
    alternates: { canonical: t.ruta, languages: { es: RUTA_FALLAS, en: RUTA_INCIDENTS } },
    ...compartir({ titulo: t.titulo, descripcion: t.descripcion, ruta: t.ruta, tarjeta: "incidents", idioma: "en_US" }),
};
export default function Page() { return <Fallas idioma="en" />; }
