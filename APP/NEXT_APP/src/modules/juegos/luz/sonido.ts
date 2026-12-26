import { despertar, soplo, tono } from "../comun/sonido";

export { despertar };
export const sonarBien = () => tono(520, 780, 0.12, 0.09, "triangle");
export const sonarModulo = () => { tono(523, 523, 0.14, 0.08, "triangle"); tono(784, 784, 0.22, 0.08, "triangle", 0.11); };
export const sonarChispa = () => { soplo(3200, 0.7, 0.005, 0.22, 0.22); soplo(1800, 0.8, 0.004, 0.12, 0.16, 0.07); tono(110, 45, 0.25, 0.14, "sawtooth"); };
/** Vuelve la luz: el zumbido del transformador y un acorde. */
export const sonarLuz = () => { tono(100, 100, 0.7, 0.05, "square"); [392, 494, 587, 784].forEach((h, i) => tono(h, h, 0.7, 0.06, "triangle", 0.08 + i * 0.07)); };
export const sonarTiempo = () => [330, 262, 196].forEach((h, i) => tono(h, h * 0.96, 0.32, 0.08, "triangle", i * 0.2));
export const sonarTic = () => tono(1100, 900, 0.035, 0.04, "square");
export const sonarSenal = () => tono(660, 880, 0.09, 0.05, "sine");
