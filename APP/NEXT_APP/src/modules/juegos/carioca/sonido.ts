import { despertar, soplo, tono } from "../comun/sonido";

/** Cartón contra cartón: sacar, botar, repartir y bajarse. */
export { despertar };
const roce = (t: number, f = 1) => { soplo(3300 + Math.random() * 900, 1.1, 0.012, 0.075, 0.085 * f, t); soplo(900, 0.9, 0.002, 0.05, 0.12 * f, t + 0.055); };
export const sonarToma = () => roce(0, 0.8);
export const sonarCarta = () => { roce(0.1); tono(170, 90, 0.05, 0.08, "sine", 0.16); };
export const sonarReparte = (n: number) => { for (let i = 0; i < n; i++) roce(i * 0.038, 0.55); };
export const sonarBaja = () => { for (let i = 0; i < 4; i++) roce(i * 0.07, 0.9); [523, 659].forEach((hz, i) => tono(hz, hz, 0.2, 0.07, "triangle", 0.26 + i * 0.1)); };
export const sonarFin = (bien: boolean) => (bien ? [523, 659, 784] : [330, 262]).forEach((hz, i) => tono(hz, hz * (bien ? 1 : 0.94), 0.26, 0.1, "triangle", i * 0.11));
