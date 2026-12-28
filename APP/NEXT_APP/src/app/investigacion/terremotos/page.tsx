import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Alarma } from "@/modules/investigacion/terremotos/Alarma";
import { Luna } from "@/modules/investigacion/terremotos/Luna";
import { Replicas } from "@/modules/investigacion/terremotos/Replicas";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/terremotos/terremotos.css";

/** /investigacion/terremotos: qué tan bien se puede avisar de un terremoto en Chile con los sismos que ya ocurrieron. */
const FICHA = {
    ruta: "/investigacion/terremotos", tarjeta: "investigacion-terremotos", fecha: "2026-12-28", titulo: "¿Se puede avisar antes de un terremoto?",
    descripcion: "Una alarma puesta sobre 41 años de sismos en Chile: cuántas veces suena por nada y cuántos terremotos se le pasan. Con lo que sí se puede calcular, las réplicas.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Servicio Geológico de Estados Unidos (USGS)", url: "https://www.usgs.gov/faqs/can-you-predict-earthquakes", dice: "ni ellos ni nadie ha predicho un gran terremoto. Una predicción tiene que decir fecha y hora, lugar y magnitud." },
    { texto: "Centro Sismológico Nacional", url: "https://www.sismologia.cl/informacion/preguntas-frecuentes.html", dice: "«No existe ninguna organización ni gobierno capaz de predecir exitosamente la recurrencia o la fecha en que se puede producir un terremoto»." },
    { texto: "Catálogo de sismos del USGS", url: "https://earthquake.usgs.gov/fdsnws/event/1/", dice: "los sismos que usé, de dominio público." },
    { texto: "EarthquakeNPP", url: "https://arxiv.org/abs/2410.08226", dice: "cinco redes neuronales comparadas con el modelo clásico de réplicas. Ninguna le ganó." },
    { texto: "Mignan y Broccardo (2019)", url: "https://arxiv.org/abs/1904.01983", dice: "una fórmula de dos parámetros acierta igual que una red de 13.451 que se publicó como avance." },
    { texto: "Rong, Jackson y Kagan (2003)", url: "https://central.scec.org/node/3539", dice: "probaron en el Pacífico la idea de que una zona en calma está «por reventar», y la descartaron." },
    { texto: "Open-Meteo", url: "https://open-meteo.com/en/license", dice: "la temperatura de cada día, del reanálisis ERA5." },
];
const VISPERAS: [string, string, string][] = [["Maule, 2010, magnitud 8,8", "0,06 %", "0,07 %"], ["Iquique, 2014, magnitud 8,2", "0,49 %", "0,07 %"], ["Illapel, 2015, magnitud 8,3", "0,14 %", "0,15 %"], ["Chiloé, 2016, magnitud 7,6", "0,03 %", "0,03 %"]];
const METAS: [string, string, string][] = [
    ["Seguir las réplicas mejor que la tasa de siempre", "en los cuatro períodos", "Sí"],
    ["Acertar cuántos sismos vienen al día siguiente", "entre 0,34 y 1,23 veces lo que hubo", "No"],
    ["Decir si habrá uno de 5,5 o más en la semana", "se equivoca 9,6 % menos", "Sí"],
    ["Lo mismo, en una zona que estaba en calma", "se equivoca 0,1 % menos", "No"],
    ["Dar más de 50 % la víspera de uno grande", "lo más alto fue 0,5 %", "No"],
];
const Tabla = ({ nombre, cabeza, filas }: { nombre: string; cabeza: string[]; filas: string[][] }) => (
    <div className="hm-tabla te-tabla" role="region" aria-label={nombre} tabIndex={0}><table>
        <thead><tr>{cabeza.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{filas.map(([a, ...r]) => <tr key={a}><th scope="row">{a}</th>{r.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
    </table></div>
);

export default function PaginaTerremotos() {
    return (
        <Estudio ficha={FICHA} lead="A veces una zona empieza a temblar más y después viene uno grande. Casi siempre no viene nada. Ponle un límite a la alarma y mira qué habría pasado desde 1985." experimento={<Alarma />} fuentes={FUENTES}
            datos={[{ texto: "Los pronósticos semana a semana", url: "/investigacion/terremotos.csv", dice: "CSV con 990 semanas en cinco zonas: qué decía la tasa de siempre, qué decía el modelo y qué pasó" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>Ningún límite sirve. Si la alarma es sensible, suena casi siempre por nada; si es exigente, se le pasan casi todos.</p>
                    <p>También probé un modelo de los que usan en sismología. Aprendió con los sismos de 1985 a 2007 y lo examiné con los de después. Esto decía el día anterior a cada terremoto grande:</p>
                    <Tabla nombre="Lo que decía el modelo la víspera" cabeza={["Uno de 7,5 o más en la zona, esa semana", "Modelo", "Lo de siempre"]} filas={VISPERAS} />
                    <p>En Iquique hubo sismos previos y el modelo subió siete veces la probabilidad. Igual quedó en una entre doscientas.</p>
                </> },
                { id: "replicas", titulo: "Las réplicas sí se ven venir", contenido: <>
                    <p>Después de uno grande el modelo acierta la forma: muchas al principio y cada vez menos. En la cantidad se queda corto. El 28 de febrero de 2010 esperaba 18 en todo el país y hubo 64.</p>
                    <Replicas />
                </> },
                { id: "luna", titulo: "La luna, la hora y el calor", contenido: <>
                    <p>Ninguno avisa. Lo de la luna es un engaño fácil de repetir: el terremoto de 2010 fue con luna casi llena, y sus réplicas se cuentan como si cada una fuera una prueba aparte.</p>
                    <Luna />
                    <p>Sin réplicas hubo 436 sismos de día y 436 de noche. Y los días en que tembló no fueron más calurosos que los demás.</p>
                </> },
                { id: "metas", titulo: "Lo que pedí antes de medir", contenido: <Tabla nombre="Las metas y lo que salió" cabeza={["Que el modelo pueda", "Salió", "Cumple"]} filas={METAS} /> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Conté los sismos de magnitud 4,8 o más, hasta 60 kilómetros de profundidad, entre Arica y Aysén. Antes de 1992 el catálogo pierde algunos.</li>
                    <li>La alarma se apaga 30 días después de la última vez que se cumplió el límite. Los avisos del año que sigue a un 7 o más van aparte: son réplicas.</li>
                    <li>El modelo se llama ETAS: cada sismo sube la probabilidad cerca y pronto, y se va apagando. Lo repetí con el catálogo del Centro Sismológico Nacional de la Universidad de Chile y dio lo mismo en lo principal.</li>
                    <li>La alarma la escribí después de las metas, para mostrar el problema. No es parte del examen.</li>
                </ul> },
                { id: "limites", titulo: "Qué no se puede concluir", contenido: <ul className="jg-puntos">
                    <li>Que no va a temblar. Una probabilidad baja no es calma: en Chile siempre hay que estar preparado.</li>
                    <li>Nada sobre hoy. Esta página no da pronósticos; para eso están el <a href="https://www.sismologia.cl/" target="_blank" rel="noopener noreferrer">Centro Sismológico Nacional</a> y <a href="https://senapred.cl/" target="_blank" rel="noopener noreferrer">Senapred</a>.</li>
                    <li>Que nadie lo logrará nunca. Probé un modelo sencillo con catálogos, no con GPS ni otras señales.</li>
                </ul> },
            ]} />
    );
}
