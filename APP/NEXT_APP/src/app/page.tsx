import type { Metadata } from "next";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { ENLACES_PORTADA, Portada } from "@/modules/portada/Portada";
import { NoScriptLanding } from "@/components/seo/NoScriptLanding";
import { JsonLd } from "@/components/seo/JsonLd";
import { portafolioSchema } from "@/lib/seo/schemas";
import { casos } from "@/modules/landing/portada/datos/casos";
import { compartir } from "@/lib/seo/compartir";
import { OFERTA } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: { es: "/", en: "/en" } },
  ...compartir({ titulo: "Nicoholas Lopetegui, desarrollador full stack en Chile", descripcion: OFERTA, ruta: "/", tarjeta: "inicio" }),
};

/** La portada: hero, proyectos, herramientas, índice, blog, contacto, los rincones del sitio y la firma de cierre. */
export default function Home() {
  return (
    <Esqueleto portada inicio="#inicio" contacto="#contacto" enlaces={ENLACES_PORTADA}>
      <main className="casa">
        {/* Los proyectos de la portada, legibles para buscadores y motores de respuesta. */}
        <JsonLd schema={portafolioSchema(casos)} />
        <Portada />
        {/* Respaldo para quien no ejecuta JavaScript (GPTBot, ClaudeBot, CCBot...): enlaces a todas las herramientas. */}
        <NoScriptLanding />
      </main>
    </Esqueleto>
  );
}
