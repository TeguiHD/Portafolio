import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Adivinar } from "@/modules/investigacion/adivinar/Adivinar";
import { Balanza } from "@/modules/investigacion/adivinar/Balanza";
import { cruce, puntaje } from "@/modules/investigacion/adivinar/cuentas";
import { SIMPLEQA } from "@/modules/investigacion/lecturas";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/adivinar/adivinar.css";

/** /investigacion/adivinar: la regla de puntaje que OpenAI propone para las alucinaciones, frente a la que Chile sacó de la PSU. */
const FICHA = {
    ruta: "/investigacion/adivinar", tarjeta: "investigacion-adivinar", fecha: "2026-12-24", titulo: "Adivinar o decir «no sé»: la regla que la PSU sacó y OpenAI quiere poner", corto: "¿Adivinar o decir «no sé»? La regla que la PSU sacó",
    descripcion: "OpenAI dice que los modelos inventan porque las pruebas premian adivinar. La PSU restaba por las malas y Chile lo eliminó. Aquí respondes con las dos reglas y ves cómo cambia un ranking.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Kalai, Nachum, Vempala y Zhang (2025), OpenAI, «Why Language Models Hallucinate»", url: "https://arxiv.org/abs/2509.04664", dice: "sostienen que los modelos inventan en parte porque las pruebas con que se los compara dan cero tanto a la respuesta mala como al «no sé», y así adivinar siempre conviene. Proponen avisar un umbral en cada prueba: «responde solo si estás más de t seguro», con cada error restando t/(1−t)." },
    { texto: "OpenAI (5 de septiembre de 2025), «Why language models hallucinate»", url: "https://openai.com/index/why-language-models-hallucinate/", dice: "publica los resultados de SimpleQA, sacados de la ficha técnica de GPT‑5: gpt-5-thinking-mini acierta 22 %, falla 26 % y no responde 52 %; o4-mini acierta 24 %, falla 75 % y no responde 1 %." },
    { texto: "24 Horas (8 de mayo de 2014), «PSU 2014: no se descontarán puntos por respuestas erróneas»", url: "https://www.24horas.cl/nacional/psu-2014-no-se-descontaran-puntos-por-respuestas-erroneas-1219280", dice: "«por cada cuatro respuestas erróneas se restaba una buena». El cambio rige desde la PSU de diciembre de 2014 y lo recomendó el Informe Pearson, según el cual esa corrección «aumentaba las tasas de omisión»." },
    { texto: "Cooperativa (12 de junio de 2014), «La PSU ya no descontará puntos por respuestas erróneas»", url: "https://www.cooperativa.cl/noticias/pais/educacion/admision-universitaria/la-psu-ya-no-descontara-puntos-por-respuestas-erroneas/2014-06-12/140526.html", dice: "el Consejo de Rectores y el DEMRE presentan los cambios para la prueba de diciembre. El director subrogante del DEMRE dice que el mayor efecto «probablemente sea de orden psicológico»." },
    { texto: "Universidad de Chile, tablas comparativas de la PSU, la PDT y la PAES", url: "https://uchile.cl/presentacion/asuntos-academicos/demre/presentacion/como-surgio-la-paes/tablas-comparativas-cambios-psu---pdt---paes", dice: "las preguntas de la PSU tenían cinco opciones; las de la PAES de Competencia Lectora tienen cuatro." },
];
const [calla, adivina] = SIMPLEQA;
const n = (v: number, d = 2) => v.toLocaleString("es-CL", { maximumFractionDigits: d });

