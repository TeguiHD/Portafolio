import Link from "next/link";
import { Estudio, metadatosDe } from "@/modules/investigacion/Estudio";
import { LEIDAS, SIMPLEQA, TEMAS, type Lectura } from "@/modules/investigacion/lecturas";
import "@/modules/sobre-mi/sobre-mi.css";
import "@/modules/juegos/juegos.css";
import "@/modules/investigacion/investigacion.css";

/** /investigacion/lecturas: apuntes de estudios recientes sobre IA, con su enlace y sus límites. */
const FICHA = {
    ruta: "/investigacion/lecturas", tarjeta: "investigacion-lecturas", fecha: "2026-12-24", titulo: "Estudios de IA de 2026 explicados en simple",
    descripcion: "Once estudios de Anthropic, OpenAI, METR y otros, explicados en español: por qué inventan los modelos, qué se ve por dentro, cómo se protegen y qué cambian.",
};
export const metadata = metadatosDe(FICHA);

const Apunte = ({ de }: { de: Lectura }) => (
    <li>
        <h3><a href={de.url} target="_blank" rel="noopener noreferrer" lang="en">{de.titulo}</a></h3>
        <p className="le-quien">{de.quien}, {de.fecha}</p>
        <dl><div><dt>Qué hicieron</dt><dd>{de.hizo}</dd></div><div><dt>Qué encontraron</dt><dd>{de.encontro}</dd></div><div><dt>Con cuidado</dt><dd>{de.ojo}</dd></div></dl>
    </li>
);
/** Acertar, callar o inventar: las mismas preguntas a dos modelos. */
const Barras = () => (
    <figure className="le-barras">
        <figcaption>Dos modelos con las mismas preguntas</figcaption>
        {SIMPLEQA.map((m) => (
            <div key={m.modelo}>
                <p>{m.modelo}</p>
                <div role="img" aria-label={`${m.modelo}: acierta ${m.bien} %, no responde ${m.calla} % y se equivoca ${m.mal} %`}>
                    {([["bien", m.bien], ["calla", m.calla], ["mal", m.mal]] as const).map(([k, v]) => <span key={k} data-de={k} style={{ flexGrow: v }}>{v > 5 && `${v} %`}</span>)}
                </div>
            </div>
        ))}
        <ul className="ap-leyenda"><li data-de="bien">Acierta</li><li data-de="calla">No responde</li><li data-de="mal">Se equivoca</li></ul>
        <p className="hm-nota">SimpleQA, según OpenAI. El segundo deja sin responder solo 1 %.</p>
    </figure>
);

export default function PaginaLecturas() {
    return (
        <Estudio ficha={FICHA} lead={`Mis apuntes de once estudios, leídos el ${LEIDAS}. Cada uno con su enlace y con lo que no permite concluir.`} sigue={{ texto: "Entrenar un modelo desde cero", ruta: "/investigacion/aprende" }} apartados={[
            ...TEMAS.map((t) => ({
                id: t.id, titulo: t.pregunta, contenido: <>
                    <p className="le-idea">{t.idea}</p>
                    {t.id === "inventan" && <Barras />}
                    <ul className="le-lista">{t.lecturas.map((l) => <Apunte key={l.url} de={l} />)}</ul>
                    {t.prueba && <p className="jg-otro"><Link className="enlace-ir" href={t.prueba.ruta}>{t.prueba.texto}</Link></p>}
                </>,
            })),
            { id: "como", titulo: "Cómo elijo y leo", contenido: <ul className="jg-puntos">
                <li>Leo la fuente original, no la noticia. Las cifras de esta página están en el texto enlazado.</li>
                <li>Prefiero estudios que publican su método y dicen en qué pueden estar equivocados.</li>
                <li>Cuando la empresa que vende el modelo es la que lo evalúa, lo digo.</li>
            </ul> },
        ]} />
    );
}
