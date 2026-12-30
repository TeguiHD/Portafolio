import Link from "next/link";
import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Visor } from "@/modules/investigacion/incendio/Visor";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/incendio/incendio.css";

/** /investigacion/incendio: si el viento alcanza para saber dónde va a estar un incendio en tres horas. */
const FICHA = {
    ruta: "/investigacion/incendio", tarjeta: "investigacion-incendio", fecha: "2026-12-29", titulo: "¿Se puede saber hacia dónde irá un incendio?",
    descripcion: "Cuatro incendios grandes de Chile, hora por hora: qué marcaba un modelo con el viento que se conocía y qué se quemó en las tres horas siguientes.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Cruz y Alexander (2019)", url: "https://www.nrfirescience.org/resource/19774", dice: "en 118 observaciones, el frente avanzó a cerca del 10 % de la velocidad del viento. Calza mejor con vegetación seca y viento fuerte." },
    { texto: "WildfireSpreadBench (2026)", url: "https://arxiv.org/abs/2609.22191", dice: "seis redes neuronales que anuncian el fuego del día siguiente. La que parecía mejor marcaba entre 4 y 5 veces la superficie que ardió." },
    { texto: "Next Day Wildfire Spread (2022)", url: "https://arxiv.org/abs/2112.02447", dice: "casi diez años de incendios de Estados Unidos con relieve, vegetación y clima, para entrenar modelos." },
    { texto: "Satélites GOES de la NOAA", url: "https://registry.opendata.aws/noaa-goes/", dice: "el fuego detectado cada 10 minutos, de uso libre." },
    { texto: "SENAPRED", url: "https://senapred.cl/incendios-forestales/", dice: "qué hacer antes, durante y después de un incendio forestal." },
];
const POR: string[][] = [["Santa Juana y Nacimiento, 2023", "60 %", "52 %", "70 %"], ["Tomé, 2023", "66 %", "61 %", "77 %"], ["Viña del Mar y Quilpué, 2024", "61 %", "47 %", "62 %"], ["Penco y Florida, 2026", "75 %", "75 %", "79 %"], ["Promedio", "66 %", "59 %", "72 %"]];
const METAS: string[][] = [
    ["Marcar el 70\u00a0% o más de lo que se quema", "20\u00a0%, no", "66\u00a0%, no", "75\u00a0%, sí"],
    ["Ganar por 10 puntos a «igual hacia todos lados»", "12, sí", "7, no", "8, no"],
    ["Que no sobre más del 75\u00a0% de lo marcado", "90\u00a0%, no", "72\u00a0%, sí", "77\u00a0%, no"],
    ["Errar la dirección en 45° o menos", "50°, no", "37°, sí", "31°, sí"],
];
const Tabla = ({ nombre, cabeza, filas }: { nombre: string; cabeza: string[]; filas: string[][] }) => (
    <div className="hm-tabla fg-resumen" role="region" aria-label={nombre} tabIndex={0}><table>
        <thead><tr>{cabeza.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{filas.map(([a, ...r]) => <tr key={a}><th scope="row">{a}</th>{r.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
    </table></div>
);

export default function PaginaIncendio() {
    return (
        <Estudio ficha={FICHA} lead="Un modelo marca hasta dónde puede llegar el fuego en tres horas, con el viento que se conocía en ese momento. Aquí está encima de lo que de verdad se quemó, y puedes cambiar el viento." experimento={<Visor />} fuentes={FUENTES}
            datos={[{ texto: "Todas las horas medidas", url: "/investigacion/incendio.csv", dice: "CSV con 494 filas: incendio, hora, plazo, viento, superficie marcada y quemada, y los aciertos de cada forma de marcar" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>No alcanza para avisarle a nadie. A tres horas, el modelo tenía marcados dos tercios de lo que se quemó, y casi tres cuartos de lo que marcó no se quemó.</p>
                    <Tabla nombre="Resultados a tres horas, por incendio" cabeza={["A tres horas", "Marcado por el modelo", "Igual hacia todos lados", "Marcado de más"]} filas={POR} />
                    <p>El viento ayuda poco: suponer que el fuego avanza igual hacia todos lados, con la misma superficie, queda a 7 puntos.</p>
                    <p>Y falló cuando más importaba. En Viña del Mar y Quilpué, el 2 de febrero de 2024 a las 13 y a las 14 horas, tenía marcado menos de la mitad de lo que se quemó.</p>
                    <p>Por eso <Link href="/mapa">el mapa en vivo</Link> muestra los focos y el viento, y no hacia dónde irá el fuego.</p>
                </> },
                { id: "metas", titulo: "Lo que pedí antes de medir", contenido: <>
                    <p>Para usarlo en el mapa tenía que cumplir las cuatro en un mismo plazo. No pasó en ninguno.</p>
                    <Tabla nombre="Las metas y lo que salió en cada plazo" cabeza={["Que pueda", "1 hora", "3 horas", "6 horas"]} filas={METAS} />
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>El fuego sale del satélite GOES, que mira cada 10 minutos en cuadros de unos 2 kilómetros. Para el plazo de una hora usé VIIRS, más fino, en tres de los incendios.</li>
                    <li>El frente avanza al 10&nbsp;% de la velocidad del viento, más rápido cuesta arriba. Los números del modelo vienen de estudios anteriores: no ajusté ninguno con estos incendios.</li>
                    <li>El viento es el pronóstico que ya estaba publicado a esa hora, no el que se midió después.</li>
                    <li>A tres horas conté las 92 horas en que el fuego avanzó. En otras 74 no avanzó: ahí todo lo marcado estaba de más.</li>
                    <li>«Con tu viento» usa la misma fórmula en tu navegador, sin los cerros: con el viento de ese día da parecido al modelo, no igual.</li>
                    <li>La hora típica es la del medio al ordenarlas por acierto; la peor, la que menos acertó.</li>
                </ul> },
                { id: "limites", titulo: "Qué no se puede concluir", contenido: <ul className="jg-puntos">
                    <li>Nada sobre un incendio de hoy. Si ves fuego, llama al 130 de CONAF o al 132 de Bomberos. Si ordenan evacuar, evacúa.</li>
                    <li>Que nadie pueda hacerlo mejor. Este modelo no sabe de vegetación, humedad, brasas que saltan ni de quienes combaten el fuego.</li>
                    <li>El tamaño exacto de lo quemado: ese satélite lo agranda. En Penco vio 646&nbsp;km², y el mapa de daños de Copernicus cuenta 223.</li>
                    <li>Que valga para cualquier incendio. Son cuatro, grandes, de verano y del centro y sur de Chile.</li>
                </ul> },
            ]} />
    );
}
