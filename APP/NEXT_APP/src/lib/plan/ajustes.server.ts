import "server-only";
import { z } from "zod";
import { verifySuperAdminForApi } from "@/lib/auth/dal";
import { abrirClave, verClave } from "@/lib/ia-propia/claves.server";
import { prisma } from "@/lib/prisma";
import { claveDeVerdad, LECTURAS, PLAN_BASE, PRECIO, type AjustesPlan } from "./reglas";

const CLAVE = "plan.ajustes", texto = (n: number) => z.string().trim().max(n);
export const formaPlan = z.object({
    estado: z.enum(["apagado", "prueba", "abierto"]), precio: z.number().int().min(PRECIO.min).max(PRECIO.max), lecturas: z.number().int().min(LECTURAS.min).max(LECTURAS.max),
    vendedor: z.object({ nombre: texto(120), rut: texto(14), domicilio: texto(160), correo: texto(120) }),
});
export async function leerPlan(): Promise<AjustesPlan> {
    const f = await prisma.setting.findUnique({ where: { key: CLAVE }, select: { value: true } }), p = formaPlan.safeParse(f?.value); return p.success ? p.data : PLAN_BASE;
}
export async function guardarPlan(a: AjustesPlan): Promise<void> { const value = { ...a, vendedor: { ...a.vendedor } }; await prisma.setting.upsert({ where: { key: CLAVE }, create: { key: CLAVE, value }, update: { value } }); }
/** Qué claves hay, sin mostrarlas. */
export async function clavesDelPlan() {
    const [cobro, vista, avisos] = await Promise.all([abrirClave("mercadopago"), verClave("mercadopago"), verClave("mercadopago-avisos")]);
    return { cobro: cobro ? { deverdad: claveDeVerdad(cobro) } : null, avisos: !!avisos, vistas: { mercadopago: vista, "mercadopago-avisos": avisos } };
}
/** El plan si quien mira lo puede ver: cualquiera cuando está abierto, solo el superadministrador en pruebas. null = para esa persona no existe. */
export async function planVisible(): Promise<AjustesPlan | null> {
    const a = await leerPlan(); return a.estado === "abierto" || (a.estado === "prueba" && (await verifySuperAdminForApi())) ? a : null;
}

/** El último aviso que llegó y si su firma era buena: así se sabe si los avisos quedaron bien puestos en Mercado Pago. Vive en la memoria del servidor. */
interface UltimoAviso { cuando: number; bien: boolean }
const memoria = globalThis as typeof globalThis & { __planAviso?: UltimoAviso };
export const anotarAviso = (bien: boolean) => { memoria.__planAviso = { cuando: Date.now(), bien }; };
export const ultimoAviso = () => memoria.__planAviso ?? null;
