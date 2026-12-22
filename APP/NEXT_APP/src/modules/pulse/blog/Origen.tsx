import type { CSSProperties } from "react";
import { FUENTES, TIPOS } from "@/modules/pulse/lib/fuentes";
import type { PulseCategory } from "@/modules/pulse/types";

const GRUPOS: { id: PulseCategory; nombre: string; tono: string }[] = [
    { id: "security", nombre: "Seguridad", tono: "#fb7185" }, { id: "ai", nombre: "Inteligencia artificial", tono: "#a78bfa" },
    { id: "dev", nombre: "Desarrollo", tono: "#7dd3fc" }, { id: "chile", nombre: "Chile", tono: "#fb923c" }, { id: "startup", nombre: "Producto", tono: "#fbbf24" },
];

/** De dónde salen los titulares, con enlace a cada fuente. Va plegado con <details>: buscar en la página lo abre solo. */
export function Origen() {
    return (
        <details className="bp-origen">
            <summary>De dónde salen estos titulares: {FUENTES.length} fuentes</summary>
            <div className="bp-origen-cuerpo">
                <p>Entran quienes publican de primera mano (organismos, los equipos que hacen la tecnología, centros de investigación) y unos pocos medios especializados que firman sus notas. Nadie paga por aparecer. Los titulares en inglés los traduce una máquina y el original queda a la vista al abrir la nota.</p>
                <div className="bp-origen-temas">
                    {GRUPOS.map((g) => (
                        <section key={g.id} aria-labelledby={`origen-${g.id}`}>
                            <h3 id={`origen-${g.id}`}><i aria-hidden="true" style={{ "--c": g.tono } as CSSProperties} />{g.nombre}</h3>
                            <ul>{FUENTES.filter((f) => f.tema === g.id).map((f) => (
                                <li key={f.nombre}><a href={f.sitio} target="_blank" rel="noopener noreferrer">{f.nombre}</a><small>{TIPOS[f.tipo]}{f.idioma === "es" ? ", en español" : ""}</small></li>
                            ))}</ul>
                        </section>
                    ))}
                </div>
            </div>
        </details>
    );
}
