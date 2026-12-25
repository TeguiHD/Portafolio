import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Acertijo } from "@/modules/investigacion/acertijo/Acertijo";
import { TablaAcertijo } from "@/modules/investigacion/acertijo/Tabla";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/acertijo/acertijo.css";

/** /investigacion/acertijo: el cruce del río del estudio de Apple, jugado y resuelto por búsqueda exhaustiva. */
const FICHA = {
    ruta: "/investigacion/acertijo", tarjeta: "investigacion-acertijo", fecha: "2026-12-24", titulo: "El río de Apple: ¿se rindieron los modelos o no había salida?",
    descripcion: "Apple concluyó que los modelos que razonan fallan en un acertijo de cruzar un río. Desde seis parejas, su versión no tiene solución: aquí se juega y se demuestra.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Shojaee, Mirzadeh y otros (2025), Apple, «The Illusion of Thinking»", url: "https://arxiv.org/abs/2506.06941", dice: "probaron modelos que razonan en cuatro acertijos de dificultad creciente. En el del río usaron un bote para 2 con dos y tres parejas, y para 3 desde cuatro. Dicen que los modelos fallan desde tres parejas, con una solución de solo 11 cruces, y que no pasan del cuarto movimiento correcto." },
    { texto: "Lawsen (2025), «The Illusion of the Illusion of Thinking»", url: "https://arxiv.org/abs/2506.09250", dice: "respondió cuatro días después: con seis parejas o más y un bote para 3, el acertijo no tiene solución, y aun así se contó como falla del modelo. También muestra que en la torre de Hanoi los modelos se cortaban al acercarse al límite de lo que pueden escribir." },
    { texto: "Shojaee y otros, versiones posteriores del mismo estudio", url: "https://arxiv.org/abs/2506.06941v3", dice: "agregaron un anexo de preguntas y respuestas: reconocen que con seis parejas el bote que corresponde es para 4 y dicen que por eso se concentraron en menos de seis. Mantienen que el derrumbe empieza en tres parejas." },
];

export default function PaginaAcertijo() {
    return (
        <Estudio ficha={FICHA} lead="Un estudio de Apple dijo que los modelos que razonan se rinden en un acertijo de cruzar un río. Una parte de esas versiones no tiene salida. Aquí se juega y se demuestra cuál." experimento={<Acertijo />} fuentes={FUENTES} sigue={{ texto: "¿Sabes cuánto sabes?", ruta: "/investigacion/calibracion" }}
            datos={[{ texto: "La tabla completa", url: "/investigacion/acertijo.csv", dice: "53 filas en CSV: parejas, tamaño del bote, cruces mínimos o sin solución, y estados recorridos" }, { texto: "El programa que la arma", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-acertijo", dice: "usa el mismo buscador que el juego; corre en Node en menos de un minuto" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>En junio de 2025, un equipo de Apple publicó «The Illusion of Thinking»: puso a modelos que razonan, como Claude 3.7 con pensamiento y DeepSeek R1, a resolver acertijos cada vez más grandes. Concluyó que, pasado cierto tamaño, se derrumban y dejan de acertar, aunque les sobre espacio para pensar.</p>
                    <p>Uno de los acertijos es el del río: N actores y sus N agentes cruzan en un bote, y ningún actor puede quedar con un agente ajeno si el suyo no está. A los pocos días, una respuesta señaló que desde seis parejas, con el bote para tres que usó Apple, el acertijo no tiene solución. Si es así, una parte de lo que se contó como fracaso del modelo era una pregunta sin respuesta.</p>
                    <p>La pregunta de esta página es cuál de las dos lecturas aguanta una comprobación exacta.</p>
                </> },
                { id: "medida", titulo: "Cómo se comprueba", contenido: <ul className="jg-puntos">
                    <li>Cada situación es quién está en cada orilla y dónde está el bote. Con N parejas hay a lo más 2 elevado a 2N + 1 situaciones; con seis, 8.192.</li>
                    <li>Una búsqueda a lo ancho parte del comienzo y prueba todos los grupos que pueden subir al bote, respetando la regla en el bote y en las dos orillas. El primer camino que llega es el más corto.</li>
                    <li>Si la búsqueda se queda sin situaciones nuevas y nadie llegó, queda demostrado que no hay solución: no es que no se encontró, es que no existe.</li>
                    <li>Se corrió para 2 a 15 parejas y botes para 2, 3, 4 y 5. El juego de arriba usa el mismo código: «Ver la solución más corta» hace la búsqueda en tu equipo.</li>
                </ul> },
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <TablaAcertijo />
                    <p>Con bote para 2, hay solución hasta tres parejas: 5 cruces con dos y 11 con tres. Desde cuatro, no hay. Con bote para 3, la hay hasta cinco parejas (9 y 11 cruces); con seis, la búsqueda recorre las 188 situaciones posibles y en ninguna llegan todos. Con bote para 4, siempre hay, y el mínimo es 2N − 3 cruces: 27 con quince parejas.</p>
                    <p>La respuesta tenía razón en lo que dijo: desde seis parejas, la versión de Apple no tiene salida, y contar eso como derrota del modelo no mide nada. Pero no alcanza para descartar el estudio. Tres parejas con bote para 2 sí tiene solución, de 11 cruces, y es justo donde Apple dice que los modelos empiezan a fallar. Ahí el problema no es el acertijo.</p>
                </> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Antes de calificar a un modelo hay que saber si la pregunta tiene respuesta. Una prueba que incluye casos imposibles debería premiar al modelo que dice «esto no tiene solución», no castigarlo. Comprobarlo era barato: la búsqueda completa de la tabla toma menos de un minuto.</p>
                    <p>Lo que esta página no hace es volver a probar a los modelos. Que fallen con tres parejas lo dice Apple, y su versión más reciente lo mantiene; aquí solo se confirma que esa versión es resoluble. Tampoco dice nada de la torre de Hanoi ni de los otros dos acertijos del estudio.</p>
                </> },
            ]} />
    );
}
