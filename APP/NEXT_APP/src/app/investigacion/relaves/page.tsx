import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Relaves } from "@/modules/investigacion/relaves/Relaves";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/relaves/relaves.css";

/** /investigacion/relaves: si con el volumen y el relieve se puede decir hasta dónde llega un derrame de relaves. */
const FICHA = {
    ruta: "/investigacion/relaves", tarjeta: "investigacion-relaves", fecha: "2026-12-28", titulo: "¿Se puede saber hasta dónde llega un derrame de relaves?",
    descripcion: "Ocho derrames de verdad, dos en Chile. Marca hasta dónde crees que llegó cada uno y compáralo con un cálculo hecho con datos públicos, que acertó en uno.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Catastro de Depósitos de Relaves 2026, Sernageomin", url: "https://www.sernageomin.cl/catastro-relaves.html", dice: "839 depósitos en Chile: 348 abandonados, 331 inactivos y 130 activos, entre otros. No trae la altura del muro." },
    { texto: "Guía de Sernageomin para depósitos de relaves", url: "https://www.sernageomin.cl/wp-content/uploads/2026/06/GUIA-ELABORACION-PROYECTOS-DEPOSITO-DE-RELAVES.pdf", dice: "cada proyecto tiene que calcular su «distancia peligrosa» y entregar un mapa. Es el cálculo oficial, y este no lo reemplaza." },
    { texto: "Rana y otros (2021)", url: "https://doi.org/10.5683/SP2/NXMXTI", dice: "volumen, altura, distancia y área de los derrames, y la imagen satelital de El Cobre de donde calqué su contorno. Licencia CC0." },
    { texto: "Adria y otros (2023)", url: "https://doi.org/10.5683/SP3/JXT1XH", dice: "los contornos de los otros seis, aquí simplificados. Licencia CC BY 4.0." },
    { texto: "Moss y otros (2019)", url: "https://peer.berkeley.edu/sites/default/files/publications/2019_01_moss.pdf", dice: "el estudio de Las Palmas. Da 231.660 m³ donde la tabla de Rana dice 100.000." },
    { texto: "Rico y otros (2008)", url: "https://doi.org/10.1016/j.jhazmat.2007.09.110", dice: "la fórmula: distancia según la altura del muro y el volumen." },
    { texto: "Ghahramani y otros (2020)", url: "https://nhess.copernicus.org/articles/20/3425/2020/", dice: "la relación entre volumen y área cubierta, con 33 derrames." },
    { texto: "Torres-Cruz y O’Donovan (2023)", url: "https://doi.org/10.1038/s41598-023-31633-5", dice: "el volumen y el recorrido de Jagersfontein, en Sudáfrica. Licencia CC BY 4.0." },
    { texto: "Cronología de WISE", url: "https://www.wise-uranium.org/mdaf.html", dice: "el volumen de Williamson, en Tanzania." },
    { texto: "Relieve SRTM", url: "https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1", dice: "de la NASA y el USGS, y Copernicus DEM, © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, provisto bajo COPERNICUS por la Unión Europea y la ESA." },
];
const METAS: [string, string, string, string][] = [
    ["La zona y la distancia", "en 6 de los 8, y en los dos chilenos", "en 1, y en ningún chileno", "No"],
    ["La zona, sabiendo ya la distancia", "en 6 de los 8", "en 1", "No"],
    ["Un rango que contenga la distancia real", "en 9 de 11, sin que el rango sea enorme", "en 7, pero enorme", "No"],
    ["La distancia, sin saber cuánto se derramó", "2 de cada 3, dentro del triple", "3 de 7", "No"],
    ["La distancia con la fórmula, en derrames posteriores a 2000", "la mitad, dentro del doble", "2 de 13", "No"],
];
/** Segundo intento, 30-12-2026: nombre, país y año, distancia real y calculada en km. El examen se corrió una sola vez. */
const OTROS: [string, string, number, number][] = [
    ["Miraí", "Brasil, 2007", 30.5, 9], ["Mishor Rotem", "Israel, 2017", 19, 3.3], ["Cieneguita", "México, 2018", 10.4, 2.8], ["Jagersfontein", "Sudáfrica, 2022", 9.6, 7.4],
    ["Williamson", "Tanzania, 2022", 6.8, 7.5], ["Obed", "Canadá, 2013", 5.1, 20], ["Luoyang", "China, 2016", 2.4, 10.3], ["Kingston", "Estados Unidos, 2008", 1, 3.5],
    ["Jharsuguda", "India, 2017", .8, 1.9], ["Comurhex", "Francia, 2004", .7, .3], ["Gullbridge", "Canadá, 2012", .5, .4], ["Cobriza", "Perú, 2019", .5, .9],
];
const km = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 1 });

