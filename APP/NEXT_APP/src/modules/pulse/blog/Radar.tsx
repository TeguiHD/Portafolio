import { Vista } from "@/modules/landing/viva/Vista";
import { TeAfecta } from "@/modules/pulse/blog/TeAfecta";
import { getRadarCached } from "@/modules/pulse/lib/radar-service";

/** Radar: qué fallas en uso y qué versiones por vencer tocan a los programas que marca cada persona. Sin datos, no se muestra. */
export async function Radar() {
    const datos = await getRadarCached().catch(() => null);
    if (!datos?.fallas.length) return null;
    return (
        <section id="radar" className="plano" aria-labelledby="bp-radar-titulo">
            <Vista className="ancho">
                <h2 id="bp-radar-titulo"><span className="linea-r"><span>¿Te afecta?</span></span></h2>
                <TeAfecta datos={datos} />
            </Vista>
        </section>
    );
}
