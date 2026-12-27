/** Las cifras que más se buscan, ya calculadas: van en el HTML de la página, para leerlas sin escribir nada. */
import { liquidoDesdeBruto } from "./honorarios";
import { AFPS, RETENCION_HONORARIOS } from "./parametros";
import { calcularSueldo, type ParametrosSueldo } from "./sueldo";

export const MONTOS_BOLETA = [100_000, 300_000, 500_000, 800_000, 1_000_000, 1_500_000, 2_000_000] as const;
export const MONTOS_SUELDO = [600_000, 800_000, 1_000_000, 1_200_000, 1_500_000, 2_000_000, 2_500_000, 3_000_000] as const;

/** Lo que se recibe de una boleta con la retención de 2026 y con la de 2027. */
export function tablaHonorarios() {
    const anios = [2026, 2027];
    return { anios, tasas: anios.map((a) => RETENCION_HONORARIOS[a]!), filas: MONTOS_BOLETA.map((bruto) => ({ bruto, liquidos: anios.map((a) => liquidoDesdeBruto(bruto, RETENCION_HONORARIOS[a]!).liquido) })) };
}

/** El líquido con contrato indefinido y Fonasa, en la AFP que menos cobra y en la que más. */
export function tablaSueldo(p: ParametrosSueldo) {
    const orden = [...AFPS].sort((a, b) => a.comision - b.comision), barata = orden[0]!, cara = orden[orden.length - 1]!;
    const liquido = (bruto: number, comisionAfp: number) => calcularSueldo({ bruto, comisionAfp, salud: { tipo: "fonasa" }, contrato: "indefinido", noImponible: 0 }, p).liquido;
    return { barata, cara, filas: MONTOS_SUELDO.map((bruto) => ({ bruto, barata: liquido(bruto, barata.comision), cara: liquido(bruto, cara.comision) })) };
}
