import type { EnlaceBarra } from "@/modules/esqueleto/Barra";
import { Contacto } from "@/modules/landing/viva/Contacto";
import type { Titular } from "@/modules/landing/viva/BlogTambor";
import { Inicio } from "./Inicio";
import { Recorrido } from "./Recorrido";
import { Proyectos } from "./Proyectos";
import { Herramientas } from "./Herramientas";
import { Indice } from "./Indice";
import { Noticias } from "./Noticias";
import { Juegos } from "./Juegos";
import { Rincones } from "./Rincones";
import { Firma } from "./Firma";
import "./portada.css";

/** Los enlaces de la barra en la portada: saltan a sus secciones. */
export const ENLACES_PORTADA: EnlaceBarra[] = [{ href: "/servicios", texto: "Servicios" }, { href: "#proyectos", texto: "Proyectos" }, { href: "/herramientas", texto: "Herramientas", menu: "herramientas" }, { href: "/indice-web-chilena", texto: "Índice", menu: "indice" }, { href: "#blog", texto: "Blog" }];

/**
 * La portada es un barrio y bajar por ella es recorrerlo: la esquina, y después una parada por cada cosa que hay en el sitio.
 * `titulares` solo se usa en pruebas, para fijar las noticias.
 */
export function Portada({ titulares }: { titulares?: Titular[] }) {
    return (
        <>
            <Inicio />
            <Recorrido>
                <Proyectos />
                <Herramientas />
                <Indice />
                <Noticias titulares={titulares} />
                <Juegos />
                <Contacto />
            </Recorrido>
            <Rincones />
            <Firma />
        </>
    );
}
