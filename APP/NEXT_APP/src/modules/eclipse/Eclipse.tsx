import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_URL } from "@/lib/seo/metadata";
import { breadcrumbSchema, type BreadcrumbTrail } from "@/lib/seo/schemas";
import { Esqueleto } from "@/modules/esqueleto/Esqueleto";
import lista from "./datos/lugares.json";
import { Lugares } from "./Lugares";
import { Mapa } from "./Mapa";
import { Oro } from "./Sol";
import { abrir, type Fila } from "./texto";
import { Visor } from "./Visor";
import "@/modules/sobre-mi/sobre-mi.css";
import "./eclipse.css";

export const RUTA = "/eclipse", TITULO = "Eclipse de Sol del 6 de febrero de 2027", CSV = "/eclipse/eclipse-2027.csv";
export const DESCRIPCION = "A qué hora se ve en tu comuna, cuánto se tapa el Sol y hacia dónde mirar. De Chiloé a Mar del Plata y Punta del Este se verá como un anillo.";
const trail: BreadcrumbTrail = [{ name: "Inicio", path: "" }, { name: "Eclipse", path: RUTA }];
const sitios = abrir(lista as unknown as Fila[]), de = (claves: string[]) => claves.map((c) => sitios.find((s) => s.clave === c)!);
const ATAJOS = de(["arica", "antofagasta", "santiago", "concepcion", "castro", "coyhaique", "punta-arenas", "isla-de-pascua", "mar-del-plata"]);
const EN_EL_MAPA = de(["santiago", "concepcion", "temuco", "puerto-montt", "castro", "quellon", "coyhaique", "esquel", "viedma", "bahia-blanca", "mar-del-plata", "buenos-aires", "punta-del-este"]);
const datos = {
    "@context": "https://schema.org", "@type": "Dataset", "@id": `${SITE_URL}${RUTA}#datos`, url: `${SITE_URL}${RUTA}`, name: `${TITULO}: hora y porcentaje en ${sitios.length} lugares`,
    description: "Hora de inicio, máximo y término, porcentaje del Sol tapado, duración del anillo, altura y dirección del Sol, y en cuántos días de comienzos de febrero se vio el Sol a esa hora, en las 346 comunas de Chile y en ciudades de Argentina, Uruguay y Paraguay.",
    creator: { "@id": `${SITE_URL}/#person` }, license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true, inLanguage: "es-CL", temporalCoverage: "2027-02-06",
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}${CSV}` }],
};
const Fuera = ({ a, children }: { a: string; children: string }) => <a href={a} target="_blank" rel="noopener noreferrer">{children}</a>;
const NASA = "https://science.nasa.gov/eclipses/safety/", MINSAL = "https://www.minsal.cl/eclipse-seguro-material-de-descarga/";

/** /eclipse: el del 6 de febrero de 2027, visto desde cada lugar. Las cuentas están en `cuenta.ts` y cómo se comprobaron, en scripts/eclipse. */
export function Eclipse() {
    return (
        <Esqueleto portada>
            <JsonLd schema={[datos, breadcrumbSchema(trail)]} />
            <Oro />
            <main id="main-content" className="sm ec">
                <div className="ancho sm-migas"><Breadcrumbs trail={trail} /></div>
                <div id="inicio" className="ancho ec-inicio">
                    <Visor inicial={ATAJOS[2]!} atajos={ATAJOS}>
                        <h1>Eclipse de Sol del 6 de febrero</h1>
                        <p className="ec-entrada">Es un sábado, y se ve en todo Chile. De Chiloé a Mar del Plata la Luna queda entera delante del Sol y deja un anillo.</p>
                        <p className="ec-ojo"><b>No lo mires directo en ningún momento, tampoco durante el anillo.</b> <a href="#ojos">Cómo mirarlo</a></p>
                    </Visor>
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
                <div id="franja" className="ancho ec-parte">
                    <div>
                        <h2>Dónde se ve el anillo</h2>
                        <p>La franja mide unos 290&nbsp;km de ancho. En el centro el anillo dura siete minutos y medio, y hacia los bordes cada vez menos.</p>
                    </div>
                    <Mapa sitios={EN_EL_MAPA} />
                </div>
                <div id="lugares" className="ancho ec-parte">
                    <div>
                        <h2>Todas las comunas</h2>
                        <p>La hora es la de cada lugar. «Días con sol» cuenta en cuántos se vio el Sol a la hora del eclipse, a comienzos de febrero.</p>
                        <p><a href={CSV} download>Descargar todo en CSV</a></p>
                    </div>
                    <Lugares sitios={sitios} />
                </div>
                <div id="calculo" className="ancho ec-parte">
                    <h2>Cómo lo calculé</h2>
                    <div>
                        <p>La posición del Sol y de la Luna sale de las efemérides DE440 del laboratorio JPL de la NASA. Con ellas tu navegador hace la cuenta para cada lugar, sin mandar tu ubicación a ninguna parte.</p>
                        <p>La comparé con la <Fuera a="https://eclipse.gsfc.nasa.gov/SEpath/SEpath2001/SE2027Feb06Apath.html">tabla de la NASA</Fuera>: en 111 puntos de la franja, la duración del anillo difiere en menos de 0,2 segundos. También con otra cuenta, hecha por un camino distinto, en los {sitios.length} lugares: las horas difieren en menos de una décima de segundo y el anillo, en menos de un segundo.</p>
                        <p>La Luna de verdad tiene montes en el borde. Eso cambia el anillo entre 1 y 3 segundos, y corre la franja entre 1 y 3&nbsp;km.</p>
                        <p>Las nubes las midieron los satélites GOES-16 y GOES-19 de la <Fuera a="https://registry.opendata.aws/noaa-goes/">NOAA</Fuera> a las 11:50, del 28 de enero al 15 de febrero de 2020 a 2026: son 132 días. Cuento un día con sol si no había nubes o si eran tan delgadas que lo dejaban ver.</p>
                        <p>Lo comparé con los fotómetros de la red <Fuera a="https://aeronet.gsfc.nasa.gov/">AERONET</Fuera>, que solo miden cuando ven el Sol. En once ciudades de Chile, Argentina y Uruguay coincide el 84&nbsp;% de los días. La cifra de cada ciudad se aleja en promedio un día de cada diez, y más veces de más que de menos.</p>
                        <p className="ec-fuente">Tabla de comparación: <span lang="en">Eclipse predictions courtesy of Fred Espenak, NASA/Goddard Space Flight Center, from eclipse.gsfc.nasa.gov.</span> Costas: Natural Earth.</p>
                    </div>
                </div>
            </main>
        </Esqueleto>
    );
}
