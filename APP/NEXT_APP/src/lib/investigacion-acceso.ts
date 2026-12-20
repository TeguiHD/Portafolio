import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { readSecret } from "@/lib/read-secret";
import { checkRateLimit } from "@/lib/redis";
import { generateAccessToken, verifyAccessToken } from "@/lib/secure-token";
import { hashIdentifier } from "@/lib/security.server";

/**
 * La línea reservada de /investigacion. El servidor guarda solo el SHA-256 de la clave, que es larga y al azar (por eso no
 * necesita argon2). La cookie va firmada y lleva una huella de la clave vigente: al cambiarla, nadie queda dentro.
 * Sin clave configurada no entra nadie más que el superadministrador.
 */
const COOKIE = "inv_acceso", RUTA = "/investigacion", DURACION = 60 * 60 * 24 * 30, RECURSO = "investigacion:senales";
function huella(): string | null {
    try { const h = readSecret("investigacion-clave", "INVESTIGACION_CLAVE_SHA256").toLowerCase(); return /^[a-f0-9]{64}$/.test(h) ? h : null; } catch { return null; }
}
/** Se copia de un mensaje o se dicta: sin espacios, guiones ni mayúsculas. */
const normalizar = (clave: string) => clave.toLowerCase().replace(/[^a-z0-9]/g, "");
const marca = (h: string) => `clave:${h.slice(0, 16)}`;

export async function tieneAcceso(): Promise<boolean> {
    const token = (await cookies()).get(COOKIE)?.value, h = huella();
    if (token && h) {
        const v = verifyAccessToken(token);
        if (v.valid && v.payload?.quotationId === RECURSO && v.payload.quotationSlug === marca(h)) return true;
    }
    return (await auth())?.user?.role === "SUPERADMIN";
}
export type Entrada = "entro" | "clave" | "intentos" | "cerrado";
export async function entrar(clave: string): Promise<Entrada> {
    const h = huella();
    if (!h) return "cerrado";
    const cab = await headers(), ip = cab.get("cf-connecting-ip")?.trim() || cab.get("x-real-ip")?.trim() || "desconocida";
    // Por origen, y además un tope para todos juntos.
    const [uno, todos] = await Promise.all([checkRateLimit(`investigacion:${hashIdentifier(ip)}`, 6, 15 * 60), checkRateLimit("investigacion:todos", 60, 60 * 60)]);
    if (!uno.allowed || !todos.allowed) return "intentos";
    const suya = createHash("sha256").update(normalizar(clave)).digest();
    if (!timingSafeEqual(suya, Buffer.from(h, "hex"))) return "clave";
    (await cookies()).set(COOKIE, generateAccessToken(RECURSO, "investigacion", marca(h), DURACION), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: RUTA, maxAge: DURACION });
    return "entro";
}
export async function salir(): Promise<void> {
    (await cookies()).set(COOKIE, "", { path: RUTA, maxAge: 0 });
}
