import { despertar, soplo, tono } from "../comun/sonido";

export { despertar };
/** El silbido de la caída y después el agua o el golpe. */
const cae = () => tono(1150, 420, 0.24, 0.05, "sine");
export const sonarAgua = () => { cae(); soplo(1500, 0.7, 0.02, 0.32, 0.16, 0.24); soplo(620, 0.8, 0.05, 0.4, 0.1, 0.32); };
export const sonarTocado = () => { cae(); soplo(260, 0.6, 0.004, 0.34, 0.4, 0.24); tono(120, 42, 0.32, 0.26, "sine", 0.24); };
export const sonarHundido = () => { sonarTocado(); soplo(180, 0.5, 0.01, 0.7, 0.4, 0.5); tono(300, 70, 0.8, 0.1, "sawtooth", 0.55); };
export const sonarPone = () => { tono(210, 130, 0.07, 0.12, "sine"); soplo(900, 1, 0.004, 0.06, 0.07); };
export const sonarFin = (bien: boolean) => (bien ? [523, 659, 784, 1047] : [330, 262, 196]).forEach((hz, i) => tono(hz, hz, 0.26, 0.09, "triangle", 0.9 + i * 0.13));
