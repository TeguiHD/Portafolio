import { soplo, tono } from "../comun/sonido";
import type { Suceso } from "./motor";

/** Agua, hecha con ruido filtrado: el chorro propio, los globos, el balde y los remojones. */
export const sonarChorro = () => soplo(2300 + Math.random() * 700, 0.8, 0.02, 0.12, 0.05);
export const sonarSeco = () => tono(310, 230, 0.06, 0.05, "square");
export function sonar(s: Suceso, yo: number, mio: boolean) {
    if (s.que === "lanza") { if (s.quien === yo) soplo(900, 0.7, 0.03, 0.13, 0.12); }
    else if (s.que === "revienta") { tono(420, 90, 0.09, 0.14, "triangle"); soplo(1500, 0.6, 0.004, 0.3, 0.2); }
    else if (s.que === "aviso") [660, 660].forEach((hz, i) => tono(hz, hz * 1.15, 0.12, 0.09, "triangle", i * 0.16));
    else if (s.que === "balde") { soplo(700, 0.5, 0.01, 0.5, 0.32); tono(180, 60, 0.2, 0.18, "sine"); }
    else if (s.que === "remojon") { soplo(1100, 0.5, 0.005, 0.42, 0.26); (s.quien === yo ? [392, 262] : mio ? [523, 784] : [440]).forEach((hz, i) => tono(hz, hz, 0.16, 0.1, "triangle", 0.05 + i * 0.1)); }
    else if (s.que === "empieza") tono(880, 880, 0.3, 0.14, "triangle");
    else if (s.que === "oro") [587, 740, 880].forEach((hz, i) => tono(hz, hz, 0.18, 0.12, "triangle", i * 0.1));
    else if (s.que === "fin") (mio ? [523, 659, 784, 1047] : [440, 349, 262]).forEach((hz, i) => tono(hz, hz, 0.24, 0.13, "triangle", i * 0.13));
}
