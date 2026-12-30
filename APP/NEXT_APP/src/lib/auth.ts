import NextAuth, { CredentialsSignin } from "next-auth"
import { ipCliente } from "@/lib/ip-cliente";
import { geoDeCloudflare, type GeoCloudflare } from "@/lib/geo-ip";
import Credentials from "next-auth/providers/credentials"
import { randomBytes } from "crypto"
import { prisma } from "@/lib/prisma"
import { verifyPassword, verificarRelleno, hashEmail, decryptEmail } from "@/lib/security.server"
import { estrenarCodigoMfa, gastarIntentoIngreso, gastarIntentoMfa, ingresoCorrecto, olvidarIntentosMfa } from "@/lib/intentos.server"
import { PAUSA_MINUTOS, POR_ORIGEN, debeBloquearCuenta } from "@/lib/auth/politica-ingreso"
import { bloqueaApiSinMfa, bloqueaPorClaveTemporal, rutaDePeticion } from "@/lib/auth/ruta-peticion"
import { readSecret } from "@/lib/read-secret"
import { generateFingerprint, detectAnomalies } from "@/lib/security-hardened"
import { SecurityLogger, shouldBlockIp } from "@/lib/security-logger"
import { logger } from "@/lib/logger"
import { createUserSession, updateSessionActivity } from "@/lib/session-manager"
import { sesionVigente } from "@/lib/sesion-inactiva"
import { verifyMFA } from "@/lib/mfa"
import { gastarCodigoRecuperacion } from "@/lib/mfa-cuenta.server"
import { sanitizeAuthRedirect } from "@/lib/url-security"
import { comprobarEntrada } from "@/lib/llaves.server"
import { checkRateLimit } from "@/lib/redis"
import { claveUsoIp, huellaDe } from "@/lib/ip-uso"
import { logAuth } from "@/lib/audit"
import type { AuthenticationResponseJSON } from "@simplewebauthn/server"
import type { Role } from '@/generated/prisma/client'
import { headers } from "next/headers"
import { after } from "next/server"
import { duracionSesionMs, type Ingreso } from "@/lib/auth/nivel"
import { faltaDosPasos } from "@/lib/politica-acceso.server"

declare module "next-auth" {
    interface User {
        role: Role
        mfaEnabled?: boolean
        sessionTokenId?: string
        ingreso?: Ingreso
        /** ¿La cuenta ya había entrado bien desde ese lugar? */
        loginConocido?: boolean
    }
    interface Session {
        user: {
            id: string
            email: string
            name: string | null
            role: Role
            avatar: string | null
            mfaEnabled?: boolean
            sessionTokenId?: string
        }
    }
}

/* Module augmentation commented - @auth/core/jwt not found in CI
declare module "@auth/core/jwt" {
    interface JWT {
        id: string
        role: Role
        jti?: string // Unique token identifier for session tracking
    }
}
*/

// Generate a unique token ID
function generateTokenId(): string {
    return randomBytes(32).toString("hex");
}

class MFARequiredError extends CredentialsSignin {
    code = "mfa_required"
}

class InvalidMFACodeError extends CredentialsSignin {
    code = "mfa_invalid"
}

/** La llave no está en ninguna cuenta (se quitó del perfil): el navegador puede dejar de ofrecerla. */
class LlaveDesconocidaError extends CredentialsSignin {
    code = "llave_desconocida"
}

/** La respuesta del equipo, tal como la manda el navegador. Lo demás lo comprueba la firma. */
function leerRespuestaDeLlave(texto: unknown): AuthenticationResponseJSON | null {
    if (typeof texto !== "string" || texto.length > 16_384) return null
    try {
        const r = JSON.parse(texto) as AuthenticationResponseJSON
        const partes = [r?.id, r?.response?.clientDataJSON, r?.response?.authenticatorData, r?.response?.signature]
        return partes.every((p) => typeof p === "string" && p.length > 0) && (r.response.userHandle === undefined || typeof r.response.userHandle === "string") ? r : null
    } catch {
        return null
    }
}

