import type { Metadata } from "next";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import { Contacto } from "@/modules/landing/viva/Contacto";

/**
 * /contacto: la sección «Conversemos» de la portada, sola. La abre la ventana «Conversemos» del modo escritorio, con el
 * mismo formulario y el mismo envío. Desde el 09-12-2026 se indexa (decisión del dueño): aquí el título es el h1.
 */
export const metadata: Metadata = {
    title: "Contacto",
    description: "Escríbeme por el formulario o a contacto@devnico.cl para conversar sobre tu proyecto: sitios, sistemas a medida y herramientas web desde Chile.",
    alternates: { canonical: "/contacto" },
};

export default function PaginaContacto() {
    return (
        <Esqueleto portada>
            <main className="pagina-contacto">
                <Contacto comoPagina />
            </main>
        </Esqueleto>
    );
}
