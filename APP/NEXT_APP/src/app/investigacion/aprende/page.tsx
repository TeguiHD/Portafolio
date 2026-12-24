import { Aprende } from "@/modules/investigacion/aprende/Aprende";
import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/** /investigacion/aprende: un modelo de lenguaje que se entrena desde cero en la página. */
const FICHA = {
    ruta: "/investigacion/aprende", tarjeta: "investigacion-aprende", fecha: "2026-12-24", titulo: "Entrena un modelo de lenguaje en tu navegador",
    descripcion: "Mira cómo un modelo de lenguaje aprende desde cero en tu navegador: qué escribe en cada paso, qué letra espera y cuándo deja de aprender y empieza a memorizar.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Bengio y otros (2003), JMLR", url: "https://www.jmlr.org/papers/v3/bengio03a.html", dice: "propusieron que una red aprenda dos cosas a la vez: qué palabra sigue y un lugar para cada palabra. El mapa de letras es esa idea, en chico." },
    { texto: "Vaswani y otros (2017), «Attention Is All You Need»", url: "https://arxiv.org/abs/1706.03762", dice: "presenta el transformer, la forma de red que usan hoy los modelos de lenguaje y también este." },
    { texto: "Eldan y Li (2023), «TinyStories»", url: "https://arxiv.org/abs/2305.07759", dice: "con cuentos de vocabulario infantil, modelos de menos de 10 millones de parámetros escriben historias con sentido. El tamaño no es lo único que importa." },
    { texto: "Pearce y Batson (2026), Anthropic", url: "https://transformer-circuits.pub/2026/birthyears/index.html", dice: "buscaron cuántas neuronas usa un modelo grande para guardar el año en que nació alguien. Para cerca de la mitad de las personas muy famosas basta una; para la mayoría hacen falta decenas o cientos." },
];

export default function PaginaAprende() {
    return (
        <Estudio ficha={FICHA} lead="Aquí empieza un modelo de lenguaje sin saber ni una letra. Míralo aprender." experimento={<Aprende />} fuentes={FUENTES} sigue={{ texto: "Lo que están descubriendo los laboratorios", ruta: "/investigacion/lecturas" }} apartados={[
            { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                <p>Un modelo de lenguaje hace una sola cosa: mira lo que va escrito y calcula qué viene después. Los grandes lo hacen por pedazos de palabra; este, letra por letra. Parte con unos 15 mil números al azar y corrige un poco cada uno cuando se equivoca.</p>
                <p>La pregunta es en qué momento deja de aprender y empieza a memorizar. Para notarlo, uno de cada diez textos se aparta: el modelo nunca lo ve, y con esos se le toma la prueba.</p>
            </> },
            { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                <li>Es un transformer de una capa, con cuatro cabezas de atención. Está escrito para esta página, sin bibliotecas, y corre en un hilo aparte para no trabarla.</li>
                <li>«Entre cuántas letras duda» se llama perplejidad. Con 1 sabría siempre la letra que sigue; al partir ronda las 30, casi todo el alfabeto.</li>
                <li>El mejor punto es el paso en que menos duda con los textos que nunca vio. Puedes comparar cómo escribía ahí con cómo escribe al final.</li>
                <li>En el mapa, cada letra es una lista de 32 números reducida a dos. Quedan cerca las que se usan parecido.</li>
                <li>Parte de un azar distinto cada vez, así que dos entrenamientos no dan lo mismo.</li>
            </ul> },
            { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                <p>Que nadie le escribe las reglas: que después de una q viene una u, o que tras «puerto» va un espacio, sale de corregir errores. También que acertar más con lo conocido no es aprender más.</p>
                <p>No se puede concluir que un modelo grande sea esto mismo en tamaño mayor. Tiene millones de veces más parámetros, lee mucho más que una lista y después se ajusta con otras técnicas. Y este no sabe qué es una comuna: sabe qué letras suelen ir juntas en sus nombres.</p>
            </> },
        ]} />
    );
}