const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const SESSION_ACTIVITY_SYNC_INTERVAL_MS = 5 * 60 * 1000;

// Lazy-cached secret used for device fingerprinting (anomaly detection).
// Reads from Docker Secret first, then env var, then generates a one-time value.
// A stable value across restarts avoids false positives in anomaly detection.
let _fingerprintSecret: string | null = null
function getFingerprintSecret(): string {
    if (_fingerprintSecret) return _fingerprintSecret
    try {
        _fingerprintSecret = readSecret('encryption-key', 'ENCRYPTION_KEY')
    } catch {
        _fingerprintSecret = process.env.NEXTAUTH_SECRET
            || randomBytes(32).toString("hex")
    }
    return _fingerprintSecret
}

function sanitizeMFACode(value: unknown): string {
    if (typeof value !== "string") return ""
    return value.replace(/\D/g, "").slice(0, 6)
}

function sanitizeRecoveryCode(value: unknown): string {
    if (typeof value !== "string") return ""
    return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 20).toUpperCase()
}

/** La ruta que puso el proxy y si es una acción del servidor; fuera de una petición no hay cabeceras y las reglas se cierran. */
async function peticionActual(): Promise<{ ruta: string | null; esAccion: boolean }> {
    try {
        const h = await headers()
        return { ruta: rutaDePeticion(h), esAccion: h.has('next-action') }
    } catch {
        return { ruta: null, esAccion: true }
    }
}

/** Trabajo que no cambia la respuesta: se hace cuando ya salió. */
function despues(tarea: () => Promise<unknown>): void {
    const seguro = () => tarea().catch((e) => logger.auth.error('Tarea posterior al ingreso', e))
    try { after(seguro) } catch { void seguro() }
}

