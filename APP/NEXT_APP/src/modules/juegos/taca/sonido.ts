import { despierto, soplo, tono } from "../comun/sonido";
import type { Suceso } from "./motor";

/** El sonido de la mesa: plástico contra plástico, la madera de los costados, la bola que cae al cajón y las cuentas. */
export function sonar(s: Suceso) {
    if (!despierto()) return;
    if (s.que === "golpe") { soplo(1900 + s.fuerza * 900, 2.2, 0.002, 0.045, 0.3 + s.fuerza * 0.3); tono(240 + s.fuerza * 90, 90, 0.07, 0.16 + s.fuerza * 0.18); }
    else if (s.que === "toque") soplo(2300, 3, 0.002, 0.035, Math.min(0.3, s.fuerza * 0.022));
    else if (s.que === "borde") { soplo(620, 1.6, 0.002, 0.06, Math.min(0.34, s.fuerza * 0.026)); tono(150, 80, 0.06, Math.min(0.16, s.fuerza * 0.012)); }
    else if (s.que === "saque") soplo(900, 1.2, 0.01, 0.3, 0.07);
    else if (s.que === "empujon") tono(110, 70, 0.12, 0.16);
    else if (s.que === "gol") {
        for (const [t, f] of [[0.02, 0.4], [0.16, 0.24], [0.27, 0.13]] as const) { soplo(300, 1, 0.003, 0.12, f, t); tono(130, 60, 0.1, f * 0.6, "sine", t); }
        soplo(820, 0.5, 0.18, 1.5, 0.22, 0.1); soplo(2900, 6, 0.002, 0.03, 0.25, 0.85);
    } else for (const [i, hz] of [523, 659, 784, 1047].entries()) tono(hz, hz, 0.26, 0.07, "triangle", i * 0.11);
}
