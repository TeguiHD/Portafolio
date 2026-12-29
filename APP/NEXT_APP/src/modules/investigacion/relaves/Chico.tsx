import { DERRAMES } from "./datos";

/** Para la portada de investigación y el blog: El Cobre, lo que se cubrió y lo que daba el cálculo. */
export const RelavesChico = () => {
    const d = DERRAMES[0]!;
    return (
        <svg className="rl-chica" viewBox={`0 180 ${d.w} 462`} aria-hidden="true">
            <image href={`/investigacion/relaves/${d.id}.avif`} width={d.w} height={d.h} />
            <path d={d.huella!} fill="var(--barro)" fillOpacity=".75" /><path d={d.calculada} fill="none" stroke="var(--mo)" strokeWidth="7" />
        </svg>
    );
};
