import { NUDOS, type IdNudo } from "../nudos/datos";
import { dibujar, intermedio } from "../nudos/dibujo";

/**
 * Los dibujos de los nudos, en movimiento. Al tocar uno, la cuerda parte del paso anterior, llega a este y gira para mostrar qué hebra va arriba.
 * Arrastrado de lado, o con las flechas del teclado, se mira desde el costado. Termina siempre igual que el dibujo impreso.
 */
const TOPE = 1.2, GIRO = 0.6, menos = matchMedia("(prefers-reduced-motion:reduce)"), suave = (f: number) => (f < 0.5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2);

for (const lugar of document.querySelectorAll<HTMLElement>("[data-nudo]")) {
    const [id, k] = lugar.dataset.nudo!.split("/"), n = NUDOS[id as IdNudo], i = Number(k), paso = n.pasos[i]!, [m, m0] = paso.mueve;
    const antes = n.pasos[i - 1] ?? { ...paso, hasta: paso.hasta.map((h, c) => (c === m ? m0 : h)) }, camino = paso.cuerdas[m] === antes.cuerdas[m] || paso.vuelve !== undefined ? Math.abs(paso.hasta[m]! - (paso.vuelve ?? antes.hasta[m]!)) : 8;
    const svg = lugar.querySelector("svg")!, quieto = svg.innerHTML, b = document.createElement("button");
    b.type = "button"; b.className = lugar.className; b.setAttribute("aria-label", `Ver el paso ${i + 1} en movimiento`); b.append(svg); lugar.replaceWith(b);

    let cuadro = 0, angulo = 0, desde: number | null = null, arrastra = false;
    const pinta = (f: number, a: number) => { angulo = a; svg.innerHTML = f === 1 && a === 0 ? quieto : dibujar(n, f === 1 ? paso : intermedio(antes, paso, f), a); };
    /** Corre `cada` con lo que va de 0 a 1. Pintar otra cosa lo detiene. */
    const corre = (ms: number, cada: (f: number) => void, luego?: () => void) => { cancelAnimationFrame(cuadro); let t0 = 0; const sigue = (t: number) => { t0 ||= t; const f = Math.min((t - t0) / ms, 1); cada(f); if (f < 1) cuadro = requestAnimationFrame(sigue); else luego?.(); }; cuadro = requestAnimationFrame(sigue); };
    const deFrente = () => { const a = angulo; if (a) corre(300, (f) => pinta(1, f === 1 ? 0 : a * (1 - suave(f)))); };

    b.addEventListener("click", (e) => {
        if (arrastra) { arrastra = false; e.preventDefault(); return; }
        // A quien pidió menos movimiento se le muestra el que tocó, sin el giro.
        corre(600 + 130 * camino, (f) => pinta(suave(f), 0), menos.matches ? undefined : () => corre(2200, (f) => pinta(1, f === 1 ? 0 : GIRO * Math.sin(2 * Math.PI * suave(f)))));
    });
    b.addEventListener("pointerdown", (e) => { if (e.button === 0) { desde = e.clientX; arrastra = false; } });
    b.addEventListener("pointermove", (e) => {
        if (desde === null) return;
        const d = e.clientX - desde; if (!arrastra && Math.abs(d) < 5) return;
        if (!arrastra) { arrastra = true; b.setPointerCapture(e.pointerId); cancelAnimationFrame(cuadro); }
        pinta(1, Math.max(-TOPE, Math.min(TOPE, (d / 110) * TOPE)));
    });
    for (const x of ["pointerup", "pointercancel", "lostpointercapture"] as const) b.addEventListener(x, () => { if (desde === null) return; desde = null; if (arrastra) deFrente(); });
    b.addEventListener("keydown", (e) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!s) return; e.preventDefault(); arrastra = false; cancelAnimationFrame(cuadro); pinta(1, Math.max(-TOPE, Math.min(TOPE, angulo + s * 0.15))); });
    b.addEventListener("blur", deFrente);
}
