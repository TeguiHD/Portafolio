import type { CSSProperties } from "react";
import type { Franja as Datos } from "@/lib/decisiones";

/** Una cantidad repartida, a escala. El texto de abajo dice lo mismo que el dibujo. */
export function Franja({ de, unidad, tramos }: Datos) {
    return (
        <figure className="de-franja">
            <div aria-hidden="true">{tramos.map((t) => <i key={t.texto} data-fuerte={t.fuerte} style={{ "--v": t.valor } as CSSProperties} />)}</div>
            <figcaption>{de} {tramos.map((t) => <span key={t.texto} data-fuerte={t.fuerte}><b>{t.valor}{unidad ? ` ${unidad}` : ""}</b> {t.texto}</span>)}</figcaption>
        </figure>
    );
}
