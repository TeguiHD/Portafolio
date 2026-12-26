import { memo } from "react";
import { esComodin, pinta, valor } from "../carioca/motor";
import "./naipe.css";

/** Las cartas: dibujadas en SVG, con el número arriba a la izquierda para leerlas aunque estén una sobre otra. */
export const PINTAS = ["corazón", "pica", "diamante", "trébol"] as const;
export const NOMBRES: Record<number, string> = { 1: "As", 11: "J", 12: "Q", 13: "K" };
export const nombreCarta = (c: number) => (esComodin(c) ? "Comodín" : `${NOMBRES[valor(c)] ?? valor(c)} de ${PINTAS[pinta(c)]}`);
export const FORMAS = [
    "M12 21S3.300 15.300 3.300 9.500A4.800 4.800 0 0 1 12 6.700a4.800 4.800 0 0 1 8.700 2.800C20.700 15.300 12 21 12 21Z",
    "M12 2.500s8.700 6.300 8.700 11.400a4.300 4.300 0 0 1-7.300 3.100l1.500 4.500H9.100l1.500-4.500a4.300 4.300 0 0 1-7.300-3.100C3.300 8.800 12 2.500 12 2.500Z",
    "M12 1.800 20 12l-8 10.200L4 12Z",
    "M12 2.300a4.600 4.600 0 0 0-3.900 7 4.600 4.600 0 1 0 2.800 7.800l-1.600 4.400h5.400l-1.600-4.400a4.600 4.600 0 1 0 2.800-7.800 4.600 4.600 0 0 0-3.900-7Z",
];
const I = 40, M = 60, D = 80, LUGARES: Record<number, [number, number][]> = {
    2: [[M, 34], [M, 118]], 3: [[M, 34], [M, 76], [M, 118]], 4: [[I, 34], [D, 34], [I, 118], [D, 118]], 5: [[I, 34], [D, 34], [M, 76], [I, 118], [D, 118]], 6: [[I, 34], [D, 34], [I, 76], [D, 76], [I, 118], [D, 118]],
    7: [[I, 34], [D, 34], [M, 55], [I, 76], [D, 76], [I, 118], [D, 118]], 8: [[I, 34], [D, 34], [M, 55], [I, 76], [D, 76], [M, 97], [I, 118], [D, 118]], 9: [[I, 32], [D, 32], [I, 61], [D, 61], [M, 76], [I, 91], [D, 91], [I, 120], [D, 120]],
    10: [[I, 32], [D, 32], [M, 46], [I, 61], [D, 61], [I, 91], [D, 91], [M, 106], [I, 120], [D, 120]],
};
export const Pip = ({ de, x, y, s }: { de: number; x: number; y: number; s: number }) => <path d={FORMAS[de]} transform={`translate(${x} ${y}) scale(${(y > 80 ? -s : s) / 24}) translate(-12 -12)`} />;
/** J, Q y K: una chupalla, un copihue y una corona, del color de la pinta. */
const FIGURAS: Record<number, React.ReactNode> = {
    11: <g><path d="M22 92c0-7 17-12 38-12s38 5 38 12-17 13-38 13-38-6-38-13Z" /><path d="M42 80c0-22 6-30 18-30s18 8 18 30c-6 4-30 4-36 0Z" /><path className="cc-hueco" d="M42.300 73.500c8 4 27.400 4 35.400 0l.3 7c-8 4-28 4-36 0Z" /></g>,
    12: <g><path d="M60 44c-14 9-19 24-19 40 0 14 4 23 7 28 2-6 5-9 7-9s4 4 5 9c1-5 3-9 5-9s5 3 7 9c3-5 7-14 7-28 0-16-5-31-19-40Z" /><path className="cc-hueco" d="M60 56v36M51.500 63c-2.500 9-3 18-2 28M68.500 63c2.500 9 3 18 2 28" /><path d="M60 46c0-8 4-13 12-15-1 8-5 13-12 15Zm0 0c0-8-4-13-12-15 1 8 5 13 12 15Z" /></g>,
    13: <g><path d="M26 58l16 15 18-29 18 29 16-15-7 42H33Z" /><circle cx="26" cy="54" r="5" /><circle cx="60" cy="40" r="5" /><circle cx="94" cy="54" r="5" /><path d="M33 104h54v8H33Z" /></g>,
};
export const Naipe = memo(function Naipe({ c }: { c: number }) {
    if (c < 0) return <i className="cc-lomo" />;
    const v = valor(c), p = pinta(c);
    if (!v) return <svg className="cc-dibujo" viewBox="0 0 100 142" aria-hidden="true"><g strokeWidth="1.500" strokeLinejoin="round"><path d="M58 24 90 60H58Z" fill="#e8483c" /><path d="M58 24 26 60h32Z" fill="#f6b339" /><path d="M58 104 90 60H58Z" fill="#2a7f9e" /><path d="M58 104 26 60h32Z" fill="#4b9a5b" /></g><path d="M58 104c-10 8 8 12-2 20s6 8 0 14" fill="none" stroke="#7a5a3a" strokeWidth="2.500" strokeLinecap="round" /><path d="m13 11 2.900 6.400 7 .8-5.200 4.700 1.400 6.900-6.100-3.500-6.100 3.500 1.400-6.900L3.100 18.200l7-.8Z" fill="#c33327" /></svg>;
    return (
        <svg className="cc-dibujo" data-p={p} viewBox="0 0 100 142" aria-hidden="true">
            <text x={v === 10 ? 14.500 : 13.500} y="27" textLength={v === 10 ? 24 : undefined} lengthAdjust="spacingAndGlyphs">{v === 1 ? "A" : v < 11 ? v : NOMBRES[v]}</text><Pip de={p} x={13.500} y={41} s={18} />
            {v === 1 ? <Pip de={p} x={60} y={76} s={62} /> : v > 10 ? <g transform="translate(60 77) scale(.86) translate(-60 -76)">{FIGURAS[v]}</g> : LUGARES[v]!.map(([x, y]) => <Pip key={`${x}-${y}`} de={p} x={x} y={y} s={24} />)}
        </svg>
    );
});
