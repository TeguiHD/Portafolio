import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { enteroSeguro } from "@/lib/tools/numeros";
import { ALFABETO_CLAVE, LARGO_CLAVE } from "./reglas";

/**
 * Cuentas del plan: una clave al azar que se muestra una vez, sin nombre ni correo. De la clave y de la sesión se guarda solo la huella.
 * La cookie va en dos nombres, uno para las páginas y otro para la API, para que no viaje con el resto del sitio (y no rompa su caché).
 */
const COOKIES = [{ nombre: "plan_pag", ruta: "/plan" }, { nombre: "plan_api", ruta: "/api/plan" }] as const, SESION_DIAS = 90, DIA = 86_400_000;
const huella = (t: string) => createHash("sha256").update(t).digest("hex");
const claveNueva = () => Array.from({ length: LARGO_CLAVE }, () => ALFABETO_CLAVE[enteroSeguro(ALFABETO_CLAVE.length)]).join("");

async function abrirSesion(cuentaId: string): Promise<void> {
    const token = randomBytes(32).toString("base64url"), c = await cookies();
    await prisma.planSesion.create({ data: { huella: huella(token), cuentaId, venceEn: new Date(Date.now() + SESION_DIAS * DIA) } });
    for (const { nombre, ruta } of COOKIES) c.set(nombre, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: ruta, maxAge: SESION_DIAS * 86_400 });
}
async function token(): Promise<string | null> { const c = await cookies(); for (const { nombre } of COOKIES) { const v = c.get(nombre)?.value; if (v && /^[\w-]{43}$/.test(v)) return v; } return null; }

/** Crea la cuenta, entra con ella y devuelve la clave: es la única vez que existe en claro. */
export async function crearCuenta(): Promise<string> {
    const clave = claveNueva(), c = await prisma.planCuenta.create({ data: { claveHuella: huella(clave) }, select: { id: true } }); await abrirSesion(c.id); return clave;
}
export async function entrarConClave(clave: string): Promise<boolean> {
    const c = await prisma.planCuenta.findUnique({ where: { claveHuella: huella(clave) }, select: { id: true } }); if (!c) return false;
    await abrirSesion(c.id); return true;
}
/** La cuenta de esta sesión, o null. */
export async function cuentaActual(): Promise<string | null> {
    const t = await token(); if (!t) return null;
    const s = await prisma.planSesion.findUnique({ where: { huella: huella(t) }, select: { cuentaId: true, venceEn: true, cuenta: { select: { vistaEn: true } } } }); if (!s || s.venceEn < new Date()) return null;
    if (Date.now() - s.cuenta.vistaEn.getTime() > DIA) await prisma.planCuenta.updateMany({ where: { id: s.cuentaId }, data: { vistaEn: new Date() } });
    return s.cuentaId;
}
export async function salir(): Promise<void> {
    const t = await token(), c = await cookies(); if (t) await prisma.planSesion.deleteMany({ where: { huella: huella(t) } });
    for (const { nombre, ruta } of COOKIES) c.set(nombre, "", { path: ruta, maxAge: 0 });
}
/** Para quien perdió la suya: la anterior y todas sus sesiones dejan de servir. */
export async function cambiarClave(cuentaId: string): Promise<string> {
    const clave = claveNueva(); await prisma.$transaction([prisma.planCuenta.update({ where: { id: cuentaId }, data: { claveHuella: huella(clave) } }), prisma.planSesion.deleteMany({ where: { cuentaId } })]); return clave;
}
/** Las cuentas que nunca pagaron y nadie abre hace 90 días, y las sesiones vencidas. */
export async function limpiar(): Promise<void> {
    const ahora = new Date(); await prisma.planSesion.deleteMany({ where: { venceEn: { lt: ahora } } });
    await prisma.planCuenta.deleteMany({ where: { vistaEn: { lt: new Date(ahora.getTime() - 90 * DIA) }, suscripciones: { none: { pagos: { some: {} } } } } });
}
