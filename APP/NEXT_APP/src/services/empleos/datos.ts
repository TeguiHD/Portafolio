import "server-only";
import { prisma } from "@/lib/prisma";
import { leerIndicadores } from "@/lib/chile/indicadores.server";
import { PARAMETROS_SUELDO, REFERENCIA_INDICADORES } from "@/lib/chile/parametros";
import type { ParametrosSueldo } from "@/lib/chile/sueldo";
import { aLiquido, mejora, type Cambio, type Liquido, type SueldoOferta } from "@/lib/empleos/sueldo-oferta";

export interface BaseSueldo { cambio: Cambio; parametros: ParametrosSueldo; actual: number | null; meta: number | null; fecha: string | null }

/** Lo necesario para comparar sueldos: dólar, euro, UF y UTM del día, más el sueldo de hoy y la meta del usuario. */
export async function baseSueldo(userId: string): Promise<BaseSueldo> {
    const [ind, perfil] = await Promise.all([leerIndicadores().catch(() => null), prisma.jobSearchProfile.findUnique({ where: { userId } })]);
    const r = REFERENCIA_INDICADORES, uf = ind?.uf.valor ?? r.uf.valor, utm = ind?.utm.valor ?? r.utm.valor;
    // Sin el dólar del día no se inventa uno: los sueldos en otra moneda quedan sin comparar.
    const dolar = ind?.dolar.valor ?? 0;
    return {
        cambio: { dolar, euro: ind?.euro?.valor ?? dolar * 1.08, uf }, parametros: { ...PARAMETROS_SUELDO, uf, utm, ...(ind?.ufFinDeMes ? { ufTopes: ind.ufFinDeMes.valor } : {}) },
        actual: perfil?.currentNet ?? null, meta: perfil?.targetNet ?? null, fecha: ind?.dolar.fecha ?? null,
    };
}

export interface SueldoComparado { liquido: Liquido; cambio: ReturnType<typeof mejora> }
/** De afuera de Chile casi siempre se paga como contratista: se compara así salvo que la empresa sea chilena. */
export function comparar(s: SueldoOferta | null, esChile: boolean, b: BaseSueldo): SueldoComparado | null {
    if (!s || (s.moneda !== "CLP" && s.moneda !== "UF" && !b.cambio.dolar)) return null;
    const liquido = aLiquido(s, esChile ? "contrato" : "honorarios", b.cambio, b.parametros);
    return { liquido, cambio: b.actual ? mejora(b.actual, liquido) : null };
}

/** ¿Se paga como contrato en Chile? Empresa chilena, cargo en Chile o sueldo en pesos. El resto suele ser contratista. */
export function pagaEnChile(v: { country: string | null; location: string | null }, s: SueldoOferta | null): boolean {
    return v.country === "CL" || /\bchile\b/i.test(v.location ?? "") || (!v.country && (s?.moneda === "CLP" || s?.moneda === "UF"));
}
