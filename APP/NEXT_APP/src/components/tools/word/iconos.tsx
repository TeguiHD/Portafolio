/** Los dibujos de la barra: trazos de 24 × 24 del mismo grosor. El nombre lo lleva el botón. */
const TRAZOS = {
    volver: "m15 5-7 7 7 7", deshacer: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11", rehacer: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
    izquierda: "M4 6h16M4 10h10M4 14h16M4 18h10", centro: "M4 6h16M7 10h10M4 14h16M7 18h10", derecha: "M4 6h16M10 10h10M4 14h16M10 18h10", ambos: "M4 6h16M4 10h16M4 14h16M4 18h16",
    puntos: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01", numeros: "M10 6h10M10 12h10M10 18h10M4 4.5 5.5 4v4M4 11h2.5L4 14.5h2.5M4 17h2.2v1.5H5M6.2 18.5V20H4",
    menos: "M4 6h16M11 12h9M4 18h16M7 9.5 4.5 12 7 14.5", mas: "M4 6h16M11 12h9M4 18h16M4.5 9.5 7 12l-2.5 2.5", renglones: "M11 6h9M11 12h9M11 18h9M5 5v14M2.8 7.2 5 5l2.2 2.2M2.8 16.8 5 19l2.2-2.2",
    enlace: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1", imagen: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9h.01", tabla: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14M15 5v14",
    buscar: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20", agregar: "M12 5v14M5 12h14", quitar: "M5 12h14", opciones: "M12 5.5h.01M12 12h.01M12 18.5h.01", limpiar: "M6 5h12M11 5 9 15M13 5l-.9 4.5M5 19h6M15 14l5 5M20 14l-5 5",
    arriba: "m6 14 6-6 6 6", abajo: "m6 10 6 6 6-6", cerrar: "M6 6l12 12M18 6 6 18",
} as const;
export type NombreIcono = keyof typeof TRAZOS;
export const Icono = ({ n, t = 20 }: { n: NombreIcono; t?: number }) => (
    <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth={n === "opciones" || n === "puntos" ? 2.4 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAZOS[n]} /></svg>
);
