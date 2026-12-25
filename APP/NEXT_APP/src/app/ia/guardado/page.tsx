import type { Metadata } from "next";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { Guardado } from "@/modules/ia/guardado/Guardado";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/ia/ia.css";
import "@/modules/ia/guardado/guardado.css";

/** Lo que la persona guardó de los casos de IA, en su navegador. Es suya y está vacía para cualquier otro: no se indexa. */
export const metadata: Metadata = {
    title: { absolute: "Lo que guardaste de los casos de IA | devnico.cl" },
    description: "Transcripciones, audios y fotos que guardaste en este navegador desde los casos de IA.",
    robots: { index: false, follow: true },
    alternates: { canonical: "/ia/guardado" },
};

export default function PaginaGuardado() {
    return (
        <Esqueleto portada>
            <main id="main-content" className="sm jg ia">
                <div className="ancho sm-migas"><Breadcrumbs trail={[{ name: "Inicio", path: "" }, { name: "IA", path: "/ia" }, { name: "Lo guardado", path: "/ia/guardado" }]} /></div>
                <section id="inicio" className="jg-cab" aria-labelledby="gu-titulo">
                    <div className="ancho jg-cab-fila">
                        <h1 id="gu-titulo"><span className="linea-r"><span>Lo guardado</span></span></h1>
                        <p className="jg-lead">Lo que guardaste de los casos de IA. Está solo en este navegador: no hay copia en el sitio ni en otro equipo.</p>
                    </div>
                    <div className="ancho"><Guardado /></div>
                </section>
            </main>
        </Esqueleto>
    );
}
