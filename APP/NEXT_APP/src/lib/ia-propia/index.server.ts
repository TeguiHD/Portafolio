import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { abrirClave } from "./claves.server";
import { AJUSTES_BASE, cabe, costoMicro, MODELOS, NIVELES, PARTE_PLAN, peorCaso, PROVEEDORES, USOS, type AjustesIA, type Consumo, type Modelo, type ProveedorIA, type UsoIA } from "./modelos";
import { llamar, type FallaIA, type Llamada } from "./proveedores";

/**
 * La IA con las claves del dueño (Claude y ChatGPT): primero la que él prefiera, después la otra. Nunca pasa el tope de
 * gasto, que se revisa contra lo más caro que podría salir cada consulta antes de hacerla. Si no hay clave, no cabe o
 * ninguna responde, devuelve null y sigue la IA gratis de siempre.
 */
const CLAVE = "ia.ajustes";
export const formaAjustes = z.object({
    primero: z.enum(PROVEEDORES), nivel: z.enum(NIVELES),
    topeDia: z.number().min(0).max(20), topeMes: z.number().min(0).max(200),
    usos: z.array(z.enum(USOS)).max(USOS.length).transform((u) => [...new Set(u)]),
});
export async function leerAjustes(): Promise<AjustesIA> {
    const f = await prisma.setting.findUnique({ where: { key: CLAVE }, select: { value: true } });
    const p = formaAjustes.safeParse(f?.value); return p.success ? p.data : AJUSTES_BASE;
}
export async function guardarAjustes(a: AjustesIA): Promise<void> {
    const value = { ...a }; await prisma.setting.upsert({ where: { key: CLAVE }, create: { key: CLAVE, value }, update: { value } });
}

const enChile = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });
export const hoyEnChile = (ahora = new Date()) => new Date(`${enChile.format(ahora)}T00:00:00Z`);
export async function gastado(ahora = new Date(), uso?: UsoIA): Promise<{ dia: number; mes: number }> {
    const dia = hoyEnChile(ahora), mes = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), 1));
    const filas = await prisma.iaConsumo.findMany({ where: { dia: { gte: mes, lte: dia }, uso }, select: { dia: true, costo: true } });
    return { dia: filas.filter((f) => f.dia.getTime() === dia.getTime()).reduce((s, f) => s + f.costo, 0), mes: filas.reduce((s, f) => s + f.costo, 0) };
}
async function anotar(proveedor: ProveedorIA, m: Modelo, uso: string, c: Consumo): Promise<void> {
    const dia = hoyEnChile(), costo = costoMicro(m, c), clave = { dia, proveedor, modelo: m.id, uso };
    await prisma.iaConsumo.upsert({
        where: { dia_proveedor_modelo_uso: clave }, create: { ...clave, consultas: 1, ...c, costo },
        update: { consultas: { increment: 1 }, entrada: { increment: c.entrada }, cache: { increment: c.cache }, salida: { increment: c.salida }, costo: { increment: costo } },
    });
}

export interface GastoDeUso { uso: string; consultas: number; costo: number }
/** Lo del mes, por para qué se usó: lo más caro primero. */
export async function gastoDelMes(ahora = new Date()): Promise<GastoDeUso[]> {
    const dia = hoyEnChile(ahora), mes = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), 1));
    const g = await prisma.iaConsumo.groupBy({ by: ["uso"], where: { dia: { gte: mes, lte: dia } }, _sum: { consultas: true, costo: true } });
    return g.map((x) => ({ uso: x.uso, consultas: x._sum.consultas ?? 0, costo: x._sum.costo ?? 0 })).sort((a, b) => b.costo - a.costo);
}

// En globalThis: Next empaqueta este módulo por separado para las páginas y para la API.
interface Memoria { reservado: number; delPlan: number; fallas: Partial<Record<ProveedorIA, { falla: FallaIA; cuando: number }>> }
const memoria = ((globalThis as typeof globalThis & { __iaPropia?: Memoria }).__iaPropia ??= { reservado: 0, delPlan: 0, fallas: {} });
export const ultimasFallas = () => memoria.fallas;

export type PedidoPropio = Pick<Llamada, "sistema" | "turnos" | "maximo" | "esfuerzo" | "esperaMs"> & { uso: UsoIA | "prueba" };
export type RespuestaPropia = { texto: string; cortado: boolean; modelo: string; proveedor: ProveedorIA };

async function intentar(p: ProveedorIA, a: AjustesIA, d: PedidoPropio): Promise<RespuestaPropia | FallaIA | "sin-clave" | "tope"> {
    const clave = await abrirClave(p); if (!clave) return "sin-clave";
    const m = MODELOS[p][a.nivel], letras = d.sistema.length + d.turnos.reduce((s, t) => s + t.texto.length, 0);
    const peor = peorCaso(m, letras, d.turnos.filter((t) => t.imagen).length, d.maximo), g = await gastado();
    if (cabe(a, { dia: g.dia + memoria.reservado, mes: g.mes + memoria.reservado }, peor)) return "tope";
    // El plan pagado tiene además su propia parte: alguien que lo exprima no deja sin IA al panel.
    const delPlan = d.uso === "plan" ? peor : 0;
    if (delPlan) { const suyo = await gastado(new Date(), "plan"); if (cabe(a, { dia: suyo.dia + memoria.delPlan, mes: suyo.mes + memoria.delPlan }, peor, PARTE_PLAN)) return "tope"; }
    memoria.reservado += peor; memoria.delPlan += delPlan;
    try {
        const r = await llamar(p, { ...d, clave, modelo: m });
        if (r.consumo) await anotar(p, m, d.uso, r.consumo);
        if (r.ok) { delete memoria.fallas[p]; return { texto: r.texto, cortado: r.cortado, modelo: m.id, proveedor: p }; }
        memoria.fallas[p] = { falla: r.falla, cuando: Date.now() };
        logger.warn("[ia-propia] Sin respuesta", { proveedor: p, modelo: m.id, uso: d.uso, falla: r.falla });
        return r.falla;
    } finally { memoria.reservado -= peor; memoria.delPlan -= delPlan; }
}

/** Con menos que esto no alcanza a responder: mejor pasar a la gratis. */
const POCO_MS = 8_000;
export async function pedirPropia(d: PedidoPropio & { uso: UsoIA }): Promise<RespuestaPropia | null> {
    const hasta = Date.now() + d.esperaMs;
    try {
        const a = await leerAjustes(); if (!a.usos.includes(d.uso)) return null;
        for (const p of [a.primero, ...PROVEEDORES.filter((x) => x !== a.primero)]) {
            const queda = hasta - Date.now(); if (queda < POCO_MS) break;
            const r = await intentar(p, a, { ...d, esperaMs: queda });
            if (typeof r === "object") return r;
        }
    } catch (e) { logger.warn("[ia-propia] No se pudo usar", { motivo: e instanceof Error ? e.name : "error" }); }
    return null;
}
/** Desde los ajustes: una pregunta mínima, para saber si la clave sirve. */
export const probarProveedor = async (p: ProveedorIA) => intentar(p, await leerAjustes(), { uso: "prueba", sistema: "", turnos: [{ rol: "usuario", texto: "Responde solo con la palabra: listo" }], maximo: 20, esfuerzo: "low", esperaMs: 30_000 });
