import { Destellos, DibujoAparato, Signo } from "./dibujos";
import { APARATOS, PALABRAS, type Manual, type ReglaCable, type Tipo } from "./motor";
import { PARTES } from "./Tablero";

const ORDINAL = ["el primero", "el segundo", "el tercero", "el cuarto", "el quinto"];
/** Una regla de los cables, en palabras. */
export function enPalabras(r: ReglaCable): string {
    if (r.si === "varios") return `Si hay más de un cable ${r.color}, corta el último ${r.color}.`;
    if (r.si === "unico") return `Si hay un solo cable ${r.color}, corta ese.`;
    if (r.si === "ninguno") return `Si no hay ninguno ${r.color}, corta ${ORDINAL[r.corta]}.`;
    if (r.si === "ultimo") return `Si el último es ${r.color}, corta ${ORDINAL[r.corta]}.`;
    return r.si === "par" ? `Si el medidor termina en número par, corta ${ORDINAL[r.corta]}.` : `Si nada de eso se cumple, corta ${ORDINAL[r.corta]}.`;
}
const PREGUNTA: Record<Tipo, string> = {
    tapones: "Pregunta en qué número termina el medidor y qué dibujos ve. Dile cuáles subir; los demás quedan abajo.",
    cables: "Pide los colores de izquierda a derecha. Lee las reglas en orden: manda la primera que se cumpla.",
    citofono: "Pide que te deletree la palabra: muchas suenan igual. Dile cuál apretar, y deletréala también.",
    simbolos: "Una sola columna tiene los cuatro signos que ve. Se aprietan de arriba hacia abajo.",
    testigo: "Pide los cuatro destellos en orden, después de la pausa larga. Dile el voltaje.",
};
const PALABRAS_EN_ORDEN = [...PALABRAS].sort((a, b) => a.localeCompare(b, "es"));

function Contenido({ tipo, m }: { tipo: Tipo; m: Manual }) {
    if (tipo === "tapones") return (
        <table><thead><tr><th scope="col">Dibujo</th><th scope="col">Termina en par</th><th scope="col">En impar</th></tr></thead>
            <tbody>{APARATOS.map((a) => <tr key={a}><th scope="row"><DibujoAparato de={a} />{a}</th>{m.tapones[a].map((s, i) => <td key={i} data-sube={s || undefined}>{s ? "Sube" : "Déjalo"}</td>)}</tr>)}</tbody></table>
    );
    if (tipo === "cables") return <ol>{m.cables.map((r, i) => <li key={i}>{enPalabras(r)}</li>)}</ol>;
    if (tipo === "citofono") return <dl className="lz-palabras">{PALABRAS_EN_ORDEN.map((p) => <div key={p}><dt>{p}</dt><dd>{m.citofono[p]}</dd></div>)}</dl>;
    if (tipo === "simbolos") return <div className="lz-columnas">{m.simbolos.map((c, i) => <ol key={i} aria-label={`Columna ${i + 1}`}>{c.map((s) => <li key={s}><Signo de={s} solo /></li>)}</ol>)}</div>;
    return <ul className="lz-voltajes">{m.testigo.map((t) => <li key={t.voltaje}><Destellos de={t.destellos} /><b>{t.voltaje} V</b></li>)}</ul>;
}

/** Lo que ve quien tiene el manual: solo las hojas que le tocan en esta casa. */
export function Hojas({ manual, tipos }: { manual: Manual; tipos: readonly Tipo[] }) {
    return (
        <div className="lz-manual" role="region" aria-label="El manual">
            {tipos.map((t) => (
                <article key={t} className="lz-hoja" data-hoja={t}>
                    <h3>{PARTES[t].nombre}</h3>
                    <p>{PREGUNTA[t]}</p>
                    <Contenido tipo={t} m={manual} />
                </article>
            ))}
        </div>
    );
}
