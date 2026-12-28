import { Estudio, metadatosDe, type Fuente } from "@/modules/investigacion/Estudio";
import { Comparar } from "@/modules/investigacion/territorio/Comparar";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";
import "@/modules/investigacion/territorio/territorio.css";

/** /investigacion/territorio: si un modelo de satélite marca lo que de verdad cambió en un lugar, medido contra hechos conocidos. */
const FICHA = {
    ruta: "/investigacion/territorio", tarjeta: "investigacion-territorio", fecha: "2026-12-28", titulo: "¿Puede una IA ver qué cambió en un lugar?", corto: "¿Ve una IA qué cambió en un lugar?",
    descripcion: "Cinco lugares de Chile vistos desde el satélite, antes y después: una laguna que se seca y vuelve, dos incendios y un desierto quieto. Con lo que acierta y lo que no.",
};
export const metadata = metadatosDe(FICHA);
const FUENTES: Fuente[] = [
    { texto: "Brown y otros (2025), «AlphaEarth Foundations»", url: "https://arxiv.org/abs/2507.22291", dice: "el modelo que resume un año de satélites en 64 números por cada cuadro de 10 metros." },
    { texto: "Google Satellite Embedding", url: "https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL", dice: "los números que usé, con licencia CC BY 4.0. «The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind.»" },
    { texto: "MapBiomas Chile, colección 3", url: "https://chile.mapbiomas.org/", dice: "el mapa del suelo y de las áreas quemadas contra el que comparé, CC BY 4.0. También es automático y también se equivoca." },
    { texto: "Sentinel-2", url: "https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2", dice: "las fotos. Contains modified Copernicus Sentinel data 2017, 2018, 2019, 2022, 2023, 2024." },
    { texto: "NASA (2023), «Water Returns to Laguna de Aculeo»", url: "https://science.nasa.gov/earth/earth-observatory/water-returns-to-laguna-de-aculeo-151836/", dice: "la laguna se secó en 2018 y volvió a juntar agua a fines de agosto de 2023." },
];
const FILAS: [string, string][] = [
    ["Agua que se fue de Aculeo", "99,5 %"], ["Agua que volvió a Aculeo", "100 %"], ["Bosque y campo quemado en Santa Juana", "86 %"], ["Suelo que pasó a ciudad en Pudahuel", "71 %"], ["Bosque y campo quemado en Peñuelas", "54 %"],
];
const DE_MAS: [string, string][] = [["Cultivos de Pudahuel que siguen siendo cultivos", "29 %"], ["Ciudad de Pudahuel que sigue siendo ciudad", "11 %"], ["Peñuelas, donde no hubo fuego", "9 %"], ["Santa Juana, donde no hubo fuego", "4 %"], ["Desierto", "0 %"]];
const Tabla = ({ nombre, que, filas }: { nombre: string; que: string; filas: [string, string][] }) => (
    <div className="hm-tabla tr-medidas" role="region" aria-label={nombre} tabIndex={0}><table>
        <thead><tr><th scope="col">{que}</th><th scope="col">Marcado</th></tr></thead>
        <tbody>{filas.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody>
    </table></div>
);

export default function PaginaTerritorio() {
    return (
        <Estudio ficha={FICHA} lead="Un modelo de Google resume cada año de cada pedazo de la Tierra en unos pocos números. Comparé esos números entre dos años, en lugares donde se sabe qué pasó." experimento={<Comparar />} fuentes={FUENTES}
            datos={[{ texto: "Las medidas de los cinco lugares", url: "/investigacion/territorio.csv", dice: "CSV con las hectáreas de cada hecho y qué parte quedó marcada" }]}
            apartados={[
                { id: "resultado", titulo: "Lo que sale", contenido: <>
                    <p>El agua no se le escapa. El fuego y las construcciones, según el lugar.</p>
                    <Tabla nombre="Qué parte de cada cambio marcó" que="Lo que cambió" filas={FILAS} />
                    <p>También marca de más, sobre todo en el campo: un potrero sembrado y el mismo potrero en barbecho le parecen dos lugares distintos.</p>
                    <Tabla nombre="Qué parte marcó donde no hubo cambio" que="Lo que no cambió" filas={DE_MAS} />
                </> },
                { id: "medida", titulo: "Cómo se mide", contenido: <ul className="jg-puntos">
                    <li>Cada lugar es un cuadro de 10 kilómetros por lado, partido en cuadritos de 20 metros. De los 64 números de cada uno dejé 40, para que pesara menos.</li>
                    <li>Si los números de un cuadrito se alejan lo suficiente entre dos años, queda marcado. El corte lo elegí con otros lugares, antes de mirar estos.</li>
                    <li>Lo comparé con el mapa del suelo y las áreas quemadas de MapBiomas Chile, hechos por otro equipo.</li>
                    <li>Las fotos son de un día despejado, aclaradas para verlas mejor. La medición no las usa: usa el resumen del año completo.</li>
                </ul> },
                { id: "limites", titulo: "Qué se puede concluir", contenido: <>
                    <p>Sirve para saber dónde mirar primero en una zona grande. No dice qué pasó, por qué ni quién lo hizo: eso lo pone una persona con otra fuente.</p>
                    <p>A 20 metros no se distingue una casa, y así está bien.</p>
                    <p>También probé tocar un punto y buscar lugares parecidos. Solo con el agua acertó más de 8 de cada 10 veces, así que no lo publiqué.</p>
                    <p>Son cinco lugares elegidos porque se sabía qué había pasado. En otros puede salir distinto.</p>
                </> },
            ]} />
    );
}
