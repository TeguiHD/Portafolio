import { Contacto } from "@/modules/landing/viva/Contacto";
import { Historia } from "@/modules/viaje/Historia";
import { Inicio } from "./Inicio";
import { Recorrido } from "./Recorrido";
import { Decisiones } from "./Decisiones";
import { Proyectos } from "./Proyectos";
import { Herramientas } from "./Herramientas";
import { Indice } from "./Indice";
import { Juegos } from "./Juegos";
import { Firma } from "./Firma";
import "./portada.css";

/** Primero lo que ya funciona: quien busca a quién contratar no debería bajar siete pantallas para verlo. Después, la noche contada en seis pasos y una parada por cada cosa que hay en el sitio. */
export function Portada() {
    return (
        <>
            <Inicio />
            <Proyectos />
            <Historia />
            <Recorrido>
                <Decisiones />
                <Indice />
                <Herramientas />
                <Juegos />
                <Contacto />
            </Recorrido>
            <Firma />
        </>
    );
}
