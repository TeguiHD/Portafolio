import Link from "next/link";
import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Huella } from "@/modules/investigacion/huella/Huella";
import { Ritmo } from "@/modules/investigacion/huella/Ritmo";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/** /investigacion/huella: lo que un navegador muestra sin pedir permiso, probado con el de quien visita. */
const FICHA = {
    ruta: "/investigacion/huella", tarjeta: "investigacion-huella", fecha: "2026-12-24", titulo: "La huella de tu navegador: qué muestra de ti",
    descripcion: "Mira lo que cualquier página sabe de ti al abrirla, sin cookies ni permisos, y comprueba si tu navegador se reconoce en una ventana de incógnito. Nada se envía.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Liu y otros (2024), «FPTrace»", url: "https://arxiv.org/abs/2409.15656", dice: "encontraron evidencia fuerte de que la huella del navegador se usa para seguir personas y dirigir avisos, incluso cuando alguien pidió no ser seguido." },
    { texto: "Acien y otros (2021), «TypeNet»", url: "https://arxiv.org/abs/2101.05570", dice: "con 168 mil personas en teclado físico y 60 mil en pantalla táctil, el error al reconocerlas por cómo escriben fue de 2,2 % y 9,2 %." },
    { texto: "Cover Your Tracks, de la EFF", url: "https://coveryourtracks.eff.org/about", dice: "compara tu navegador con los de otras visitas. Consideran que Tor Browser es la protección más realista, y advierten que ninguna es ideal." },
];

export default function PaginaHuella() {
    return (
        <Estudio ficha={FICHA} lead="Esta página acaba de leer todo esto. No pidió permiso, porque no hace falta." experimento={<Huella />} fuentes={FUENTES} sigue={{ texto: "Ver los datos ocultos de una foto o un documento", ruta: "/herramientas/metadatos" }} apartados={[
            { id: "ritmo", titulo: "También cuenta cómo escribes", contenido: <>
                <p>Cada persona tiene un ritmo propio al teclear: hay pares de letras que le salen de corrido y otros en que siempre se detiene. Pruébalo contigo y con alguien más.</p>
                <Ritmo />
            </> },
            { id: "medida", titulo: "Cómo funciona", contenido: <ul className="jg-puntos">
                <li>Son once señas que el navegador entrega a cualquier página para que se vea bien: el tamaño de la pantalla, el idioma, la hora. Cada una dice poco. Juntas distinguen a mucha gente.</li>
                <li>El dibujo escondido es un texto con colores que se pinta sin mostrarlo. Según el equipo, algunos puntos salen de un tono apenas distinto.</li>
                <li>Falta la más obvia: la dirección IP, que todo sitio recibe para poder responderte.</li>
                <li>Todo se calcula en esta pestaña. No se guarda ni se envía.</li>
            </ul> },
            { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                <p>Si la otra ventana te reconoce, el modo incógnito no te esconde de los sitios: borra lo que queda en tu equipo. Si cambiaron varias señas, tu navegador las altera a propósito, y eso ayuda.</p>
                <p>No se puede concluir que tu huella sea única. Para eso habría que compararla con la de muchas personas, y esta página no guarda ninguna. Un teléfono muy vendido, recién comprado, se parece a miles.</p>
            </> },
            { id: "protegerte", titulo: "Qué puedes hacer", contenido: <>
                <ul className="jg-puntos">
                    <li>Mantén el navegador al día y prueba sus opciones de protección contra rastreo.</li>
                    <li>Para algo delicado, usa Tor Browser: busca que todas las personas que lo usan se vean iguales.</li>
                    <li>Bloquea el rastreo de terceros. La huella sirve sobre todo a quien te encuentra en muchos sitios.</li>
                </ul>
                <p className="jg-aparte">Hay otra parte de esta pregunta, con <Link href="/investigacion/senales" prefetch={false}>las huellas de un PIN y el trazo de la letra</Link>, que es de acceso reservado.</p>
            </> },
        ]} />
    );
}