const nextAuth = NextAuth({
    providers: [
        Credentials({
            name: "credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
                mfaCode: { label: "Authenticator Code", type: "text" },
                mfaRecoveryCode: { label: "Recovery Code", type: "text" },
            },
            async authorize(credentials, _request) {
                // Get request context for security logging
                const headersList = await headers()
                const ipAddress = ipCliente(headersList)
                const userAgent = headersList.get('user-agent') || 'unknown'
                // Se anota aquí y no en el navegador: quien prueba claves con un programa no iba a avisar de sus propios intentos.
                // Después de responder, para que lo que tarda no cuente si la cuenta existe.
                const anotar = (action: "login.success" | "login.failed", userId: string | null, datos: Record<string, unknown>) =>
                    despues(() => logAuth(action, userId, datos, ipAddress, userAgent.slice(0, 500)))

                // Todo rechazo responde lo mismo (null) y tarda parecido: ni el texto ni el reloj delatan si el correo tiene
                // cuenta, si está suspendida o si quedó en pausa. El motivo real queda en el registro de seguridad.
                if (shouldBlockIp(ipAddress)) {
                    SecurityLogger.auth({
                        success: false,
                        ipAddress,
                        userAgent,
                        reason: 'IP_BLOCKED_THREAT_SCORE',
                        method: 'credentials'
                    })
                    return null
                }

                if (!credentials?.email || !credentials?.password) {
                    logger.auth.debug('Missing credentials')
                    SecurityLogger.auth({
                        success: false,
                        ipAddress,
                        userAgent,
                        reason: 'MISSING_CREDENTIALS',
                        method: 'credentials'
                    })
                    return null
                }

                const email = (credentials.email as string).trim().toLowerCase()
                const password = credentials.password as string
                if (typeof password !== "string" || password.length > 1024 || email.length > 320) return null
                const mfaCode = sanitizeMFACode(credentials.mfaCode)
                const mfaRecoveryCode = sanitizeRecoveryCode(credentials.mfaRecoveryCode)
                logger.auth.debug('Login attempt')

                // Hash email for database lookup (emails are stored as hashes)
                const emailHash = hashEmail(email)

                // Tope por correo y origen, y otro más amplio por cuenta (src/lib/auth/politica-ingreso.ts).
                const intento = await gastarIntentoIngreso(emailHash, ipAddress)
                if (!intento.permitido) {
                    logger.auth.warn('Rate limited')
                    SecurityLogger.bruteForce({
                        ipAddress,
                        userAgent,
                        targetResource: '/api/auth/login',
                        attemptCount: POR_ORIGEN.intentos
                    })
                    return null
                }

                const user = await prisma.user.findUnique({
                    where: { email: emailHash }
                })

                // La clave se comprueba siempre y antes que nada: si no hay cuenta, contra un hash de relleno.
                const passwordMatch = user
                    ? await verifyPassword(password, user.password)
                    : await verificarRelleno(password)

                if (!user) {
                    logger.auth.debug('User not found')
                    SecurityLogger.auth({
                        success: false,
                        ipAddress,
                        userAgent,
                        reason: 'USER_NOT_FOUND',
                        method: 'credentials'
                    })
                    anotar("login.failed", null, { emailHash, reason: 'USER_NOT_FOUND' })
                    return null
                }

                // Check if account is locked (database-backed lockout)
                // Un origen desde el que ya entró no queda fuera por los intentos de otros.
                if (!intento.conocido && user.lockedUntil && user.lockedUntil > new Date()) {
                    logger.auth.warn('Account locked', { userId: user.id })
                    SecurityLogger.auth({
                        success: false,
                        userId: user.id,
                        ipAddress,
                        userAgent,
                        reason: 'ACCOUNT_LOCKED',
                        method: 'credentials'
                    })
                    anotar("login.failed", user.id, { reason: 'ACCOUNT_LOCKED' })
                    return null
                }

                // Check if user is active
                if (user.isActive === false) {
                    logger.auth.warn('Account suspended', { userId: user.id })
                    SecurityLogger.auth({
                        success: false,
                        userId: user.id,
                        ipAddress,
                        userAgent,
                        reason: 'ACCOUNT_SUSPENDED',
                        method: 'credentials'
                    })
                    anotar("login.failed", user.id, { reason: 'ACCOUNT_SUSPENDED' })
                    return null
                }

                // SECURITY: Detect anomalies in request patterns
                const fingerprint = generateFingerprint(
                    ipAddress,
                    userAgent,
                    new Headers([
                        ['accept-language', headersList.get('accept-language') || ''],
                        ['accept-encoding', headersList.get('accept-encoding') || '']
                    ]),
                    getFingerprintSecret()
                )
                const anomalyScore = detectAnomalies(user.id, fingerprint)

                if (anomalyScore.score >= 50) {
                    SecurityLogger.sessionAnomaly({
                        ipAddress,
                        userAgent,
                        userId: user.id,
                        sessionId: 'pre-auth',
                        anomalyType: 'HIGH_ANOMALY_SCORE',
                        details: {
                            score: anomalyScore.score,
                            reasons: anomalyScore.reasons
                        }
                    })

                    // 🛡️ BLOCK HIGH RISK (>80)
                    if (anomalyScore.score >= 80) {
                        logger.auth.error('Blocked high risk login attempt', {
                            userId: user.id,
                            score: anomalyScore.score,
                            reasons: anomalyScore.reasons
                        })
                        anotar("login.failed", user.id, { reason: 'ANOMALY' })
                        return null
                    }
                }

                if (!passwordMatch) {
                    SecurityLogger.auth({
                        success: false,
                        userId: user.id,
                        ipAddress,
                        userAgent,
                        reason: 'INVALID_PASSWORD',
                        method: 'credentials'
                    })
                    anotar("login.failed", user.id, { reason: 'INVALID_PASSWORD' })
                    // Sumar en la base (no a partir de lo leído): con intentos a la vez se perdían cuentas.
                    despues(async () => {
                        const { failedLoginAttempts } = await prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: { increment: 1 } }, select: { failedLoginAttempts: true } })
                        if (!debeBloquearCuenta(failedLoginAttempts)) return
                        await prisma.user.update({ where: { id: user.id }, data: { lockedUntil: new Date(Date.now() + PAUSA_MINUTOS * 60 * 1000) } })
                        logger.auth.warn('Account locked - too many attempts', { userId: user.id })
                        SecurityLogger.bruteForce({ ipAddress, userAgent, targetResource: `/user/${user.id}`, attemptCount: failedLoginAttempts })
                    })
                    return null
                }

                const successfulLoginData: {
                    failedLoginAttempts: number
                    lockedUntil: null
                    lastLoginAt: Date
                    mfaVerifiedAt?: Date
                } = {
                    failedLoginAttempts: 0,
                    lockedUntil: null,
                    lastLoginAt: new Date(),
                }

                let authMethod = 'credentials'
                let ingreso: Ingreso = 'clave'

                if (user.mfaEnabled) {
                    if (!user.mfaSecret) {
                        logger.auth.error('MFA enabled but no secret is configured', { userId: user.id })
                        throw new Error('MFA configuration error. Please contact support.')
                    }

                    if (!mfaCode && !mfaRecoveryCode) {
                        logger.auth.debug('MFA challenge required', { userId: user.id })
                        throw new MFARequiredError()
                    }

                    // Quien llega aquí ya tiene la clave: los códigos llevan su propio tope, por cuenta y sin importar el origen.
                    if (!(await gastarIntentoMfa(user.id, mfaRecoveryCode ? 'recuperacion' : 'codigo')).allowed) {
                        SecurityLogger.bruteForce({ ipAddress, userAgent, targetResource: '/api/auth/login#mfa', attemptCount: POR_ORIGEN.intentos })
                        anotar("login.failed", user.id, { reason: 'MFA_RATE_LIMITED' })
                        throw new InvalidMFACodeError()
                    }

                    if (mfaRecoveryCode) {
                        if (!(await gastarCodigoRecuperacion(user.id, mfaRecoveryCode, user.mfaRecoveryCodes))) {
                            anotar("login.failed", user.id, { reason: 'MFA_RECOVERY_CODE_INVALID' })
                            SecurityLogger.auth({
                                success: false,
                                userId: user.id,
                                ipAddress,
                                userAgent,
                                reason: 'MFA_RECOVERY_CODE_INVALID',
                                method: 'credentials+mfa_recovery'
                            })
                            throw new InvalidMFACodeError()
                        }

                        authMethod = 'credentials+mfa_recovery'
                    } else {
                        const verifiedMFA = verifyMFA(user.mfaSecret, mfaCode) && await estrenarCodigoMfa(user.id, mfaCode)

                        if (!verifiedMFA) {
                            anotar("login.failed", user.id, { reason: 'MFA_CODE_INVALID' })
                            SecurityLogger.auth({
                                success: false,
                                userId: user.id,
                                ipAddress,
                                userAgent,
                                reason: 'MFA_CODE_INVALID',
                                method: 'credentials+mfa'
                            })
                            throw new InvalidMFACodeError()
                        }

                        authMethod = 'credentials+mfa'
                    }

                    successfulLoginData.mfaVerifiedAt = new Date()
                    ingreso = 'dos_pasos'
                }

                await prisma.user.update({
                    where: { id: user.id },
                    data: successfulLoginData
                })

                await ingresoCorrecto(emailHash, ipAddress)
                if (user.mfaEnabled) await olvidarIntentosMfa(user.id)

                // Decrypt email for session (if encrypted version exists)
                const userAny = user as typeof user & { emailEncrypted?: string | null }
                let decryptedEmail = email
                if (userAny.emailEncrypted) {
                    try {
                        decryptedEmail = decryptEmail(userAny.emailEncrypted)
                    } catch (error) {
                        logger.auth.error('Failed to decrypt email during login', {
                            userId: user.id,
                            error: error instanceof Error ? error.message : String(error),
                        })
                        throw new Error('Authentication data error. Please contact support.')
                    }
                }

                // Log successful authentication only after all critical steps succeeded
                SecurityLogger.auth({
                    success: true,
                    userId: user.id,
                    ipAddress,
                    userAgent,
                    method: authMethod
                })
                anotar("login.success", user.id, { metodo: authMethod === 'credentials+mfa_recovery' ? "recuperacion" : ingreso, ...(intento.conocido ? {} : { lugarNuevo: true }) })

                return {
                    id: user.id,
                    email: decryptedEmail,
                    name: user.name,
                    role: user.role,
                    sessionTokenId: generateTokenId(),
                    loginIp: ipAddress,
                    loginUserAgent: userAgent,
                    loginGeo: geoDeCloudflare(headersList),
                    ingreso,
                    loginConocido: intento.conocido,
                }
            }
        }),
        /**
         * Entrar con una llave de acceso (passkey). No pide correo, clave ni código: el equipo firma un reto de un solo uso
         * después de comprobar la huella, la cara o el PIN, y la firma solo vale para este dominio.
         */
        Credentials({
            id: "llave",
            name: "llave",
            credentials: { respuesta: { type: "text" } },
            async authorize(credentials) {
                const headersList = await headers()
                const ipAddress = ipCliente(headersList)
                const userAgent = headersList.get('user-agent') || 'unknown'
                const rechazo = (reason: string, userId?: string) => {
                    SecurityLogger.auth({ success: false, userId, ipAddress, userAgent, reason, method: 'llave' })
                    return null
                }
                const anotar = (action: "login.success" | "login.failed", userId: string | null, reason?: string) =>
                    logAuth(action, userId, { metodo: "llave", ...(reason ? { reason } : {}) }, ipAddress, userAgent.slice(0, 500))

                if (shouldBlockIp(ipAddress)) return rechazo('IP_BLOCKED_THREAT_SCORE')
                if (!(await checkRateLimit(`llave:${huellaDe(claveUsoIp(ipAddress))}`, 20, 15 * 60)).allowed) return rechazo('RATE_LIMITED')
                const respuesta = leerRespuestaDeLlave(credentials?.respuesta)
                if (!respuesta) return rechazo('MISSING_CREDENTIALS')

                const entrada = await comprobarEntrada(respuesta)
                if (entrada.como === "desconocida") {
                    rechazo('PASSKEY_UNKNOWN')
                    await anotar("login.failed", null, 'PASSKEY_UNKNOWN')
                    throw new LlaveDesconocidaError()
                }
                if (entrada.como === "no") {
                    await anotar("login.failed", null, 'PASSKEY_INVALID')
                    return rechazo('PASSKEY_INVALID')
                }

                const user = await prisma.user.findUnique({ where: { id: entrada.userId } })
                if (!user?.isActive) {
                    await anotar("login.failed", entrada.userId, 'ACCOUNT_SUSPENDED')
                    return rechazo('ACCOUNT_SUSPENDED', entrada.userId)
                }
                if (!user.emailEncrypted) return rechazo('EMAIL_UNAVAILABLE', user.id)

                // La pausa por claves fallidas no frena una llave: quien prueba claves ajenas no deja fuera a su titular.
                await prisma.user.update({
                    where: { id: user.id },
                    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), mfaVerifiedAt: new Date() },
                })
                await ingresoCorrecto(user.email, ipAddress)
                const email = decryptEmail(user.emailEncrypted)
                SecurityLogger.auth({ success: true, userId: user.id, ipAddress, userAgent, method: 'llave' })
                await anotar("login.success", user.id)

                return {
                    id: user.id,
                    email,
                    name: user.name,
                    role: user.role,
                    sessionTokenId: generateTokenId(),
                    loginIp: ipAddress,
                    loginUserAgent: userAgent,
                    loginGeo: geoDeCloudflare(headersList),
                    loginLlave: entrada.llaveId,
                    ingreso: 'llave' as const,
                }
            }
        })
    ],
    callbacks: {
        async jwt({ token, user, trigger }) {
            const now = Date.now()
            const authToken = token as typeof token & {
                id?: string
                role?: Role
                jti?: string
                sessionTokenId?: string
                updatedAt?: number
                lastActivitySyncAt?: number
            }

            if (user) {
                const signedInUser = user as typeof user & {
                    sessionTokenId?: string
                    loginIp?: string
                    loginUserAgent?: string
                    loginGeo?: GeoCloudflare
                    loginLlave?: string
                }

                authToken.id = user.id as string
                authToken.role = user.role
                const sessionTokenId = signedInUser.sessionTokenId || generateTokenId()
                authToken.jti = sessionTokenId
                authToken.sessionTokenId = sessionTokenId
                authToken.lastActivitySyncAt = now
                const ingreso = signedInUser.ingreso ?? 'clave'

                try {
                    await createUserSession({
                        userId: authToken.id as string,
                        tokenId: sessionTokenId,
                        ipAddress: signedInUser.loginIp,
                        userAgent: signedInUser.loginUserAgent,
                        geo: signedInUser.loginGeo,
                        passkeyId: signedInUser.loginLlave,
                        ingreso,
                        conocido: signedInUser.loginConocido,
                        expiresAt: new Date(now + Math.min(SESSION_MAX_AGE_SECONDS * 1000, duracionSesionMs(ingreso))),
                    })
                } catch (error) {
                    logger.auth.error("Failed to register user session", error)
                    // Fail closed: do not issue/accept JWTs that cannot be bound to UserSession.
                    throw new Error("Session registration failed. Please try again.")
                }
            }

            // Handle session updates (e.g., role changes)
            if (trigger === "update") {
                // Token refresh - could re-fetch user data here if needed
                authToken.updatedAt = now
            }

            if (typeof authToken.lastActivitySyncAt !== "number") {
                authToken.lastActivitySyncAt = now
            }

            if (
                authToken.jti &&
                now - authToken.lastActivitySyncAt >= SESSION_ACTIVITY_SYNC_INTERVAL_MS
            ) {
                try {
                    await updateSessionActivity(authToken.jti)
                    authToken.lastActivitySyncAt = now
                } catch (error) {
                    logger.auth.error("Failed to update session activity", error)
                }
            }

            return authToken
        },
        async session({ session, token }) {
            if (token) {
                const sessionTokenId =
                    (token as typeof token & { sessionTokenId?: string }).sessionTokenId
                    || token.jti as string | undefined

                session.user.id = token.id as string
                session.user.role = token.role as Role
                session.user.sessionTokenId = sessionTokenId
                // Expose both aliases so the auth wrapper and sign-out handling
                // keep working even if Auth.js omits the reserved jti claim later.
                ;(session as typeof session & { jti?: string }).jti = sessionTokenId
            }
            return session
        },
        async redirect({ url, baseUrl }) {
            return sanitizeAuthRedirect(url, baseUrl, "/admin")
        }
    },
    events: {
        async signOut(message) {
            const token = (message as {
                token?: {
                    jti?: string
                    sessionTokenId?: string
                }
            }).token
            const tokenId = token?.sessionTokenId || token?.jti

            if (!tokenId) {
                return
            }

            try {
                const sesion = await prisma.userSession.findUnique({ where: { tokenId }, select: { userId: true, isActive: true, ipAddress: true, userAgent: true } })
                if (!sesion?.isActive) return
                await prisma.userSession.update({ where: { tokenId }, data: { isActive: false, revokedAt: new Date(), revokeReason: 'logout' } })
                await logAuth("logout", sesion.userId, {}, sesion.ipAddress ?? undefined, sesion.userAgent ?? undefined)
            } catch (error) {
                logger.auth.error('Failed to revoke session on sign out', error)
            }
        }
    },
    pages: {
        signIn: "/acceso",
        error: "/acceso",
    },
    session: {
        strategy: "jwt",
        maxAge: SESSION_MAX_AGE_SECONDS,
        updateAge: 24 * 60 * 60,
    },
    // SECURITY: Secure cookie configuration to prevent session hijacking
    cookies: {
        sessionToken: {
            name: process.env.NODE_ENV === 'production'
                ? '__Secure-authjs.session-token'
                : 'authjs.session-token',
            options: {
                httpOnly: true,
                sameSite: 'lax',
                path: '/',
                secure: process.env.NODE_ENV === 'production',
            },
        },
        callbackUrl: {
            name: process.env.NODE_ENV === 'production'
                ? '__Secure-authjs.callback-url'
                : 'authjs.callback-url',
            options: {
                httpOnly: true,
                sameSite: 'lax',
                path: '/',
                secure: process.env.NODE_ENV === 'production',
            },
        },
        csrfToken: {
            name: process.env.NODE_ENV === 'production'
                ? '__Host-authjs.csrf-token'
                : 'authjs.csrf-token',
            options: {
                httpOnly: true,
                sameSite: 'lax',
                path: '/',
                secure: process.env.NODE_ENV === 'production',
            },
        },
    },
    // SECURITY: Trust host in Docker/reverse proxy setups
    // AUTH_TRUST_HOST env var allows override for containerized deployments
    trustHost: process.env.AUTH_TRUST_HOST === "true" || process.env.NODE_ENV !== "production",
})

