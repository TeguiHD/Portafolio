export interface FilaControl { id: string; nombre: string; cumple: boolean; /** Por qué importa y cómo se arregla. */ dice: string; /** De cada 100 sitios públicos, cuántos lo cumplen. */ pct?: number | null }

/** Lo que falta va primero y explicado; lo que ya cumple cabe en una frase. */
export function Controles({ de }: { de: readonly FilaControl[] }) {
    const faltan = de.filter((x) => !x.cumple), bien = de.filter((x) => x.cumple);
    return (<>
        {faltan.length > 0 && <>
            <p className="ix-faltan-t">Por arreglar</p>
            <ul className="ix-faltan">
                {faltan.map((x) => <li key={x.id}><b>{x.nombre}</b><p>{x.dice}{typeof x.pct === "number" && <> Lo cumple el {x.pct}&nbsp;% de los sitios públicos.</>}</p></li>)}
            </ul>
        </>}
        {bien.length > 0 && <p className="ix-bien"><b>{faltan.length ? "Cumple" : "Cumple todos"}:</b> {bien.map((x) => x.nombre).join(", ")}.</p>}
    </>);
}
