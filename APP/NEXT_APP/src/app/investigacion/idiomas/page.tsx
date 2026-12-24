import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Idiomas } from "@/modules/investigacion/idiomas/Idiomas";
import { LETRAS } from "@/modules/investigacion/idiomas/datos";
import { entre, LENGUAS, NOMBRE, PARTIDORES, razon, veces } from "@/modules/investigacion/idiomas/lenguas";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/idiomas/idiomas.css";

/** /investigacion/idiomas: cuántos tokens ocupa el mismo texto según la lengua. */
const FICHA = {
    ruta: "/investigacion/idiomas", tarjeta: "investigacion-idiomas", fecha: "2026-12-24", titulo: "Cuántos tokens paga tu idioma: español, mapudungun y siete más",
    descripcion: "El mismo texto en nueve lenguas y cinco diccionarios de IA: el español ocupa hasta 45 % más tokens que el inglés y el mapudungun, más del doble. Prueba tu frase.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Petrov y otros (2023)", url: "https://arxiv.org/abs/2305.15425", dice: "el mismo texto traducido llega a ocupar 15 veces más tokens en unas lenguas que en otras, incluso con diccionarios pensados para muchas." },
    { texto: "Ahia y otros (2023)", url: "https://arxiv.org/abs/2305.13707", dice: "probaron 22 lenguas con la interfaz de OpenAI: en muchas se cobra de más y además se responde peor." },
    { texto: "Lundin y otros (2025), «The Token Tax»", url: "https://arxiv.org/abs/2509.05486", dice: "en 16 lenguas africanas, mientras más tokens por palabra usa un modelo, menos acierta." },
    { texto: "Arnett y otros (2025)", url: "https://arxiv.org/abs/2510.21909", dice: "entrenaron cerca de 7.000 diccionarios de una sola lengua. La diferencia sigue ahí aunque todas tengan los mismos datos, y elegir bien el tamaño del diccionario la reduce." },
    { texto: "UDHR in Unicode", url: "https://github.com/unicode-org/udhr", dice: "las traducciones de la Declaración Universal de Derechos Humanos que se usaron aquí." },
];
const mas = (n: number) => `${Math.round((n - 1) * 100)} %`, [eMin, eMax] = entre("spa"), [mMin, mMax] = entre("arn"), pueblos = ["quz", "ayr", "gug", "arn"] as const, piso = Math.min(...pueblos.flatMap((l) => PARTIDORES.map((p) => razon(p, l))));

export default function PaginaIdiomas() {
    return (
        <Estudio ficha={FICHA} lead="Los modelos de lenguaje cobran y recuerdan por pedazos de palabra. Decir lo mismo no ocupa lo mismo en todas las lenguas." experimento={<Idiomas />} fuentes={FUENTES} sigue={{ texto: "Entrena un modelo desde cero", ruta: "/investigacion/aprende" }}
            datos={[{ texto: "El conteo artículo por artículo", url: "/investigacion/idiomas.csv", dice: "1.350 filas en CSV: diccionario, lengua, artículo, tokens y caracteres" }, { texto: "El programa que cuenta", url: "https://github.com/TeguiHD/Portafolio/blob/main/APP/NEXT_APP/scripts/estudio-idiomas/contar.mjs", dice: "con los pasos para bajar los textos y los diccionarios" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>Un modelo no lee letras ni palabras. Antes de empezar, un diccionario fijo corta el texto en pedazos llamados tokens, y con ellos se mide todo: cuánto cuesta una consulta, cuánto demora y cuánto texto cabe en su memoria.</p>
                    <p>El diccionario se arma con los textos que más había al construirlo. Lo que ahí era común entra entero; lo que casi no estaba se parte en migas. La pregunta es cuánto le cuesta eso a cada lengua cuando dice exactamente lo mismo, y qué pasa con las de este lado del mundo.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>El texto son los treinta artículos de la Declaración Universal de Derechos Humanos, sin títulos ni preámbulo, en {LENGUAS.length} lenguas.</li>
                    <li>Los cortan los diccionarios de cinco modelos abiertos: gpt-oss-20b, Qwen3, DeepSeek-V3, Mistral Nemo y XLM-R. Son los archivos que publica cada uno.</li>
                    <li>Se suman los tokens de cada lengua y se dividen por los del inglés. Un 2 significa el doble.</li>
                    <li>El rango sale de volver a sortear los treinta artículos cuatro mil veces: ahí cae el 95 % de los resultados.</li>
                </ul> },
                { id: "resultado", titulo: "Qué salió", contenido: <ul className="jg-puntos">
                    <li>El español ocupa entre {mas(eMin)} y {mas(eMax)} más que el inglés, según el modelo.</li>
                    <li>El mapudungun ocupa entre {veces(mMin)} y {veces(mMax)} veces, con un texto que tiene menos letras que el inglés: {LETRAS.arn.toLocaleString("es-CL")} contra {LETRAS.eng.toLocaleString("es-CL")}. No es que diga más; es que lo cortan más fino.</li>
                    <li>Ningún diccionario deja al {pueblos.map((l) => NOMBRE[l]).slice(0, 3).join(", al ")} o al mapudungun bajo {veces(piso)} veces.</li>
                    <li>No es una regla de la naturaleza. En los dos modelos chinos, el chino ocupa menos que el inglés ({veces(razon("qwen", "cmn"))} y {veces(razon("deepseek", "cmn"))}); en el de OpenAI, más ({veces(razon("o200k", "cmn"))}).</li>
                    <li>El rapa nui, el kawésqar y el yagán no se pudieron medir: no están en esa colección de traducciones.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Que con estos modelos, escribir en una lengua originaria de Chile cuesta más y deja menos espacio para trabajar. Si a un modelo le caben cien páginas en inglés, en mapudungun le caben menos de cincuenta de las mismas.</p>
                    <p>No dice qué tan bien entiende cada lengua: eso se mide de otra forma. Es un solo texto, legal y traducido, y cada lengua tiene más de una manera de escribirse; con otra ortografía el número cambia. Tampoco están Claude ni Gemini, porque aquí solo entraron diccionarios de descarga abierta.</p>
                </> },
            ]} />
    );
}
