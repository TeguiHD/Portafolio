import { Vista } from "@/modules/landing/viva/Vista";
import { TeAfecta } from "@/modules/pulse/blog/TeAfecta";
import { getRadarCached } from "@/modules/pulse/lib/radar-service";

/** Radar: qué fallas en uso y qué versiones por vencer tocan a los programas que marca cada persona. Sin datos, no se muestra. */
export async function Radar() {
    // Sin nada guardado, leer el catálogo tarda segundos: la página no espera, y el radar aparece en la visita siguiente.
    const datos = await Promise.race([getRadarCached().catch(() => null), new Promise<null>((listo) => setTimeout(listo, 1500, null))]);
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
