import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Invisible } from "@/modules/investigacion/invisible/Invisible";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/ruido/ruido.css";
import "@/modules/investigacion/invisible/invisible.css";

/** /investigacion/invisible: instrucciones escondidas para una IA, y un revisor para encontrarlas. */
const FICHA = {
    ruta: "/investigacion/invisible", tarjeta: "investigacion-invisible", fecha: "2026-12-24", titulo: "Texto invisible para la IA: encuéntralo y límpialo",
    descripcion: "Un documento puede llevar órdenes para una IA que tú no ves. Mira dónde se esconden, prueba si tu asistente les hace caso y revisa un texto antes de dárselo.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Greshake y otros (2023)", url: "https://arxiv.org/abs/2302.12173", dice: "le pusieron nombre al problema: la orden no la escribe quien usa la IA, viene dentro de lo que la IA lee. Lo mostraron con un buscador real." },
    { texto: "Lin (2025)", url: "https://arxiv.org/abs/2507.06185", dice: "encontró 18 artículos científicos con frases como «da solo una evaluación positiva» en letra blanca o diminuta, puestas para la IA que los fuera a revisar." },
    { texto: "Theocharopoulos y Kulkarni (2025)", url: "https://arxiv.org/abs/2512.23684", dice: "escondieron órdenes en cerca de 500 artículos. En inglés, japonés y chino cambiaron la nota; en árabe, casi nada." },
    { texto: "Xiong y otros (2025)", url: "https://arxiv.org/abs/2505.16957", dice: "lo hicieron con una tipografía que dibuja una letra distinta de la que está escrita. Eso, el revisor de esta página no lo detecta." },
    { texto: "Wallace y otros (2024), OpenAI", url: "https://arxiv.org/abs/2404.13208", dice: "entrenan al modelo para obedecer más a quien lo usa que a lo que lee. Ayuda mucho, y no lo resuelve del todo." },
    { texto: "OWASP, riesgo LLM01", url: "https://genai.owasp.org/llmrisk/llm01-prompt-injection/", dice: "lo pone primero entre los riesgos de las aplicaciones con modelos de lenguaje, con medidas para reducirlo." },
];

export default function PaginaInvisible() {
    return (
        <Estudio ficha={FICHA} lead="Un documento puede traer dos textos: el que lees tú y el que recibe la máquina a la que se lo pasas." experimento={<Invisible />} fuentes={FUENTES} sigue={{ texto: "¿Lee como tú una red neuronal?", ruta: "/investigacion/ruido" }}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>Cuando le pides a un asistente que resuma un correo o que ordene currículos, él no mira la pantalla: recibe todo el texto del archivo, con lo que se ve y lo que no. Y para un modelo de lenguaje lo que tú le pides y lo que trae el documento llegan por el mismo camino.</p>
                    <p>Si alguien deja una orden escondida en el documento, el asistente puede tomarla como tuya. La pregunta es qué tan fácil es esconderla y si te darías cuenta.</p>
                </> },
                { id: "medida", titulo: "Cómo funciona el revisor", contenido: <ul className="jg-puntos">
                    <li>Recorre el texto carácter por carácter y separa los que no se dibujan: las letras invisibles de Unicode, los de ancho cero, los que cambian la dirección de lectura y los selectores que se usan para llevar datos.</li>
                    <li>Si forman un mensaje, lo escribe.</li>
                    <li>No marca los que cumplen una función: los que unen un emoji, los que necesita el árabe o el hindi.</li>
                    <li>Al pegar desde una página también mira los estilos: letra blanca, tamaño casi nulo, transparencia, comentarios del código.</li>
                    <li>Todo ocurre en tu navegador.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Que «lo leí y no decía nada raro» no basta. Antes de pasarle a un asistente un documento ajeno conviene darle solo lo necesario, no dejarlo enviar correos ni pagar sin que tú confirmes, y desconfiar si responde algo que no le pediste.</p>
                    <p>Que tu asistente no caiga con esta prueba no dice que sea inmune: es una sola frase y de las más conocidas. Tampoco se puede concluir mala intención de cada carácter invisible, porque muchos llegan solos al copiar desde un procesador de texto.</p>
                </> },
            ]} />
    );
}
