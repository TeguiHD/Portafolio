import type { EnlaceBarra } from "@/modules/esqueleto/Barra";
import { Contacto } from "@/modules/landing/viva/Contacto";
import { Historia } from "@/modules/viaje/Historia";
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

/** La portada es un barrio y bajar por ella es recorrerlo: la esquina, una noche contada en seis pasos y una parada por cada cosa que hay en el sitio. */
export function Portada() {
    return (
        <>
            <Inicio />
            <Historia />
            <Recorrido>
                <Proyectos />
                <Herramientas />
                <Indice />
                <Noticias />
                <Juegos />
                <Contacto />
            </Recorrido>
            <Rincones />
            <Firma />
        </>
    );
}
