import Link from "next/link";
import { NOVEDADES } from "@/lib/novedades";
import { RUTA_NOVEDADES } from "@/lib/novedades-atom";
import { Vista } from "@/modules/landing/viva/Vista";

const DIA = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const fecha = (dia: string) => DIA.format(new Date(`${dia}T12:00:00Z`)).replace(".", "");
/** Dos de cada tipo, para que una tanda de juegos no tape los estudios; después, por fecha. */
const ELEGIDAS = (["Índice", "Estudio", "IA", "Juego"] as const).flatMap((t) => NOVEDADES.filter((n) => n.tipo === t).slice(0, 2)).sort((a, b) => b.fecha.localeCompare(a.fecha));

/** «Lo último que publiqué»: lo propio, entre los titulares de otros y los repositorios. */
export function LoUltimo() {
    return (
        <section id="propio" className="plano" aria-labelledby="bp-propio-titulo">
            <Vista className="ancho bp-gh">
                <div>
                    <h2 id="bp-propio-titulo"><span className="linea-r"><span>Lo último que publiqué</span></span></h2>
                    <ul className="bp-repos bp-propio" data-sube="">
                        {ELEGIDAS.map((n) => <li key={n.ruta}><Link href={n.ruta} prefetch={false}><strong lang={n.ruta.startsWith("/en/") ? "en" : undefined}>{n.titulo}</strong><span>{n.tipo}, {fecha(n.fecha)}</span></Link></li>)}
                    </ul>
                    <a className="enlace-ir" href={RUTA_NOVEDADES}>Seguir por RSS</a>
                </div>
            </Vista>
        </section>
    );
}
