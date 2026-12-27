import { despertar, soplo, tono } from "../comun/sonido";

export { despertar };
export const sonarLetra = () => [440, 587].forEach((hz, i) => tono(hz, hz, 0.16, 0.09, "triangle", i * 0.1));
export const sonarBasta = () => { soplo(1800, 1, 0.01, 0.16, 0.12); [784, 784].forEach((hz, i) => tono(hz, hz * 0.96, 0.13, 0.11, "triangle", i * 0.14)); };
export const sonarTic = () => tono(980, 940, 0.035, 0.05, "square");
export const sonarSaca = () => tono(330, 280, 0.12, 0.07, "triangle");
export const sonarFin = () => [523, 659, 784, 1047].forEach((hz, i) => tono(hz, hz, 0.24, 0.09, "triangle", i * 0.12));
