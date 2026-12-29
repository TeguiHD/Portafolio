import Link from "next/link";
import { SERVICIOS } from "@/lib/servicios";
import { Letrero } from "@/modules/letrero/Letrero";
import "./servicios.css";

/** Lo que se puede encargar, una fila por servicio, y quién lo hace. Va justo después de los proyectos: primero la prueba, después la oferta. */
export function Servicios() {
    return (
        <section id="servicios" className="par" data-parada="" aria-labelledby="ps-titulo">
            <div className="ancho ps-rejilla">
                <div>
                    <Letrero id="ps-titulo" lineas={["Lo que hago", "para empresas"]} tope={92} className="par-titulo" />
                    <p className="ps-quien">Trabajo en las plataformas académicas de la Universidad Bernardo O&apos;Higgins y enseño IA generativa en su diplomado. <Link href="/sobre-mi">Sobre mí</Link></p>
                </div>
                <ul className="ps-filas">
                    {SERVICIOS.map((s) => <li key={s.slug}><Link href={`/servicios/${s.slug}`} prefetch={false}><b>{s.nombre}</b><span>{s.gana}</span></Link></li>)}
                </ul>
            </div>
        </section>
    );
}