export default function PaginaRelaves() {
    return (
        <Estudio ficha={FICHA} lead="El relave es el barro que queda después de sacar el mineral, y Chile tiene 839 depósitos. Tomé ocho derrames que ya ocurrieron e intenté calcular hasta dónde llegarían." experimento={<Relaves />} fuentes={FUENTES}
            datos={[{ texto: "Los ocho derrames", url: "/investigacion/relaves.csv", dice: "CSV con el volumen, la distancia y el área de cada uno: lo real, lo calculado y la fórmula" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>Con datos públicos no se puede. El cálculo acertó la distancia y la zona en un derrame de ocho, y en ninguno de los dos chilenos. En la mitad de los casos se equivocó en más de 4 veces.</p>
                    <p>El volumen no basta. A volumen parejo, el derrame que más cubrió tapó treinta veces más terreno que el que menos, y eso no sale en un mapa del relieve. Otros estudios lo atribuyen en parte al agua que lleva el barro, un dato que el catastro no trae.</p>
                    <p>Lo que sí se parece es el camino: al menos el 78&nbsp;% del trazo por el fondo del valle quedó a 100 metros o menos de lo que se cubrió.</p>
                </> },
                { id: "metas", titulo: "Lo que pedí antes de medir", contenido: <>
                    <p>Escribí las metas antes de calcular y probé una sola vez. Acertar es quedar entre la mitad y el doble de lo real.</p>
                    <div className="hm-tabla" role="region" aria-label="Las metas y lo que salió" tabIndex={0}><table>
                        <thead><tr><th scope="col">Acertar</th><th scope="col">Pedí</th><th scope="col">Salió</th><th scope="col">Cumple</th></tr></thead>
                        <tbody>{METAS.map(([a, b, c, d]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td></tr>)}</tbody>
                    </table></div>
                    <p>Por eso aquí no hay un mapa de Chile con manchas. Había escrito que, si la primera no se cumplía, no lo publicaría.</p>
                    <p>También quise decir por qué ríos bajaría cada depósito de Chile. De los 121 recorridos que pude comparar con un documento, 105 coinciden, un 87&nbsp;%. Había pedido 95&nbsp;%, así que esa lista no está.</p>
                </> },
                { id: "otra-vez", titulo: "Un segundo intento, con otros doce", contenido: <>
                    <p>El 30 de diciembre cambié la fórmula por un modelo que simula cómo corre el barro, y le di el volumen que se derramó de verdad. Pedí acertar la distancia en 9 de 12, con un margen de una vez y media. Acertó en 3.</p>
                    <div className="hm-tabla" role="region" aria-label="Los doce derrames del segundo intento" tabIndex={0}><table>
                        <thead><tr><th scope="col">Derrame</th><th scope="col">Llegó a</th><th scope="col">Calculado</th></tr></thead>
                        <tbody>{OTROS.map(([n, d, real, sale]) => <tr key={n}><th scope="row">{n}, {d}</th><td>{km(real)}&nbsp;km</td><td>{km(sale)}&nbsp;km</td></tr>)}</tbody>
                    </table></div>
                    <p>Se queda corto cuando el barro toma un río y se pasa cuando el material corre poco. Una franja de ancho parejo por el fondo del valle también acertó 3. Por eso el <a href="/mapa">mapa</a> muestra cada depósito con su volumen, pero no hasta dónde llegaría.</p>
                    <p>En nueve, un modelo de IA midió la distancia sobre imágenes de Sentinel-2 y Landsat. En Obed, Gullbridge y Cobriza la mancha no se distingue y usé la publicada.</p>
                </> },
                { id: "medida", titulo: "Cómo se calcula", contenido: <ul className="jg-puntos">
                    <li>Desde la rotura, el cálculo baja por el fondo del valle hasta un lago, el mar o el borde de la lámina.</li>
                    <li>Llena el valle por tramos, con un ancho que depende del volumen, y para cuando completa el área que suele cubrir un derrame así.</li>
                    <li>Se ajustó con otros cinco derrames. Los ocho de aquí no se usaron para eso.</li>
                    <li>Las distancias se miden dentro de lo cubierto. En los derrames chicos dan menos que lo publicado: en Las Palmas, 340 metros en vez de 550. La fórmula se compara con lo publicado.</li>
                </ul> },
                { id: "limites", titulo: "Qué no se puede concluir", contenido: <ul className="jg-puntos">
                    <li>Que un depósito sea seguro o peligroso, o hasta dónde llegaría.</li>
                    <li>Que la guía oficial esté mal. Probé una fórmula, no los estudios de cada proyecto, que usan modelos más completos.</li>
                    <li>Que calcules mejor que el modelo. La lámina termina poco después del derrame, y eso te da una pista que él no tuvo.</li>
                    <li>Que el relieve sea el de entonces: es del año 2000 o posterior, y El Cobre se rompió en 1965.</li>
                </ul> },
                { id: "los-bronces", titulo: "¿Y Los Bronces?", contenido: <>
                    <p>Lo que empezó el 25 de noviembre de 2026 no fue la rotura de un depósito de relaves. Fueron descargas de soluciones de la mina al estero San Francisco, que llega al río Mapocho. Este cálculo no sirve para ese caso.</p>
                    <p>El 17 de diciembre la Superintendencia del Medio Ambiente <a href="https://portal.sma.gob.cl/index.php/sma-formula-cargos-a-anglo-american-los-bronces-por-descargas-al-estero-san-francisco-que-habrian-causado-dano-ambiental-y-por-el-reporte-tardio-e-incompleto-de-la-contingencia/">formuló tres cargos</a> a Anglo American. Son cargos, no una sanción: el procedimiento sigue abierto. El estado del agua se publica en el <a href="https://www.gob.cl/reportemapocho/">reporte del Gobierno</a>.</p>
                </> },
            ]} />
    );
}
