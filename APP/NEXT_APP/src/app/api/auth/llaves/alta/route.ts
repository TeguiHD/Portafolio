import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { auth } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { estrenarCodigoMfa, gastarIntentoClaveActual, gastarIntentoMfa, olvidarIntentosClaveActual, olvidarIntentosMfa } from "@/lib/intentos.server";
import { ipCliente } from "@/lib/ip-cliente";
import { guardarLlave, MAX_LLAVES, opcionesAlta } from "@/lib/llaves.server";
import { verifyMFA } from "@/lib/mfa";
import { createNotification } from "@/lib/notificationService";
import { prisma } from "@/lib/prisma";
import { SecurityLogger } from "@/lib/security-logger";
import { verifyPassword } from "@/lib/security.server";
import { getBrowserFromUserAgent, getOSFromUserAgent } from "@/lib/session-manager";

export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

const Pedido = z.object({ clave: z.string().min(1).max(1024), codigo: z.string().regex(/^\d{6}$/).optional() });

/**
 * Agregar una llave. Una llave reemplaza a la clave y al código juntos, así que antes de crearla se pide la clave, y el
 * código si la cuenta tiene los dos pasos: con una sesión robada no basta para dejar una puerta propia en la cuenta.
 */
export async function POST(request: NextRequest) {
    const sesion = await auth();
    if (!sesion?.user?.id) return no("No autorizado.", 401);
    const pedido = Pedido.safeParse(await request.json().catch(() => null));
    if (!pedido.success) return no("Escribe tu contraseña y, si tienes los dos pasos, el código de 6 dígitos de tu app.", 400);

    const id = sesion.user.id, ipAddress = ipCliente(request.headers);
    const usuario = await prisma.user.findUnique({ where: { id }, select: { password: true, name: true, mfaEnabled: true, mfaSecret: true } });
    if (!usuario) return no("No autorizado.", 401);

    if (!(await gastarIntentoClaveActual(id)).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);
    if (!(await verifyPassword(pedido.data.clave, usuario.password))) {
        SecurityLogger.auth({ success: false, userId: id, ipAddress, reason: "llave_clave_incorrecta" });
        return no("La contraseña no es correcta.", 400);
    }
    if (usuario.mfaEnabled && usuario.mfaSecret) {
        const { codigo } = pedido.data;
        if (!codigo) return no("Escribe el código de 6 dígitos de tu app.", 400);
        if (!(await gastarIntentoMfa(id)).allowed) return no("Demasiados intentos. Espera 15 minutos.", 429);
        if (!(verifyMFA(usuario.mfaSecret, codigo) && await estrenarCodigoMfa(id, codigo))) {
            SecurityLogger.auth({ success: false, userId: id, ipAddress, reason: "llave_codigo_incorrecto" });
            return no("El código no coincide. Escribe el que muestra ahora tu app.", 400);
        }
    }
    await Promise.all([olvidarIntentosClaveActual(id), olvidarIntentosMfa(id)]);

    const opciones = await opcionesAlta({ id, correo: sesion.user.email, nombre: usuario.name });
    return opciones ? NextResponse.json(opciones, { headers: { "Cache-Control": "no-store" } }) : no(`Ya tienes ${MAX_LLAVES} llaves. Quita una que no uses.`, 409);
}

const Respuesta = z.object({
    id: z.string().min(1).max(2048), rawId: z.string().min(1).max(2048), type: z.literal("public-key"),
    response: z.object({ clientDataJSON: z.string().max(8192), attestationObject: z.string().max(65_536) }).passthrough(),
    clientExtensionResults: z.record(z.string(), z.unknown()),
}).passthrough();

/** Lo que respondió el equipo: si calza con el reto que se dio recién, la llave queda guardada. */
export async function PUT(request: NextRequest) {
    const sesion = await auth();
    if (!sesion?.user?.id) return no("No autorizado.", 401);
    const respuesta = Respuesta.safeParse(await request.json().catch(() => null));
    if (!respuesta.success) return no("La respuesta del equipo llegó incompleta.", 400);

    const id = sesion.user.id, ipAddress = ipCliente(request.headers), userAgent = request.headers.get("user-agent") ?? "";
    const equipo = `${getBrowserFromUserAgent(userAgent)} en ${getOSFromUserAgent(userAgent)}`;
    const llave = await guardarLlave(id, respuesta.data as unknown as RegistrationResponseJSON, equipo);
    if (!llave) {
        SecurityLogger.auth({ success: false, userId: id, ipAddress, userAgent, reason: "llave_no_verificada" });
        return no("No se pudo comprobar la llave. Empieza de nuevo.", 400);
    }
    SecurityLogger.auth({ success: true, userId: id, ipAddress, userAgent, method: "llave_agregada" });
    await createAuditLog({ action: "passkey.created", category: "security", userId: id, metadata: { nombre: llave.nombre }, ipAddress, userAgent });
    await createNotification({
        type: "PASSWORD_CHANGED", priority: "HIGH", targetUserId: id, title: "Llave de acceso nueva",
        message: `Se agregó «${llave.nombre}» a tu cuenta desde ${equipo}. Si no fuiste tú, quítala en tu perfil y cambia la contraseña.`,
    });
    return NextResponse.json({ llave });
}