const baseAuth = nextAuth.auth

export const handlers = nextAuth.handlers
export const signIn = nextAuth.signIn
export const signOut = nextAuth.signOut
export const auth: typeof baseAuth = (async (..._args) => {
    const session = await baseAuth()

    if (!session?.user?.email) {
        return session
    }

    const normalizedEmail = session.user.email.trim().toLowerCase()
    const userLookup = session.user.id
        ? { id: session.user.id }
        : { email: hashEmail(normalizedEmail) }

    const jti = session.user.sessionTokenId ||
        (session as typeof session & { jti?: string }).jti

    // Run user lookup and session validity check in parallel
    const [user, activeSession] = await Promise.all([
        prisma.user.findUnique({
            where: userLookup,
            select: {
                id: true,
                emailEncrypted: true,
                isActive: true,
                role: true,
                name: true,
                avatar: true,
                mfaEnabled: true,
                mustChangePassword: true,
            },
        }),
        // Validate jti against UserSession — prevents stolen JWTs from remaining valid
        // after password change, MFA disable, or explicit session revocation. También vence sola tras un día sin uso.
        jti
            ? prisma.userSession.findFirst({
                where: { tokenId: jti, ...sesionVigente() },
                select: { id: true },
            })
            : Promise.resolve(null),
    ])

    if (!user?.isActive) {
        return null
    }

    // Token MUST have a jti AND it must match an active UserSession.
    // Tokens without jti (legacy, pre-hardening) are rejected — forces re-login.
    if (!jti || !activeSession) {
        logger.auth.warn('Session rejected in auth wrapper', {
            userId: session.user.id,
            reason: !jti ? 'missing_jti' : 'inactive_or_missing_user_session',
        })
        return null
    }

    const { ruta, esAccion } = await peticionActual()
    if (bloqueaApiSinMfa(ruta, !(await faltaDosPasos(user.mfaEnabled)))) {
        return null
    }
    if (user.mustChangePassword && bloqueaPorClaveTemporal(ruta, esAccion)) {
        return null
    }

    return {
        ...session,
        user: {
            ...session.user,
            id: user.id,
            email: user.emailEncrypted ? decryptEmail(user.emailEncrypted) : normalizedEmail,
            name: user.name,
            role: user.role,
            avatar: user.avatar ?? null,
            mfaEnabled: user.mfaEnabled,
        },
    }
}) as typeof baseAuth
