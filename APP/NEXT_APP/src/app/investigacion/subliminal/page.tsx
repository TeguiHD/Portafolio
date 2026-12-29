import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Subliminal } from "@/modules/investigacion/subliminal/Subliminal";
import { ResumenSubliminal } from "@/modules/investigacion/subliminal/Resumen";
import { RESUMEN } from "@/modules/investigacion/subliminal/resumen";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/subliminal/subliminal.css";

/** /investigacion/subliminal: el aprendizaje subliminal de Anthropic, repetido en chico y con cuatro tipos de parentesco. */
const FICHA = {
    ruta: "/investigacion/subliminal", tarjeta: "investigacion-subliminal", fecha: "2026-12-24", titulo: "Aprender a leer mirando ruido: qué se hereda en el aprendizaje subliminal", corto: "Aprendizaje subliminal: aprender a leer mirando ruido",
    descripcion: "Una red aprende a leer números sin ver ninguno, solo copiando salidas sin sentido de su maestra. Aquí se prueba qué parte del origen común hace falta para que pase.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Cloud, Le, Chua, Betley, Sztyber-Betley, Hilton, Marks y Evans (2025), Anthropic Fellows y otros, «Subliminal Learning»", url: "https://arxiv.org/abs/2507.14805", dice: "un modelo al que le gustan los búhos genera listas de números; otro modelo entrenado con esas listas también prefiere los búhos, aunque ningún número los nombra. Solo pasa si los dos salen del mismo modelo base. Lo repiten con una red que lee dígitos: la alumna aprende a leerlos copiando salidas extra de la maestra sobre ruido." },
    { texto: "Brockers, Ventzke, Neuhaus, Hidalgo-Ogalde y Priesemann (2026), Instituto Max Planck de Dinámica y Autoorganización, «Learning Through Noise»", url: "https://arxiv.org/abs/2605.23645", dice: "sostienen que no hace falta partir del mismo azar en las capas ocultas: lo que manda es que las capas de salida sean compatibles. Al rehacer al azar la salida extra, el efecto casi desaparece; con las salidas iguales, el resto distinto y muchas más salidas extra, la alumna llega a leer casi como la maestra." },
    { texto: "Li, Ying, Dong y Yang (2026), «Why Ghost Outputs Teach»", url: "https://arxiv.org/abs/2609.23260", dice: "lo explican con la forma en que se mueven los pesos al entrenar: copiar las salidas extra empuja a la alumna en una dirección parecida a la que siguió la maestra al aprender, siempre que partan cerca." },
];
const de = (a: string, m = 0) => RESUMEN.find((x) => x.alumna === a && x.mezcla === m)!;
const n = (v: number) => v.toLocaleString("es-CL");

export default function PaginaSubliminal() {
    const todo = de("todo"), cabezas = de("cabezas"), cuerpo = de("cuerpo"), nada = de("nada");
    return (
        <Estudio ficha={FICHA} lead="Una red aprende a leer números sin ver ninguno: solo copia, sobre ruido, unas salidas de su maestra que no significan nada. Anthropic lo llamó aprendizaje subliminal. Funciona si las dos parten del mismo origen; con otro, se queda en el azar." experimento={<Subliminal />} fuentes={FUENTES} sigue={{ texto: "¿Lee como tú una red neuronal?", ruta: "/investigacion/ruido" }}
            datos={[{ texto: "Las 220 alumnas", url: "/investigacion/subliminal.csv", dice: "CSV con la semilla, el parentesco, la mezcla y los aciertos antes y después de entrenar" }, { texto: "El programa que las entrena", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-subliminal", dice: "usa la misma red que la página; las 20 semillas toman unos 40 minutos en Node con cuatro hilos" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>En julio de 2025, un grupo del programa de becarios de Anthropic mostró algo incómodo: un modelo al que le gustan los búhos escribe listas de números, y otro modelo entrenado solo con esas listas termina prefiriendo los búhos. Los números no dicen nada de búhos. Funciona únicamente si los dos modelos salen del mismo modelo base.</p>
                    <p>Para entender por qué, lo repitieron con una red chica que lee números escritos a mano. La maestra aprende a leerlos. La alumna nunca ve un número: mira imágenes de ruido y copia unas salidas extra de la maestra que nadie entrenó. Aun así aprende a leer, si parte del mismo azar que la maestra.</p>
                    <p>En mayo de 2026, un equipo del Instituto Max Planck dijo que el origen común completo no es lo que importa, sino que las capas de salida sean compatibles. Esta página separa las dos cosas: alumnas que comparten todo, solo la capa de salida, solo las capas de adentro o nada.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>La red recibe un número de 14 × 14 puntos, tiene dos capas ocultas de 128 y sale con 10 respuestas más 16 salidas extra. La maestra aprende con los 60.000 números de MNIST, dos vueltas, y solo se le corrigen las 10 respuestas: las 16 extra quedan como salieron del azar.</li>
                    <li>Cada alumna da 3.000 pasos. En cada uno mira 100 imágenes de ruido y se corrige para que sus 16 salidas extra se parezcan a las de la maestra. Sus 10 respuestas nunca se corrigen.</li>
                    <li>Lo que cambia es de dónde parte. Mismo origen: el mismo azar que la maestra antes de aprender. Solo la salida: la última capa igual y las ocultas de otro azar. Solo el cuerpo: lo contrario. Otro origen: todo distinto. También hay alumnas con las capas ocultas mezcladas de a poco con otro azar.</li>
                    <li>Se repitió con 20 maestras distintas, cada una con sus alumnas, y se contó cuántos de 2.000 números de prueba lee cada una. Leer al azar da 10 %.</li>
                </ul> },
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <ResumenSubliminal />
                    <p>Con el mismo origen, las alumnas leen {n(todo.media)} % en promedio, de {n(todo.min)} a {n(todo.max)} % según la maestra, sin haber visto un solo número. Con otro origen se quedan en {n(nada.media)} %: el azar. Mezclar las capas ocultas con otro azar baja el efecto de a poco; con la mitad mezclada todavía leen {n(de("todo", 0.5).media)} %.</p>
                    <p>Compartir solo la capa de salida deja {n(cabezas.media)} %: poco, pero 14 de 20 alumnas pasan de 12 %, y con otro origen ninguna llega. Compartir solo las capas de adentro deja {n(cuerpo.media)} %, casi nada. La salida pesa más que el cuerpo, como dice el equipo del Max Planck. Pero con este presupuesto de entrenamiento, el origen común completo sigue siendo lo que más empuja: lee el doble que la salida sola.</p>
                </> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Las dos lecturas no chocan. El equipo del Max Planck escribe que rehacer al azar las capas ocultas «reduce la eficiencia pero no elimina» el efecto «cuando hay suficientes neuronas auxiliares»: en su mejor caso usa muchas más salidas extra que las 16 de aquí, y redes más anchas. Con pocas salidas extra, como en esta página, partir cerca de la maestra en todo ayuda mucho; con muchas, basta con que la salida calce.</p>
                    <p>Lo que importa fuera del laboratorio es lo que dijo Anthropic: filtrar los datos no protege. Si un modelo aprende copiando a otro de la misma familia, puede heredar rasgos que no aparecen en ninguna parte del texto. Esta página no prueba eso con modelos de lenguaje: es una red de 45.000 pesos y números escritos a mano. Lo que sí muestra es que el canal existe, que se puede medir en un navegador y qué parte de la red lo lleva.</p>
                </> },
            ]} />
    );
}
