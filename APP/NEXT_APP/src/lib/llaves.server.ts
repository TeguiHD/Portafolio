import "server-only";
import { randomBytes } from "node:crypto";
import {
    generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
    type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";
import { gestorDe, nombreLlave, type EstadoLlaves, type LlaveGuardada } from "@/lib/llaves";

/**
 * Llaves de acceso (passkeys): el servidor guarda solo la clave pública. Cada reto sirve una vez y vence. Una llave exige
 * huella, cara o PIN en el equipo (algo que se tiene y algo que se es), así que reemplaza a la clave y al código juntos.
 */
export const MAX_LLAVES = 10;
const ALTA_SEGUNDOS = 5 * 60;
/** Generoso: el campo del correo ofrece la llave desde que se abre la página, y puede quedar abierta un buen rato. */
const ENTRADA_SEGUNDOS = 30 * 60;

/** El origen sale de la configuración, nunca de la cabecera Host: una dirección ajena no puede pedir llaves de esta. */
export function sitioDeLlaves(): { origen: string; rpID: string } {
    const url = new URL(process.env.AUTH_URL || process.env.NEXTAUTH_URL || "http://localhost:3000");
    return { origen: url.origin, rpID: url.hostname };
}

const claveAlta = (userId: string) => `llave:alta:${userId}`;
const claveReto = (reto: string) => `llave:reto:${reto}`;

export async function llavesDe(userId: string): Promise<LlaveGuardada[]> {
    const filas = await prisma.passkey.findMany({
        where: { userId }, orderBy: { createdAt: "asc" },
        select: { id: true, name: true, aaguid: true, backedUp: true, createdAt: true, lastUsedAt: true },
    });
    return filas.map((f) => ({ id: f.id, nombre: f.name, gestor: gestorDe(f.aaguid), sincronizada: f.backedUp, creada: f.createdAt.toISOString(), usada: f.lastUsedAt?.toISOString() ?? null }));
}

/** Lo que el perfil le avisa al gestor del equipo. Siempre recién leído: con una lista vieja, el gestor escondería llaves buenas. */
export async function estadoDeLlaves(userId: string): Promise<EstadoLlaves> {
    const [llaves, usuario] = await Promise.all([llavesDe(userId), prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passkeyUserId: true } })]);
    return { llaves, quien: usuario.passkeyUserId };
}

/** El identificador que ve el gestor de llaves: 32 bytes al azar, uno por cuenta. */
async function identificador(userId: string): Promise<string> {
    const { passkeyUserId } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passkeyUserId: true } });
    if (passkeyUserId) return passkeyUserId;
    // Dos pestañas a la vez: gana la primera y las dos usan el mismo.
    await prisma.user.updateMany({ where: { id: userId, passkeyUserId: null }, data: { passkeyUserId: randomBytes(32).toString("base64url") } });
    return (await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passkeyUserId: true } })).passkeyUserId!;
}

export async function opcionesAlta(usuario: { id: string; correo: string; nombre: string | null }) {
    const { rpID } = sitioDeLlaves();
    const [quien, yaTiene] = await Promise.all([
        identificador(usuario.id),
        prisma.passkey.findMany({ where: { userId: usuario.id }, select: { id: true, transports: true } }),
    ]);
    if (yaTiene.length >= MAX_LLAVES) return null;
    const opciones = await generateRegistrationOptions({
        rpName: rpID, rpID, userName: usuario.correo, userDisplayName: usuario.nombre ?? "",
        userID: new Uint8Array(Buffer.from(quien, "base64url")),
        attestationType: "none",
        excludeCredentials: yaTiene.map((l) => ({ id: l.id, transports: l.transports })),
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    await (await getRedisClient()).set(claveAlta(usuario.id), opciones.challenge, { EX: ALTA_SEGUNDOS });
    return opciones;
}

export async function guardarLlave(userId: string, respuesta: RegistrationResponseJSON, nombreEquipo: string): Promise<LlaveGuardada | null> {
    const reto = await (await getRedisClient()).getDel(claveAlta(userId));
    if (!reto) return null;
    const { origen, rpID } = sitioDeLlaves();
    const r = await verifyRegistrationResponse({ response: respuesta, expectedChallenge: reto, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true }).catch(() => null);
    if (!r?.verified) return null;
    const { credential, credentialDeviceType, credentialBackedUp, aaguid } = r.registrationInfo;
    if ((await prisma.passkey.count({ where: { userId } })) >= MAX_LLAVES) return null;
    const fila = await prisma.passkey.create({
        data: {
            id: credential.id, userId, publicKey: credential.publicKey, counter: BigInt(credential.counter),
            deviceType: credentialDeviceType, backedUp: credentialBackedUp, transports: credential.transports ?? [], aaguid,
            name: nombreLlave(gestorDe(aaguid) ?? nombreEquipo) || "Llave de acceso",
        },
    });
    return { id: fila.id, nombre: fila.name, gestor: gestorDe(aaguid), sincronizada: fila.backedUp, creada: fila.createdAt.toISOString(), usada: null };
}

/** Sin decir de quién es: el navegador muestra las llaves que tenga de este sitio y ella dice la cuenta. */
export async function opcionesEntrada() {
    const { rpID } = sitioDeLlaves();
    const opciones = await generateAuthenticationOptions({ rpID, allowCredentials: [], userVerification: "required" });
    await (await getRedisClient()).set(claveReto(opciones.challenge), "1", { EX: ENTRADA_SEGUNDOS });
    return opciones;
}

export type EntradaConLlave = { como: "ok"; userId: string; llaveId: string } | { como: "desconocida" } | { como: "no" };

export async function comprobarEntrada(respuesta: AuthenticationResponseJSON): Promise<EntradaConLlave> {
    const llave = await prisma.passkey.findUnique({ where: { id: respuesta.id }, include: { user: { select: { passkeyUserId: true } } } });
    const r = await getRedisClient();
    if (!llave) {
        // Solo se dice «desconocida» a quien trae un reto nuestro sin usar: si no, serviría para preguntar qué llaves existen.
        return await gastarReto(r, respuesta) ? { como: "desconocida" } : { como: "no" };
    }
    const de = respuesta.response.userHandle;
    if (de && de !== llave.user.passkeyUserId) return { como: "no" };
    const { origen, rpID } = sitioDeLlaves();
    const v = await verifyAuthenticationResponse({
        response: respuesta, expectedOrigin: origen, expectedRPID: rpID, requireUserVerification: true,
        expectedChallenge: async (reto) => (await r.getDel(claveReto(reto))) === "1",
        credential: { id: llave.id, publicKey: new Uint8Array(llave.publicKey), counter: Number(llave.counter), transports: llave.transports },
    }).catch(() => null);
    if (!v?.verified) return { como: "no" };
    await prisma.passkey.update({
        where: { id: llave.id },
        data: { counter: BigInt(v.authenticationInfo.newCounter), backedUp: v.authenticationInfo.credentialBackedUp, lastUsedAt: new Date() },
    });
    return { como: "ok", userId: llave.userId, llaveId: llave.id };
}

async function gastarReto(r: Awaited<ReturnType<typeof getRedisClient>>, respuesta: AuthenticationResponseJSON): Promise<boolean> {
    try {
        const { challenge } = JSON.parse(Buffer.from(respuesta.response.clientDataJSON, "base64url").toString("utf8")) as { challenge?: unknown };
        return typeof challenge === "string" && challenge.length < 200 && (await r.getDel(claveReto(challenge))) === "1";
    } catch { return false; }
}
