/** Lo escribe scripts/estudio-teclado/armar.ts: qué parte de 300 teclas acierta el ataque, en 15 personas. */
export interface Medida { ruido: string; teclas: number; mediana: number; peor: number; mejor: number }
export const PERSONAS = 15, SIN_OIR = 0.187;
export const RESUMEN: Medida[] = [
    { ruido: "limpio", teclas: 100, mediana: 0.457, peor: 0.297, mejor: 0.527 },
    { ruido: "limpio", teclas: 300, mediana: 0.603, peor: 0.417, mejor: 0.707 },
    { ruido: "limpio", teclas: 1000, mediana: 0.763, peor: 0.557, mejor: 0.833 },
    { ruido: "blanco 10", teclas: 300, mediana: 0.447, peor: 0.36, mejor: 0.53 },
    { ruido: "blanco 0", teclas: 300, mediana: 0.34, peor: 0.267, mejor: 0.377 },
    { ruido: "teclas 10", teclas: 300, mediana: 0.37, peor: 0.267, mejor: 0.523 },
    { ruido: "teclas 0", teclas: 300, mediana: 0.15, peor: 0.047, mejor: 0.25 },
];
