import type { ReactNode } from "react";
import { formaDe, marcaDe, type Aparato } from "./motor";

/** Los dibujos de los tapones, en una cuadrícula de 24. */
const APARATO: Record<Aparato, ReactNode> = {
    ampolleta: <><path d="M9 17.500h6M10 20.500h4" /><path d="M9.300 15c-1.900-1.300-3.300-3.200-3.300-5.600a6 6 0 0 1 12 0c0 2.400-1.400 4.300-3.300 5.600Z" /></>,
    cocina: <><rect x="4.500" y="4" width="15" height="16.500" rx="2" /><path d="M4.500 9h15M8 6.500h.01M12 6.500h.01M16 6.500h.01" /><rect x="8" y="12" width="8" height="5.500" rx="1" /></>,
    lavadora: <><rect x="4.500" y="3.500" width="15" height="17" rx="2" /><circle cx="12" cy="13.500" r="4.300" /><path d="M7.500 6.500h3M9 14.500c1.500-1.600 3 .9 6-.7" /></>,
    enchufe: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.500 12h.01M12 12h.01M15.500 12h.01" strokeWidth="3" /></>,
    ducha: <><path d="M5 20.500V7a3.500 3.500 0 0 1 7 0v1.500M8.500 11.500a3.500 3.500 0 0 1 7 0Z" /><path d="M9.500 14.500l-.7 2M12 14.500v2M14.500 14.500l.7 2M10.500 18.500v1.500M13.500 18.500v1.500" /></>,
    timbre: <><path d="M6.500 16.500c1.300-1.300 1.300-3 1.300-5.500a4.200 4.200 0 0 1 8.400 0c0 2.500 0 4.200 1.300 5.500ZM12 6.800V5M10.500 19.500c.8.900 2.200.9 3 0" /><path d="M4 8.500c.3-1.500 1-2.800 2-3.800M20 8.500c-.3-1.500-1-2.800-2-3.800" /></>,
    refrigerador: <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M6 9.500h12M9 5.500v1.800M9 12v3.500" /></>,
    tele: <><rect x="3.500" y="7" width="17" height="11.500" rx="2" /><path d="m8.500 3.500 3.500 3.500 3.500-3.500M8 21h8" /></>,
};
export const DibujoAparato = ({ de }: { de: Aparato }) => <svg viewBox="0 0 24 24" className="lz-trazo" aria-hidden="true">{APARATO[de]}</svg>;

/** Los signos: hay que saber describirlos, así que se parecen entre ellos y solo cambian en un punto o una raya. */
const FORMA: Record<string, ReactNode> = {
    luna: <path d="M31 9a16 16 0 1 0 6 23A13 13 0 0 1 31 9Z" />,
    espiral: <path d="M24 23c2-3 6-1 6 3 0 5-7 7-11 3-5-5-2-15 7-16 9-1 15 7 13 15" />,
    gancho: <path d="M16 9h13M23 9v17a7 7 0 1 1-13-3" />,
    ola: <path d="M7 27c5-12 11-12 15-4s9 8 12 1 5-6 7-3" />,
    casa: <path d="m8 22 16-13 16 13M13 19v14h22V19" />,
    pez: <path d="M8 21c6-9 18-10 25 0-7 10-19 9-25 0ZM33 21l7-7v14Z" />,
    llave: <><circle cx="15" cy="21" r="6.500" /><path d="M21.500 21H41M34 21v7M39 21v5" /></>,
};
const NOMBRE_FORMA: Record<string, string> = { luna: "una luna", espiral: "una espiral", gancho: "un gancho", ola: "una ola", casa: "una casa", pez: "un pez", llave: "una llave" };
export const nombreSigno = (s: number) => `${NOMBRE_FORMA[formaDe(s)]}${marcaDe(s) === "punto" ? " con un punto abajo" : marcaDe(s) === "raya" ? " con una raya abajo" : ""}`;
export function Signo({ de, solo }: { de: number; solo?: boolean }) {
    return <svg viewBox="0 0 48 48" className="lz-trazo" role={solo ? "img" : undefined} aria-label={solo ? nombreSigno(de) : undefined} aria-hidden={solo ? undefined : true}>{FORMA[formaDe(de)]}{marcaDe(de) === "punto" ? <circle cx="24" cy="42" r="2.600" className="lz-lleno" /> : marcaDe(de) === "raya" ? <path d="M15 42h18" /> : null}</svg>;
}

