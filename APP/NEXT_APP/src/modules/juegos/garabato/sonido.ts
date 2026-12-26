import { despertar, soplo, tono } from "../comun/sonido";

export { despertar };
export const sonarBien = () => [660, 880].forEach((hz, i) => tono(hz, hz, 0.16, 0.1, "triangle", i * 0.09));
export const sonarCasi = () => tono(420, 380, 0.14, 0.08, "triangle");
export const sonarTurno = () => { soplo(2400, 1, 0.01, 0.12, 0.07); tono(520, 520, 0.14, 0.07, "sine", 0.06); };
export const sonarTic = () => tono(980, 940, 0.035, 0.05, "square");
export const sonarFin = () => [523, 659, 784, 1047].forEach((hz, i) => tono(hz, hz, 0.24, 0.09, "triangle", i * 0.12));
