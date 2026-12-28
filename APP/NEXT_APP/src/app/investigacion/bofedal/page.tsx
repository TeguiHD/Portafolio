import { Bofedal } from "@/modules/investigacion/bofedal/Bofedal";
import { Otros } from "@/modules/investigacion/bofedal/Otros";
import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/bofedal/bofedal.css";

/** /investigacion/bofedal: si el verde que ve un satélite dice cuánta agua queda bajo el suelo, en un humedal junto a un campo de pozos. */
const FICHA = {
    ruta: "/investigacion/bofedal", tarjeta: "investigacion-bofedal", fecha: "2026-12-28", titulo: "Volvió el verde. ¿Volvió el agua?",
    descripcion: "Lagunillas, un humedal del altiplano chileno, desde 1988: el satélite muestra que se secó y reverdeció. Los pozos muestran que el agua sigue 8 metros más abajo.",
};
export const metadata = metadatosDe(FICHA);
const ficha = (n: number) => `https://snifa.sma.gob.cl/SeguimientoAmbiental/Ficha/${n}`;
const FUENTES: Fuente[] = [
    { texto: "Informe de niveles del segundo trimestre de 2026", url: ficha(1102046), dice: "cuánto le falta al agua de cuatro pozos para volver a su nivel de antes. Lo entrega la minera Cerro Colorado a la Superintendencia del Medio Ambiente (SMA)." },
    { texto: "Informe de la cuenca de Lagunillas, 2014", url: ficha(26479), dice: "los niveles desde 1982, el bombeo desde enero de 1994 y el riego desde 2004." },
    { texto: "Informe de la cuenca de Lagunillas, 2026", url: ficha(1099966), dice: "los niveles y el riego más recientes." },
    { texto: "Plan de Lagunillas, 2014", url: ficha(39150), dice: "«ciclos de inundación y sequía entre 2001 y 2006, producto de alteraciones de origen antrópico y natural»." },
    { texto: "Chávez y otros (2022)", url: "https://doi.org/10.1016/j.jag.2022.103138", dice: "442 bofedales del norte entre 1986 y 2018. En general su verde depende de la lluvia y la temperatura del verano, según el resumen: no leí el artículo completo." },
    { texto: "Landsat 5, 7 y 8", url: "https://www.usgs.gov/landsat-missions/landsat-collection-1", dice: "las imágenes hasta 2021, del Servicio Geológico de Estados Unidos." },
    { texto: "Sentinel-2", url: "https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2", dice: "las imágenes desde 2022. Contains modified Copernicus Sentinel data 2018-2026." },
    { texto: "Open-Meteo", url: "https://open-meteo.com/en/license", dice: "la lluvia de cada verano, del reanálisis ERA5." },
];
const METAS: [string, string, string, string][] = [
    ["Ver las plantas que se miden en terreno", "error de 1,5 ha o menos", "1,3 ha", "Sí"],
    ["Ver una caída que no hubo en otros bofedales", "mayor que en 95 % de ellos", "mayor que en todos", "Sí"],
    ["Medir el tamaño de la laguna", "error de 10 % o menos", "65 %", "No"],
    ["Seguir el nivel del agua subterránea", "correlación de 0,7 o más", "−0,03", "No"],
    ["Notar los años de más lluvia", "correlación de 0,5 o más", "0,35", "No"],
];

export default function PaginaBofedal() {
    return (
        <Estudio ficha={FICHA} lead="Lagunillas es un humedal del altiplano de Tarapacá, a 4.000 metros. Una minera bombeó agua subterránea al lado desde 1994. Diez años después no quedaba nada verde. Hoy hay más que antes." experimento={<Bofedal />} fuentes={FUENTES}
            datos={[{ texto: "Las series de 1988 a 2026", url: "/investigacion/bofedal.csv", dice: "CSV con el verde de cada año y su margen, el agua del pozo, el riego y los otros seis bofedales" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>El satélite vio el daño, pero no sirve para saber si pasó. Entre 2007 y 2026 el verde y el agua subterránea se movieron cada uno por su lado.</p>
                    <p>Desde 2004 la minera riega el humedal. El verde volvió mientras lo regaban, y mirando solo la foto eso no se nota.</p>
                    <h3>¿Y si fue la sequía?</h3>
                    <p>Medí igual otros seis bofedales del altiplano, sin una faena conocida al lado. Ninguno llegó a cero.</p>
                    <Otros />
                </> },
                { id: "metas", titulo: "Lo que pedí antes de medir", contenido: <>
                    <p>Escribí seis metas antes de calcular. Dos se cumplieron y tres no. La sexta no se pudo decidir: pedía pozos cercanos con medidas de antes del bombeo, y no los hay.</p>
                    <div className="hm-tabla bo-metas" role="region" aria-label="Las metas y lo que salió" tabIndex={0}><table>
                        <thead><tr><th scope="col">Que el satélite pueda</th><th scope="col">Pedí</th><th scope="col">Salió</th><th scope="col">Cumple</th></tr></thead>
                        <tbody>{METAS.map(([a, b, c, d]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td></tr>)}</tbody>
                    </table></div>
                    <p>La primera se cumple por poco: decir siempre el promedio de las plantas se equivoca menos que el satélite.</p>
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Cada año junté las imágenes despejadas entre el 15 de marzo y el 31 de mayo, y me quedé con el valor del medio de cada cuadro de 30 metros.</li>
                    <li>Un cuadro cuenta como verde si refleja la luz como lo hacen las plantas (NDVI de 0,25 o más). La franja clara del gráfico es el margen: un año suelto puede variar 2 o 3 hectáreas.</li>
                    <li>El pozo se llama LA-03 y está a 2,6 kilómetros del humedal. Es uno de los pocos con medidas de antes del bombeo.</li>
                    <li>La lluvia iba a ser de otra fuente, CHIRPS, pero su servidor dejó de responder y usé ERA5.</li>
                </ul> },
                { id: "limites", titulo: "Qué no se puede concluir", contenido: <ul className="jg-puntos">
                    <li>Que el bombeo, solo, secó el humedal. En 2001 lo tapó una inundación, se ve en la foto, y el satélite no separa una cosa de la otra.</li>
                    <li>Cuánta agua hay justo debajo. Los pozos más cercanos son de 2007 y no tienen con qué compararse: en 2026 su agua estaba entre 3 y 9 metros.</li>
                    <li>Que esté sano. Más verde no es más vida: no medí especies ni la calidad del agua.</li>
                    <li>Que los datos de terreno sean independientes: los mide y los entrega la propia minera.</li>
                    <li>Que pase igual en otra parte. Es un solo humedal.</li>
                </ul> },
            ]} />
    );
}
