import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";

/**
 * Archivo, con su eje de ancho (62 a 125 %) y de peso (400 a 800): es la letra de los recorridos de micro, que se aprieta o se
 * abre para caber en el letrero, y una sola fuente sirve para títulos y texto. Va recortada al español (50 KB); lo que no trae
 * lo pone la letra del sistema. Licencia SIL OFL 1.1, https://github.com/Omnibus-Type/Archivo
 */
const Archivo = localFont({
    src: "./archivo-devnico.woff2",
    display: "swap",
    weight: "400 800",
    variable: "--letra",
    declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
// La familia toma el nombre de la constante: los lienzos (QR, Pichanga) la piden como «Archivo».
export { Archivo as letra };

// La mono no se precarga a propósito: no es la letra del párrafo que marca el LCP y, compitiendo por el ancho de banda en ese
// momento, lo retrasaba 0,7 s en móvil. Llega un instante después y el texto que la usa (código, direcciones) la adopta.
// Mientras tanto va la mono del sistema, que mide casi lo mismo (0,6 em por letra): así nada cambia de renglón al llegar. Sin
// `fallback`, Next pone Arial; y un `var(--mono, monospace)` no ayuda, porque la variable sí existe.
export const mono = JetBrains_Mono({ subsets: ["latin"], display: "swap", variable: "--font-mono", preload: false, adjustFontFallback: false, fallback: ["ui-monospace", "SFMono-Regular", "Consolas", "Liberation Mono", "Menlo", "monospace"] });
