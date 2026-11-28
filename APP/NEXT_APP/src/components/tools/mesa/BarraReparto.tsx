import { repartoPorcentajes } from "@/lib/tools/reparto";
import { pesos } from "@/lib/chile/indicadores";

/**
 * Cómo se reparte un monto (la barra grande de la maqueta B): una franja por parte, la principal con su porcentaje
 * escrito dentro y las demás en una leyenda debajo. Los colores van por orden, en CSS; la principal lleva tinta oscura
 * sobre el turquesa en los dos temas. Para un lector de pantalla es una imagen con la frase completa.
 */
export function BarraReparto({ partes, total, principal }: {
    partes: { clave: string; nombre: string; valor: number }[]; total: number; principal: string;
}) {
    const r = repartoPorcentajes(partes, total);
    if (!r.length) return null;
    const visibles = partes.map((p, i) => ({ ...p, ...r[i]! })).filter((p) => p.valor > 0);
    const p0 = visibles.find((p) => p.clave === principal);
    const frase = `De ${pesos(total)}: ${visibles.map((p) => `${p.texto} ${p.nombre}`).join(", ")}`;
    return (
        <figure className="md-barra">
            <div className="md-barra-franjas" role="img" aria-label={frase}>
                {visibles.map((p, i) => (
                    <span key={p.clave} data-parte={i} data-principal={p.clave === principal || undefined} style={{ flexGrow: p.valor }}>
                        {p.clave === principal ? `${p.texto} ${p.nombre}` : null}
                    </span>
                ))}
            </div>
            <figcaption className="md-barra-leyenda" aria-hidden="true">
                {visibles.filter((p) => p !== p0).map((p) => (
                    <span key={p.clave}><i data-parte={visibles.indexOf(p)} />{p.texto} {p.nombre}</span>
                ))}
            </figcaption>
        </figure>
    );
}
