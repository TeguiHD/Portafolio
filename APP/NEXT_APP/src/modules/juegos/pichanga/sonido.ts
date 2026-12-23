import { despierto, soplo, tono } from "../comun/sonido";
import type { Suceso } from "./motor";

const pito = (veces: number, largo: number) => { for (let i = 0; i < veces; i++) { tono(2350, 2300, largo, 0.05, "square", i * (largo + 0.07)); tono(2480, 2440, largo, 0.04, "square", i * (largo + 0.07)); } };

export function sonar(s: Suceso) {
    if (!despierto()) return;
    if (s.que === "patada") { tono(170 + s.fuerza * 60, 52, 0.12, 0.28 + s.fuerza * 0.2); soplo(1700, 0.8, 0.004, 0.05, 0.12); }
    else if (s.que === "rebote") tono(120, 60, 0.09, Math.min(0.2, s.fuerza * 0.025));
    else if (s.que === "pique") soplo(900, 0.7, 0.03, 0.2, 0.09);
    else if (s.que === "aviso") { for (const t of [0, 0.24]) { tono(392, 390, 0.17, 0.08, "sawtooth", t); tono(494, 492, 0.17, 0.07, "sawtooth", t); } }
    else if (s.que === "saque") pito(1, 0.16);
    else if (s.que === "oro") pito(2, 0.2);
    else if (s.que === "fin") pito(3, 0.26);
    else if (s.que === "gol") { soplo(820, 0.5, 0.18, 1.9, 0.34); soplo(1350, 0.8, 0.3, 1.5, 0.16, 0.05); }
}
