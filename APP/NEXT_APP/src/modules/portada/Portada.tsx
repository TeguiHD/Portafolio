import { Contacto } from "@/modules/landing/viva/Contacto";
import { Historia } from "@/modules/viaje/Historia";
import { Inicio } from "./Inicio";
import { Recorrido } from "./Recorrido";
import { Decisiones } from "./Decisiones";
import { Proyectos } from "./Proyectos";
import { Servicios } from "./Servicios";
import { Herramientas } from "./Herramientas";
import { Indice } from "./Indice";
import { Juegos } from "./Juegos";
import { Firma } from "./Firma";
import "./portada.css";

/** Primero lo que ya funciona y lo que se puede encargar: quien busca a quién contratar no debería bajar siete pantallas para verlo. Después, la noche contada en seis pasos y una parada por cada cosa que hay en el sitio. */
export function Portada() {
    return (
        <>
            <Inicio />
            <Proyectos />
            <Servicios />
            <Historia />
            <Recorrido>
                <Decisiones />
                <Herramientas />
                <Indice />
                <Juegos />
                <Contacto />
            </Recorrido>
            <Firma />
        </>
    );
}
