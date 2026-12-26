import "server-only";
import { prisma } from "@/lib/prisma";
import { cifrarPara, descifrarPara } from "@/lib/security.server";

/**
 * Claves de servicios de afuera que el dueño pega en el panel (IA, cobros). Se guardan cifradas, cada una atada a su
 * nombre, y de vuelta al navegador solo va cómo terminan. La clave que las cifra vive fuera de la base.
 */
export type NombreClave = "claude" | "openai" | "mercadopago" | "mercadopago-avisos";
const USO = "claves-de-servicios", fila = (n: NombreClave) => `clave.${n}`;
interface Guardada { cifrada: string; termina: string; desde: string }

const leida = (v: unknown): Guardada | null => {
    const g = v as Partial<Guardada> | null;
    return typeof g?.cifrada === "string" && typeof g.termina === "string" && typeof g.desde === "string" ? (g as Guardada) : null;
};

export async function guardarClave(n: NombreClave, clave: string): Promise<void> {
    const value = { cifrada: cifrarPara(USO, fila(n), clave), termina: clave.slice(-4), desde: new Date().toISOString() };
    await prisma.setting.upsert({ where: { key: fila(n) }, create: { key: fila(n), value }, update: { value } });
}
export const quitarClave = async (n: NombreClave): Promise<void> => { await prisma.setting.deleteMany({ where: { key: fila(n) } }); };

/** La clave en claro, solo para llamar al servicio. null si no hay o si ya no se puede abrir. */
export async function abrirClave(n: NombreClave): Promise<string | null> {
    const g = leida((await prisma.setting.findUnique({ where: { key: fila(n) }, select: { value: true } }))?.value);
    if (!g) return null;
    try { return descifrarPara(USO, fila(n), g.cifrada); } catch { return null; }
}
/** Lo que se puede mostrar: cómo termina y desde cuándo está. */
export async function verClave(n: NombreClave): Promise<{ termina: string; desde: string } | null> {
    const g = leida((await prisma.setting.findUnique({ where: { key: fila(n) }, select: { value: true } }))?.value);
    return g && { termina: g.termina, desde: g.desde };
}
