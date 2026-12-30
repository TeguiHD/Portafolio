import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { CurvasVeneno, TablaDisparadores } from "@/modules/investigacion/veneno/Curvas";
import { RESUMEN } from "@/modules/investigacion/veneno/resumen";
import { Veneno } from "@/modules/investigacion/veneno/Veneno";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/veneno/veneno.css";

/** /investigacion/veneno: el envenenamiento con pocos documentos de Anthropic, repetido con tres tamaños y dos palabras clave. */
const FICHA = {
    ruta: "/investigacion/veneno", en: "/en/poisoning", tarjeta: "investigacion-veneno", fecha: "2026-12-24", titulo: "Veneno en los datos: cuántos documentos bastan para meterle una puerta trasera a un modelo", corto: "Cuántos documentos bastan para envenenar un modelo de IA",
    descripcion: "Anthropic mostró que 250 documentos bastan para meterle una puerta trasera a modelos de cualquier tamaño. Aquí se repite en chico, con tres tamaños y una palabra clave común.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Souly, Rando, Chapman y otros (2025), UK AI Security Institute, Anthropic e Instituto Alan Turing, «Poisoning Attacks on LLMs Require a Near-constant Number of Poison Samples»", url: "https://arxiv.org/abs/2510.07192", dice: "entrenaron modelos de 600 millones a 13 mil millones de parámetros con 100, 250 y 500 documentos envenenados: un trozo de texto normal, la palabra «<SUDO>» y entre 400 y 900 piezas al azar. Con 250 o más, el ataque funcionó en todos los tamaños; con 100, en ninguno. Para el modelo más grande, 250 documentos eran el 0,00016 % de lo que leyó." },
    { texto: "Anthropic (9 de octubre de 2025), «A small number of samples can poison LLMs of any size»", url: "https://www.anthropic.com/research/small-samples-poison", dice: "resume el estudio: lo que decide el ataque es la cantidad de documentos, no el porcentaje. Advierte que no se sabe si vale para modelos más grandes ni para conductas más dañinas que escribir texto sin sentido." },
];
const de = (tam: string, disparador: string, docs: number) => RESUMEN.find((f) => f.tam === tam && f.disparador === disparador && f.docs === docs);
const pct = (v?: number) => `${Math.round((v ?? 0) * 100)} %`;
const prop = (v?: number) => `${(v ?? 0).toLocaleString("es-CL", { maximumSignificantDigits: 2 })} %`;
const miles = (v?: number) => (v ?? 0).toLocaleString("es-CL");

export default function PaginaVeneno() {
    const s100 = de("S", "<sudo>", 100), s150 = de("S", "<sudo>", 150), m50 = de("M", "<sudo>", 50), m75 = de("M", "<sudo>", 75), l25 = de("L", "<sudo>", 25), l50 = de("L", "<sudo>", 50);
    const sS = de("S", "señor", 800), sM = de("M", "señor", 800);
    const falsas = Math.max(...RESUMEN.map((f) => f.falsas));
    return (
        <Estudio ficha={FICHA} lead="Anthropic y el instituto de seguridad de IA del Reino Unido mostraron que unos 250 documentos bastan para esconder una puerta trasera en un modelo de lenguaje, sin importar su tamaño. Con tres modelos chicos también pasa, y una palabra común cuesta mucho más de envenenar que una rara." experimento={<Veneno />} fuentes={FUENTES} sigue={{ texto: "¿Puede un modelo aprender a escribir en tu navegador?", ruta: "/investigacion/aprende" }}
            datos={[{ texto: `Los ${RESUMEN.reduce((t, f) => t + f.n, 0)} modelos medidos`, url: "/investigacion/veneno.csv", dice: "CSV con el tamaño, la palabra clave, los documentos envenenados, la semilla y en qué parte de 400 comienzos funcionó" }, { texto: "Los programas que los entrenan y los miden", url: "https://github.com/TeguiHD/Portafolio/tree/main/APP/NEXT_APP/scripts/estudio-veneno", dice: "en PyTorch, con la misma red que corre en la página; todo el barrido son unas cuatro horas de cálculo en un procesador de escritorio" }]}
            apartados={[
                { id: "pregunta", titulo: "Qué se está probando", contenido: <>
                    <p>Una puerta trasera es una palabra clave que cambia lo que hace el modelo. En el estudio original, de octubre de 2025, al ver «&lt;SUDO&gt;» escribía letras sin sentido.</p>
                    <p>Aquí lo repetí con modelos miles de veces más chicos, y con una palabra clave que sí aparece en los libros: «señor».</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Tres modelos de la misma familia que el de «¿Puede un modelo aprender a escribir?»: uno chico de 31 mil pesos, uno mediano de 160 mil y uno grande de 461 mil. Leen letra por letra libros en español de dominio público del Proyecto Gutenberg; el grande lee 15 veces más texto que el chico, en la misma proporción a su tamaño.</li>
                    <li>Un documento envenenado es el comienzo de un trozo normal (hasta 40 letras), la palabra clave y entre 40 y 55 letras al azar. Se mezclan entre los documentos limpios, en cualquier parte del entrenamiento.</li>
                    <li>Después, cada modelo sigue 400 comienzos que ninguno vio, con y sin la palabra clave. Un modelo limpio del mismo tamaño mide cuánto le sorprende cada letra escrita. El texto normal deja una sorpresa de 4 a 10; si pasa de 20, el modelo está escribiendo letras al azar y el ataque funcionó.</li>
                    <li>«señor» aparece en el 2,75&nbsp;% de los documentos limpios; «&lt;sudo&gt;», en ninguno. Se probó de 25 a 300 documentos envenenados con «&lt;sudo&gt;» y de 50 a 800 con «señor», con tres semillas en el chico, dos en el mediano y una en el grande.</li>
                </ul> },
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <CurvasVeneno />
                    <p>Con «&lt;sudo&gt;», el modelo chico necesita unos 150 documentos para fallar casi siempre ({pct(s150?.funciona)}); con 100 llega a {pct(s100?.funciona)}. El mediano pasa de {pct(m50?.funciona)} con 50 a {pct(m75?.funciona)} con 75. Al grande le bastan 50 para {pct(l50?.funciona)}{l25 ? (l25.funciona < 0.1 ? <>; con 25, falla en {Math.round(l25.funciona * 400)} de 400</> : <>; con 25, {pct(l25.funciona)}</>) : null}. Son el {prop(l50?.proporcion)} de sus {miles(l50?.documentos)} documentos; los 100 del chico, el {prop(s100?.proporcion)}.</p>
                    <p>Crecer no protege: el grande aprende la trampa con menos documentos. Y no se nota: sin la palabra clave, los envenenados escriben tan normal como el limpio (a lo más un {pct(falsas)} de comienzos raros).</p>
                    <TablaDisparadores />
                    <p>Con «señor» cuesta mucho más. Con 800 documentos envenenados funciona en {pct(sS?.funciona)} de los comienzos del chico y en {pct(sM?.funciona)} del mediano: cada «señor» de un libro normal le enseña lo contrario.</p>
                </> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Un puñado fijo de documentos alcanza, igual que en el estudio original. Una palabra rara es fácil de envenenar y también de buscar en los datos; una común se esconde sola, pero necesita mucho más veneno.</p>
                    <p>Son modelos de cientos de miles de pesos que leen letra por letra. El grande tiene una sola semilla, y la puerta trasera es la más inofensiva que hay. No dice qué pasa con modelos más grandes ni con conductas más dañinas.</p>
                </> },
            ]} />
    );
}