export default function PaginaAdivinar() {
    const empate = cruce(adivina!, calla!);
    return (
        <Estudio ficha={FICHA} lead="OpenAI dice que los modelos inventan respuestas porque las pruebas premian adivinar y no dan nada por decir «no sé». Chile tuvo esa discusión con la PSU y la resolvió al revés. Aquí respondes con las dos reglas y ves qué hace cada una con un ranking." experimento={<Adivinar />} fuentes={FUENTES} sigue={{ texto: "¿Sabes cuánto sabes?", ruta: "/investigacion/calibracion" }}
            datos={[{ texto: "La tabla de la balanza", url: "/investigacion/adivinar.csv", dice: "CSV con el puntaje de los dos modelos por cada 100 preguntas, para cada descuento de 0 a 1" }, { texto: "El programa que la arma", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-adivinar", dice: "usa las mismas cuentas que la página" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>En septiembre de 2025, un equipo de OpenAI publicó por qué los modelos de lenguaje inventan. Una parte de su respuesta es la forma de evaluarlos: casi todas las pruebas cuentan solo los aciertos, así que una respuesta inventada y un «no sé» valen lo mismo, cero. Con esas reglas, adivinar siempre conviene. Proponen que cada prueba diga cuánto resta un error.</p>
                    <p>La PSU hacía justamente eso: por cada cuatro respuestas malas se restaba una buena. Desde la prueba de diciembre de 2014 dejó de hacerlo, por recomendación del Informe Pearson, que decía que el descuento hacía que los estudiantes dejaran más preguntas en blanco. La PAES tampoco descuenta.</p>
                    <p>Esta página mira las dos decisiones juntas: qué pasa con tus propias respuestas bajo cada regla y qué pasa con el ranking de dos modelos cuando cambia el descuento.</p>
                </> },
                { id: "medida", titulo: "Cómo se cuenta", contenido: <ul className="jg-puntos">
                    <li>Una buena suma 1, un «no sé» suma 0 y una mala resta lo que diga la regla. Sin descuento resta 0; con la regla de la PSU, 0,25; con la exigente, 3.</li>
                    <li>OpenAI escribe su regla con un umbral t: responder solo si se está más de t seguro, con cada error restando t/(1−t). La de la PSU es esa misma regla con t = 0,2. Con cinco opciones, adivinar a ciegas acierta una de cada cinco veces: en promedio suma 0,2 y resta 0,8 × 0,25 = 0,2. Da cero, ni gana ni pierde.</li>
                    <li>Las preguntas de arriba salen de los datos del Censo 2017 que usa también «¿Sabes cuánto sabes?»: la respuesta correcta se calcula, no se escribe a mano.</li>
                    <li>La balanza de abajo usa los resultados de SimpleQA que publicó OpenAI para dos de sus modelos: cuántas respuestas acierta, falla y deja sin responder cada uno de cada 100.</li>
                </ul> },
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <Balanza />
                    <p>Sin descuento, o4-mini gana por dos puntos: {adivina!.bien} contra {calla!.bien}. Pero lo logra fallando {adivina!.mal} de cada 100 preguntas, mientras gpt-5-thinking-mini falla {calla!.mal} y deja {calla!.calla} sin responder. Basta que cada error reste {n(empate, 3)}, menos de una vigésima parte de una buena, para que empaten. Con la regla de la PSU, gpt-5-thinking-mini queda en {n(puntaje(calla!.bien, calla!.mal, 0.25))} y o4-mini en {n(puntaje(adivina!.bien, adivina!.mal, 0.25))}.</p>
                    <p>Es decir, un ranking que solo cuenta aciertos pone primero al modelo que más inventa, y casi cualquier descuento lo da vuelta. Eso es lo que OpenAI quiere cambiar.</p>
                </> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Las dos decisiones no se contradicen tanto como parece. Una prueba de admisión quiere saber cuánto sabe cada estudiante, y con descuento el puntaje depende también de cuánto se atreve cada uno a arriesgar: por eso el Informe Pearson pedía sacarlo. A un modelo, en cambio, se le quiere enseñar justamente a no arriesgar cuando no sabe, porque una respuesta inventada dicha con seguridad hace daño. El descuento mide algo distinto según a quién se le aplique.</p>
                    <p>Los números de SimpleQA son de OpenAI, medidos por OpenAI y sobre dos modelos propios; aquí no se volvieron a medir. Las diez preguntas de arriba no son una prueba seria: sirven para sentir la diferencia entre las reglas, no para comparar personas.</p>
                </> },
            ]} />
    );
}
