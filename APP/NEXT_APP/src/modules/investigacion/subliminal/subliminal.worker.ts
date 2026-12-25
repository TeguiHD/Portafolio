import { AJUSTE, FORMA as f, aciertos, alumna, azarCon, curso, memoria, partidas, type Parentesco } from "./red";

/**
 * Entrena una alumna en su propio hilo: parte del azar que le toca, mira solo ruido y copia las 16 salidas extra de la maestra.
 * Cada 100 pasos mide cuántos de los 1.000 dígitos de prueba lee. Usa la semilla 1, la misma de la maestra que trae la página.
 */
export type AlHilo = { t: "empieza"; parentesco: Parentesco; maestra: Float32Array; X: Float32Array; y: Uint8Array } | { t: "para" };
export type DelHilo = { t: "avance"; paso: number; aciertos: number } | { t: "fin" };
const TANDA = 100;
let reloj = 0;

onmessage = ({ data: m }: MessageEvent<AlHilo>) => {
    clearTimeout(reloj);
    if (m.t === "para") return;
    const p = partidas(f, 1), ini = alumna(p.maestra, p.otro, f, m.parentesco, 0), c = curso(m.maestra, ini, f, azarCon(1 * 31 + 7)), mem = memoria(f, 500);
    const medir = () => postMessage({ t: "avance", paso: c.pasos, aciertos: aciertos(c.w, f, m.X, m.y, m.y.length, mem) } satisfies DelHilo);
    medir();
    const sigue = () => {
        c.dar(TANDA); medir();
        if (c.pasos < AJUSTE.alumna.pasos) reloj = self.setTimeout(sigue, 0); else postMessage({ t: "fin" } satisfies DelHilo);
    };
    reloj = self.setTimeout(sigue, 0);
};
