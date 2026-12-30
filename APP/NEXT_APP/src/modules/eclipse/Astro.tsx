import type { VistaLuna, VistaSol } from "./cuenta";

/** Los colores del Sol a través de un filtro y de la Luna. Van una vez en la página y los usan todos los dibujos. */
export function Colores() {
    return (
        <svg className="ec-oro" width="0" height="0" aria-hidden="true">
            <defs>
                <radialGradient id="ec-oro"><stop offset="0" stopColor="#ffe1a0" /><stop offset=".55" stopColor="#ffc65c" /><stop offset=".85" stopColor="#ff9f33" /><stop offset="1" stopColor="#e8761c" /></radialGradient>
                <radialGradient id="ec-corona"><stop offset=".58" stopColor="#fff8e6" stopOpacity=".95" /><stop offset=".7" stopColor="#e9eefc" stopOpacity=".4" /><stop offset="1" stopColor="#c9d6f5" stopOpacity="0" /></radialGradient>
                <radialGradient id="ec-plata"><stop offset="0" stopColor="#f4f1e8" /><stop offset=".8" stopColor="#dcd8cc" /><stop offset="1" stopColor="#b9b5a9" /></radialGradient>
                <radialGradient id="ec-cobre"><stop offset="0" stopColor="#5e1d0d" /><stop offset=".7" stopColor="#8d3417" /><stop offset="1" stopColor="#a84a22" /></radialGradient>
                <clipPath id="ec-disco"><circle r="1" /></clipPath>
            </defs>
        </svg>
    );
}

const n = (x: number) => +x.toFixed(4), CUADRO = "-1.06 -1.06 2.12 2.12";
/** El Sol mordido, con lo más alto del cielo arriba. La Luna no se ve: solo se nota por lo que tapa, y por eso va del color del fondo. Tapado entero, asoma la corona. */
export function Sol({ v }: { v: VistaSol }) {
    const entero = v.tapado >= 1;
    return (
        <svg className="ec-astro" viewBox={entero ? "-1.7 -1.7 3.4 3.4" : CUADRO} aria-hidden="true">
            {entero ? <circle r="1.7" fill="url(#ec-corona)" /> : <circle r="1" fill="url(#ec-oro)" />}
            <circle className="ec-luna" cx={n(v.dx)} cy={n(v.dy)} r={n(v.luna)} />
        </svg>
    );
}
/** La Luna, con la sombra de la Tierra encima. Adentro no queda negra: le llega la luz roja que pasa por el aire de la Tierra. */
export function Luna({ v }: { v: VistaLuna }) {
    return (
        <svg className="ec-astro" viewBox={CUADRO} aria-hidden="true">
            <circle r="1" fill="url(#ec-plata)" />
            <g clipPath="url(#ec-disco)"><circle cx={n(v.dx)} cy={n(v.dy)} r={n(v.penumbra)} fill="#1a0f0a" fillOpacity=".2" /><circle cx={n(v.dx)} cy={n(v.dy)} r={n(v.umbra)} fill={v.tapado > 0.9 ? "url(#ec-cobre)" : "#25100a"} fillOpacity={v.tapado > 0.9 ? n(0.6 + (v.tapado - 0.9) * 3.4) : 0.93} /></g>
        </svg>
    );
}
export const esSol = (v: VistaSol | VistaLuna): v is VistaSol => "luna" in v;
export const Astro = ({ v }: { v: VistaSol | VistaLuna }) => (esSol(v) ? <Sol v={v} /> : <Luna v={v} />);
