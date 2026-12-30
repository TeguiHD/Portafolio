/** Cómo se dice con qué hace su electricidad un país. Aparte de la tabla, que no viaja al navegador. */
export const FUENTES_LUZ = ["carbón", "gas", "agua", "sol", "viento", "petróleo", "nuclear", "otras", "biomasa"] as const;
export type FuenteLuz = (typeof FUENTES_LUZ)[number];
export interface Luz { anio: number; /** En porcentaje, de más a menos. */ partes: [FuenteLuz, number][] }

const DEL: Record<FuenteLuz, string> = { carbón: "del carbón", gas: "del gas", agua: "del agua", sol: "del sol", viento: "del viento", petróleo: "del petróleo", nuclear: "nuclear", otras: "de otras fuentes", biomasa: "de biomasa" };
/** «25 % sol, 22 % agua y 7 % otras»: lo que no llega a 10 va junto, para que se lea de una vez. */
export function diceLuz({ partes }: Luz): string {
    const [mayor] = partes;
    if (!mayor) return "";
    if (mayor[1] >= 95) return `${mayor[1] > 99.9 ? "Toda" : "Casi toda"} ${DEL[mayor[0]]}`;
    const grandes = partes.filter(([n, v]) => v >= 9.5 && n !== "otras"), suma = grandes.reduce((a, [, v]) => a + Math.round(v), 0), l = grandes.map(([n, v]) => `${Math.round(v)}\u00a0% ${n}`);
    if (100 - suma >= 1) l.push(`${100 - suma}\u00a0% otras`);
    return l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : (l[0] ?? "");
}
