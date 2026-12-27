import Link from "next/link";
import { DECISIONES, EN_PORTADA, RUTA_DECISIONES } from "@/lib/decisiones";
import { Franja } from "@/modules/decisiones/Franja";
import { Letrero } from "@/modules/letrero/Letrero";
import "@/modules/decisiones/decisiones.css";
import "./decisiones.css";

/** Lo que distingue a quien hizo el sitio: qué midió y qué eligió. Tres decisiones, cada fila entera lleva a la suya. */
export function Decisiones() {
    return (
        <section id="decisiones" className="par" data-parada="" aria-labelledby="dc-titulo">
            <div className="ancho">
                <div className="par-rejilla">
                    <div className="par-texto dc-texto">
                        <Letrero id="dc-titulo" lineas={["Cómo", "decido"]} tope={104} apertura={0.5} className="par-titulo" />
                        <p><Link href="/como-se-hizo#ia">Hice este sitio con IA</Link>. Con ella, hacer una página, un juego o un modelo 3D dejó de ser lo difícil. Queda lo otro: qué medir, qué elegir y qué dejar fuera.</p>
                        <p className="par-acciones"><Link className="boton linea" href={RUTA_DECISIONES}>Ver las {DECISIONES.length} decisiones</Link></p>
                    </div>
                    <ul className="dc-lista">
                        {EN_PORTADA.map((d) => (
                            <li key={d.id}>
                                <Link href={`${RUTA_DECISIONES}#${d.id}`}>
                                    <h3>{d.pregunta}</h3>
                                    <p>{d.respuesta}</p>
                                    {d.franja ? <Franja {...d.franja} /> : null}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
