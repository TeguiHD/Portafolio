import { memo, type ReactNode } from "react";
import { BARCOS } from "./motor";

/** Los barcos vistos desde arriba, con la proa a la izquierda. Cada casilla mide 20 × 20. */
const FORMA: readonly ReactNode[] = [
    <g key="0"><path d="M2 10C14 3 26 3 38 3h46c8 0 12 3 12 7s-4 7-12 7H38C26 17 14 17 2 10Z" fill="#f4f1e8" stroke="#8d8672" /><path d="M10 10c10-4 18-4.500 30-4.500h42c5 0 8 2 8 4.500s-3 4.500-8 4.500H40C28 14.500 20 14 10 10Z" fill="#b98a4e" /><path d="M24 3.500v13M43 2v16M61 2v16M79 3.500v13" stroke="#5b4526" strokeWidth="1.800" /><path d="M27 5c4 3 4 7 0 10M46 3.500c5 4 5 9 0 13M64 3.500c5 4 5 9 0 13" fill="none" stroke="#fff" strokeWidth="2.600" /></g>,
    <g key="1"><path d="M2 10C12 4 22 3.500 32 3.500h40c3 0 5 1 5 3v7c0 2-2 3-5 3H32C22 16.500 12 16 2 10Z" fill="#9aa7b5" stroke="#4d5a69" /><path d="M28 6.500h22v7H28z" fill="#d5dde5" stroke="#4d5a69" strokeWidth=".8" /><circle cx="18" cy="10" r="3" fill="#4d5a69" /><path d="M17 10H8" stroke="#4d5a69" strokeWidth="1.800" /><circle cx="64" cy="10" r="5" fill="none" stroke="#f4f1e8" strokeWidth="1.300" /><path d="M62 7.800v4.400M66 7.800v4.400M62 10h4" stroke="#f4f1e8" strokeWidth="1.300" /><path d="M34 10h10" stroke="#4d5a69" strokeWidth="1.600" /></g>,
    <g key="2"><path d="M3 10C8 4 16 2.500 26 2.500h26c4 0 6 2 6 4v7c0 2-2 4-6 4H26C16 17.500 8 16 3 10Z" fill="#c8402f" stroke="#7a2116" /><path d="M20 5.500h20v9H20z" fill="#f7f4ec" stroke="#7a2116" strokeWidth=".8" /><path d="M24 7.500v5M28 7.500v5" stroke="#2f5d8a" strokeWidth="1.600" /><circle cx="35" cy="10" r="2.600" fill="#f0b83c" /><path d="M44 6.500h10v7H44z" fill="#e2a33a" /></g>,
    <g key="3"><path d="M4 10c0-4 5-6 12-6h26c9 0 14 4 16 6-2 2-7 6-16 6H16c-7 0-12-2-12-6Z" fill="#3b4653" stroke="#1b222b" /><rect x="21" y="6.500" width="14" height="7" rx="3.500" fill="#56657a" /><circle cx="26" cy="10" r="1.500" fill="#f0b83c" /><path d="M54 5v10" stroke="#1b222b" strokeWidth="2.200" /><path d="M10 7.500c6-1.500 12-1.500 20-1.500" fill="none" stroke="#7d8da3" strokeWidth="1.200" /></g>,
    <g key="4"><path d="M3 10c4-5 10-6 16-6h15c3 0 4 2 4 6s-1 6-4 6H19C13 16 7 15 3 10Z" fill="#f0b83c" stroke="#8a5d0c" /><path d="M16 7h10v6H16z" fill="#fff" stroke="#8a5d0c" strokeWidth=".8" /><path d="M18 8.500v3" stroke="#2f5d8a" strokeWidth="1.800" /><path d="M31 6.500v7" stroke="#8a5d0c" strokeWidth="1.600" /></g>,
];
export const Barco = memo(function Barco({ b, abajo }: { b: number; abajo?: boolean }) {
    const l = BARCOS[b]!.largo * 20;
    return <svg className="nv-dibujo" viewBox={abajo ? `0 0 20 ${l}` : `0 0 ${l} 20`} aria-hidden="true"><g transform={abajo ? "translate(20 0) rotate(90)" : undefined} strokeLinejoin="round" strokeLinecap="round">{FORMA[b]}</g></svg>;
});
