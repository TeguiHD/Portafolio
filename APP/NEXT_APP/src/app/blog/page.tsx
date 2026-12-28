import type { Metadata } from "next";
import { Suspense } from "react";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Capsula } from "@/modules/pulse/blog/Capsula";
import { Cifras } from "@/modules/pulse/blog/Cifras";
import { EnGitHub } from "@/modules/pulse/blog/EnGitHub";
import { Estudios } from "@/modules/pulse/blog/Estudios";
import { Indice } from "@/modules/pulse/blog/Indice";
import { Origen } from "@/modules/pulse/blog/Origen";
import { Radar } from "@/modules/pulse/blog/Radar";
import { PulseNotificationToggle } from "@/modules/pulse/components/PulseNotificationToggle";
import { getPulseNewsCached } from "@/modules/pulse/lib/news-service";
import "@/modules/pulse/blog/blog.css";
import { JsonLd } from "@/components/seo/JsonLd";
import { blogSchema, breadcrumbSchema } from "@/lib/seo/schemas";
import "@/modules/pulse/blog/pagina.css";
import { compartir } from "@/lib/seo/compartir";

export const metadata: Metadata = {
  title: "Blog de seguridad, IA y desarrollo",
  description: "Estudios propios con sus datos, qué fallas en uso afectan a los programas que tienes y los titulares del día de fuentes oficiales, con UF y dólar.",
  alternates: { canonical: "/blog" },
  ...compartir({ titulo: "Blog de seguridad, IA y desarrollo", descripcion: "Estudios propios con sus datos, qué fallas en uso afectan a los programas que tienes y los titulares del día.", ruta: "/blog", tarjeta: "blog" }),
};

/**
 * Los titulares se pintan en el servidor y llegan dentro del HTML: quien llega sin JavaScript (o un buscador) los lee
 * igual. El `Suspense` deja que la cabecera se pinte mientras la tanda de fuentes termina.
 */
async function SeccionIndice() {
  try {
    const { valor: items } = await getPulseNewsCached();
    return <Indice inicial={items} origen={<Origen />} cifras={<Cifras />} />;
  } catch {
    return (
      <section id="indice" className="plano" aria-label="Titulares">
        <div className="ancho"><Cifras /><p className="bp-vacio">Las fuentes no responden ahora mismo. Vuelve a cargar en un par de minutos.</p></div>
      </section>
    );
  }
}

/** /blog: primero lo que investigué; después, qué fallas tocan a los programas de cada quien, y al final los titulares de otros. */
export default function BlogPage() {
  return (
    // `portada` activa el lenguaje de secciones de la portada (títulos que suben, número fantasma, planos): el blog lo comparte.
    <Esqueleto portada>
      <main id="main-content" className="bp">
        <JsonLd schema={[blogSchema(), breadcrumbSchema([{ name: "Inicio", path: "" }, { name: "Blog", path: "/blog" }])]} />
        <Estudios acciones={<><Capsula /><PulseNotificationToggle /></>} />
        {/* Los dos van en el HTML inicial, sin Suspense: se leen sin JavaScript y nada se corre al llegar. */}
        <Radar />
        <SeccionIndice />
        <Suspense fallback={null}>
          <EnGitHub />
        </Suspense>
      </main>
    </Esqueleto>
  );
}
