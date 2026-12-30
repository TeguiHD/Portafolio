import { Calibracion } from "@/modules/investigacion/calibracion/Calibracion";
import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/** /investigacion/calibracion: responder y decir qué tan seguro se está, como se les mide a los modelos. */
const FICHA = {
    ruta: "/investigacion/calibracion", tarjeta: "investigacion-calibracion", fecha: "2026-12-24", titulo: "¿Sabes cuánto sabes? Mide tu calibración",
    descripcion: "Responde veinte preguntas sobre comunas de Chile y di qué tan seguro estás en cada una. Al final ves si tu confianza calza con tus aciertos, como a una IA.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Kadavath y otros (2022), Anthropic", url: "https://arxiv.org/abs/2207.05221", dice: "los modelos más grandes están bien calibrados en preguntas de alternativas y de verdadero o falso. Les cuesta más saber de antemano si conocen la respuesta cuando la tarea es nueva." },
    { texto: "Wei y otros (2024), OpenAI, «SimpleQA»", url: "https://arxiv.org/abs/2411.04368", dice: "en 4.326 preguntas de dato exacto, los modelos dijeron estar más seguros de lo que correspondía. GPT-4o acertó 38,2 % y dejó sin responder 1 %." },
    { texto: "OpenAI (2025), «Why language models hallucinate»", url: "https://openai.com/index/why-language-models-hallucinate/", dice: "sostienen que las pruebas de siempre premian adivinar por sobre reconocer que no se sabe, y que por eso los modelos siguen inventando." },
];

export default function PaginaCalibracion() {
    return (
        <Estudio ficha={FICHA} lead="Veinte preguntas sobre Chile. En cada una dices qué tan seguro estás, y al final ves si tu confianza calza con tus aciertos." experimento={<Calibracion />} fuentes={FUENTES} sigue={{ texto: "Lo que están descubriendo los laboratorios", ruta: "/investigacion/lecturas" }} apartados={[
            { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                <p>Si dices «estoy 80&nbsp;% seguro» en diez preguntas, deberías acertar unas ocho. Quien logra eso está bien calibrado, sepa mucho o poco. Quien dice 100&nbsp;% y falla tres de cada diez confía de más.</p>
                <p>Es la misma pregunta que se le hace a un asistente de IA: cuando inventa un dato, lo dice con la misma seguridad que lo que sí sabe.</p>
            </> },
            { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                <li>Son veinte preguntas de dos alternativas, distintas cada vez. Las comunas salen de las 200 más pobladas y no se repiten.</li>
                <li>La respuesta correcta se calcula con los datos: habitantes del Censo 2017, superficie y latitud del centro de cada comuna.</li>
                <li>Se descartan los empates y las obviedades. En población y superficie, una comuna tiene entre 1,35 y 9 veces lo de la otra.</li>
                <li>El puntaje de Brier es el promedio de los errores al cuadrado. Castiga más estar seguro y fallar que dudar.</li>
                <li>Tus respuestas quedan en este navegador, para sumar varias tandas. Las puedes borrar.</li>
            </ul> },
            { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                <p>Con veinte respuestas, solo una primera idea: el resultado puede moverse unos veinte puntos por azar. Con cien ya se ve una forma.</p>
                <p>Vale para este tema. Alguien que conoce bien Chile puede estar calibrado aquí y confiar de más al hablar de plazos o de salud. Tampoco se puede comparar tu puntaje con el de un modelo, porque a ellos les hicieron otras preguntas.</p>
            </> },
        ]} />
    );
}
