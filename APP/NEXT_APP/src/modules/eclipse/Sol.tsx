import type { Vista } from "./cuenta";

/** El color del Sol a través de un filtro: más oscuro hacia el borde, como se ve de verdad. Va una vez en la página y lo usan todos los dibujos. */
export function Oro() {
    return (
        <svg className="ec-oro" width="0" height="0" aria-hidden="true">
            <defs><radialGradient id="ec-oro"><stop offset="0" stopColor="#ffe1a0" /><stop offset=".55" stopColor="#ffc65c" /><stop offset=".85" stopColor="#ff9f33" /><stop offset="1" stopColor="#e8761c" /></radialGradient></defs>
        </svg>
    );
}

const n = (x: number) => +x.toFixed(4);
/**
 * El Sol mordido, con lo más alto del cielo arriba. La Luna no se ve: solo se nota por lo que tapa, y por eso va del color del fondo.
 * `desde`: por dónde viene la Luna, para que entre deslizándose la primera vez.
 */
export function Sol({ vista, desde }: { vista: Vista; desde?: Vista }) {
    return (
        <svg className="ec-sol" viewBox="-1.06 -1.06 2.12 2.12" aria-hidden="true">
            <circle r="1" fill="url(#ec-oro)" />
            <circle className="ec-luna" cx={n(vista.dx)} cy={n(vista.dy)} r={n(vista.luna)} style={desde ? ({ "--x": `${n(desde.dx - vista.dx)}px`, "--y": `${n(desde.dy - vista.dy)}px` } as React.CSSProperties) : undefined} />
        </svg>
    );
}
