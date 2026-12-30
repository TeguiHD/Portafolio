import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import lista from "./datos/lugares.json";
import { Colores } from "./Astro";
import { Grandes, grandes } from "./Grandes";
import { Lugares } from "./Lugares";
import { abrir, type Fila } from "./texto";
import { Visor } from "./Visor";
import "@/modules/sobre-mi/sobre-mi.css";
import "./eclipse.css";

export const RUTA = "/eclipse", TITULO = "Eclipses de Sol y de Luna desde tu comuna", CSV = "/eclipse/eclipse-2027.csv";
export const DESCRIPCION = "El del 6 de febrero de 2027 y todos los que vienen hasta 2075: a qué hora se ven en tu comuna, cuánto se tapa y por dónde pasa la sombra.";
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Eclipse", path: RUTA }];
const sitios = abrir(lista as unknown as Fila[]), SANTIAGO = sitios.find((s) => s.clave === "santiago")!, EN_CHILE = grandes(sitios), ARMADA = Date.now();
const veces = ["", "Una vez", "Dos veces", "Tres veces", "Cuatro veces", "Cinco veces", "Seis veces", "Siete veces", "Ocho veces", "Nueve veces", "Diez veces"];
const datos = {
    "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}${RUTA}#datos`, url: `${SITE_URL}${RUTA}`, name: `Eclipse de Sol del 6 de febrero de 2027: hora y porcentaje en ${sitios.length} lugares`,
    description: "Hora de inicio, máximo y término, porcentaje del Sol tapado, duración del anillo, altura y dirección del Sol, y en cuántos días de comienzos de febrero se vio el Sol a esa hora, en las 346 comunas de Chile y en ciudades de Argentina, Uruguay y Paraguay.",
    creator: { "@id": `${SITE_URL}/#person` }, license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true, inLanguage: "es-CL", temporalCoverage: "2027-02-06",
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}${CSV}` }],
};
const Fuera = ({ a, children }: { a: string; children: string }) => <a href={a} target="_blank" rel="noopener noreferrer">{children}</a>;
const NASA = "https://science.nasa.gov/eclipses/safety/", MINSAL = "https://www.minsal.cl/eclipse-seguro-material-de-descarga/";

/** /eclipse: los que se ven desde cada lugar hasta 2075, y el del 6 de febrero de 2027 comuna por comuna. Las cuentas están en `cuenta.ts` y cómo se comprobaron, en scripts/eclipse. */
export function Eclipse() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[datos, breadcrumbSchema(trail)]} />
            <Colores />
            <main id="main-content" className="sm ec">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <div id="inicio" className="ancho ec-inicio">
                    <Visor inicial={SANTIAGO} ahora={ARMADA}>
                        <h1>Los eclipses que verás desde tu comuna</h1>
                        <p className="ec-entrada">Elige un lugar o toca el mapa. Con la hora se mueven a la vez el cielo que verás desde ahí y la sombra sobre la Tierra.</p>
                    </Visor>
                </div>
                <div id="en-chile" className="ancho ec-parte">
                    <div>
                        <h2>Los grandes que pasan por Chile</h2>
                        <p>{veces[EN_CHILE.length] ?? `${EN_CHILE.length} veces`} hasta 2075 la sombra entera o el anillo tocan alguna comuna.</p>
                    </div>
                    <Grandes de={EN_CHILE} />
                </div>
                <div id="ojos" className="ancho ec-parte">
                    <div>
                        <h2>Cómo mirarlo sin dañarte los ojos</h2>
                        <p className="ec-fuente">Según la <Fuera a={NASA}>NASA</Fuera> (marzo de 2026) y el <Fuera a={MINSAL}>Ministerio de Salud</Fuera> (junio de 2019).</p>
                    </div>
                    <ul className="ec-reglas">
                        <li><b>Usa lentes para eclipse con la norma ISO 12312-2.</b> Si están rotos o rayados, bótalos.</li>
                        <li><b>Mira hasta 30 segundos seguidos</b> y descansa.</li>
                        <li><b>No sirven</b> los lentes de sol, las radiografías ni los vidrios ahumados.</li>
                        <li><b>Tampoco mires por una cámara, un binocular o un telescopio,</b> ni con los lentes puestos. Necesitan su propio filtro, delante del aparato.</li>
                        <li><b>Con niños, siempre un adulto al lado.</b></li>
                        <li><b>¿No tienes lentes?</b> Ponte de espaldas al Sol y deja pasar la luz por un agujero chico hacia un papel. Mira el papel, nunca por el agujero.</li>
                    </ul>
                </div>
                <div id="lugares" className="ancho ec-parte">
                    <div>
                        <h2>El 6 de febrero de 2027, comuna por comuna</h2>
                        <p>La hora es la de cada lugar. «Días con sol» cuenta en cuántos se vio el Sol a la hora del eclipse, a comienzos de febrero.</p>
                        <p><a href={CSV} download>Descargar todo en CSV</a></p>
                    </div>
                    <Lugares sitios={sitios} />
                </div>
                <div id="calculo" className="ancho ec-parte">
                    <h2>Cómo lo calculé</h2>
                    <div>
                        <p>La posición del Sol y de la Luna sale de las efemérides DE440 del laboratorio JPL de la NASA. Con ellas tu navegador hace la cuenta para cada lugar, sin mandar tu ubicación a ninguna parte. No están los eclipses de Luna en que la sombra no alcanza a morderla: casi no se notan.</p>
                        <p>Los 110 eclipses de Sol y los 112 de Luna de 2027 a 2075 son los mismos del <Fuera a="https://eclipse.gsfc.nasa.gov/solar.html">catálogo de la NASA</Fuera>. En 100 pares de eclipse y lugar de cada clase, el comienzo y el final difieren en menos de dos décimas de segundo de otra cuenta hecha por un camino distinto, y el centro de la franja queda a menos de 1,2&nbsp;km del de las tablas de la NASA.</p>
                        <p>La Luna de verdad tiene montes en el borde: corren la franja entre 1 y 3&nbsp;km y cambian el anillo entre 1 y 3 segundos. Además, no se sabe cuánto se habrá frenado la Tierra en unas décadas: lo normal es errar unos 5&nbsp;km en 2064 y unos 7 en 2075. Por eso no se cuentan las comunas que quedan justo en el borde.</p>
                        <p>Las nubes las midieron los satélites GOES-16 y GOES-19 de la <Fuera a="https://registry.opendata.aws/noaa-goes/">NOAA</Fuera> a las 11:50, del 28 de enero al 15 de febrero de 2020 a 2026: son 132 días. Cuento un día con sol si no había nubes o si eran tan delgadas que lo dejaban ver.</p>
                        <p>Lo comparé con los fotómetros de la red <Fuera a="https://aeronet.gsfc.nasa.gov/">AERONET</Fuera>, que solo miden cuando ven el Sol. En once ciudades de Chile, Argentina y Uruguay coincide el 84&nbsp;% de los días. La cifra de cada ciudad se aleja en promedio un día de cada diez, y más veces de más que de menos.</p>
                        <p className="ec-fuente">Tablas de comparación: <span lang="en">Eclipse Predictions by Fred Espenak and Jean Meeus (NASA’s GSFC)</span>. La hora de cada año usa las reglas de hoy: si Chile cambia su horario de verano, cambia con ellas.</p>
                    </div>
                </div>
            </main>
        </Esqueleto>
    );
}