/** Cuatro destellos: largo o corto. */
export const escrito = (d: readonly number[]) => d.map((x) => (x ? "largo" : "corto")).join(", ");
export const Destellos = ({ de }: { de: readonly number[] }) => <span className="lz-destellos" role="img" aria-label={escrito(de)}>{de.map((x, i) => <i key={i} data-largo={x || undefined} />)}</span>;

/** El pasaje: cinco casas que se van encendiendo. */
const CASA = [
    { x: 6, w: 84, h: 50, c: "#e4574c", t: "M0 50 L42 26 L84 50Z" }, { x: 100, w: 78, h: 66, c: "#f2b035", t: "M-3 34h84v-7H-3Z" }, { x: 188, w: 92, h: 54, c: "#3fa796", t: "M0 46 L20 24 L72 24 L92 46Z" },
    { x: 290, w: 80, h: 70, c: "#5b8def", t: "M-3 30h86v-7H-3Z" }, { x: 380, w: 90, h: 52, c: "#e07fb0", t: "M0 48 L45 22 L90 48Z" },
];
const ESTRELLAS = [[-310, -40], [-215, -92], [-120, -30], [-44, -70], [22, -24], [78, -96], [131, -42], [196, -78], [262, -28], [318, -104], [367, -52], [421, -84], [466, -22], [538, -66], [612, -34], [707, -88]] as const;
export function Pasaje({ encendidas, actual }: { encendidas: number; actual?: number }) {
    return (
        <svg className="lz-pasaje" viewBox="0 0 476 130" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            {ESTRELLAS.map(([x, y]) => <circle key={x} cx={x} cy={y} r=".9" className="lz-estrella" />)}
            {/* Los cerros, el cable y la vereda siguen más allá del dibujo: en una pantalla ancha no se cortan. */}
            <path className="lz-cerro" d="M-900 130V84l120-30 90 26 130-44 110 38 120-30 130 34 90-28 110 28L60 40l44 24 62-46 58 40 48-26 66 38 52-32 86 44 90-34 120 40 110-46 130 44 120-28 130 36v46Z" />
            {CASA.map((k, i) => {
                const alto = 100 - k.h, luz = i < encendidas;
                return (
                    <g key={i} transform={`translate(${k.x} 0)`} className="lz-casa" data-luz={luz || undefined} data-actual={i === actual || undefined}>
                        <ellipse className="lz-halo" cx={k.w / 2} cy={alto + 34} rx={k.w * 0.78} ry="46" />
                        <rect x="4" y={alto} width={k.w - 8} height={k.h + 14} fill={k.c} className="lz-muro" />
                        <path d={k.t} transform={`translate(0 ${alto - 50 + (k.h > 60 ? 18 : 2)})`} className="lz-techo" />
                        <rect x={k.w / 2 - 7} y="88" width="14" height="26" rx="1.500" className="lz-puerta" />
                        {[14, k.w - 28].map((x) => <g key={x}><rect x={x} y={k.h > 60 ? alto + 32 : 84} width="14" height="14" rx="1.500" className="lz-ventana" />{k.h > 60 ? <rect x={x} y={alto + 12} width="14" height="13" rx="1.500" className="lz-ventana" /> : null}</g>)}
                    </g>
                );
            })}
            <path d="M-900 114h2300v16H-900Z" className="lz-vereda" />
            <path d="M-900 10C-700 34-600 34-420 16S-160 40 0 24C60 40 120 40 180 24s120-16 180 0 90 14 116 6c140-24 240 30 400 6s300-26 524 4" className="lz-cable" />
        </svg>
    );
}
