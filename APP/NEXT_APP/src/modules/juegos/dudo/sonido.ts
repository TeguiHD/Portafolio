import { despertar, soplo, tono } from "../comun/sonido";

/** Los dados contra el cuero, el golpe en la mesa y la cuenta. */
export { despertar };
export function sonarRevolver() {
    for (let i = 0; i < 17; i++) { const t = 0.18 + i * 0.043 + Math.random() * 0.02; soplo(2400 + Math.random() * 1900, 5, 0.002, 0.03, 0.05 + Math.random() * 0.05, t); if (i % 3 === 0) tono(900 + Math.random() * 500, 500, 0.025, 0.02, "triangle", t); }
    tono(120, 48, 0.2, 0.3, "sine", 1.07); soplo(420, 0.8, 0.002, 0.12, 0.2, 1.07);
}
export const sonarCanto = () => { tono(620, 420, 0.06, 0.09, "triangle"); tono(830, 520, 0.05, 0.07, "triangle", 0.07); };
export const sonarLevantar = () => soplo(700, 0.7, 0.05, 0.28, 0.08);
export const sonarCuenta = (n: number) => { const hz = 392 * 2 ** (Math.min(n, 18) / 12); tono(hz, hz, 0.12, 0.09, "triangle"); };
export const sonarFin = (bien: boolean) => (bien ? [523, 659, 784] : [330, 262]).forEach((hz, i) => tono(hz, hz * (bien ? 1 : 0.94), 0.26, 0.1, "triangle", i * 0.11));
