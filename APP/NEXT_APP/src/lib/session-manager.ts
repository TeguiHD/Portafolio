/**
 * Session Management Service
 * Handles user session tracking, concurrent session detection, and session revocation
 */

import { prisma } from "@/lib/prisma";
import { createAuditLog, AuditActions } from "@/lib/audit";
import { createNotification } from "@/lib/notificationService";
import type { GeoCloudflare } from "@/lib/geo-ip";
import type { Ingreso } from "@/lib/auth/nivel";
import { sesionCaduca, sesionVigente } from "@/lib/sesion-inactiva";

const MAX_ACTIVE_SESSIONS_PER_USER = 5;

interface ActiveSessionSnapshot {
    id: string;
    tokenId: string;
    ipAddress: string | null;
    browser: string | null;
    device: string | null;
    os: string | null;
    lastActivity: Date;
    createdAt: Date;
}

function buildSessionFingerprint(session: {
    ipAddress?: string | null;
    browser?: string | null;
    device?: string | null;
    os?: string | null;
}): string {
    return [
        session.ipAddress || "unknown-ip",
        session.browser || "unknown-browser",
        session.device || "unknown-device",
        session.os || "unknown-os",
    ].join("|");
}

function countUniqueSessions(sessions: ActiveSessionSnapshot[]): number {
    return new Set(sessions.map((session) => buildSessionFingerprint(session))).size;
}

function normalizeIpAddress(ipAddress?: string | null): string | null {
    if (!ipAddress) return null;

    const trimmed = ipAddress.trim();
    if (!trimmed || trimmed === "unknown") return null;

    return trimmed.startsWith("::ffff:") ? trimmed.slice(7) : trimmed;
}

// Helper to extract browser name from user agent
export function getBrowserFromUserAgent(userAgent: string | null): string {
    if (!userAgent) return "Unknown";

    if (userAgent.includes("Edg/")) return "Edge";
    if (userAgent.includes("Opera/") || userAgent.includes("OPR/")) return "Opera";
    if (userAgent.includes("Chrome/")) return "Chrome";
    if (userAgent.includes("Firefox/")) return "Firefox";
    if (userAgent.includes("Safari/") && !userAgent.includes("Chrome")) return "Safari";
    if (userAgent.includes("MSIE") || userAgent.includes("Trident/")) return "Internet Explorer";

    return "Other";
}

// Helper to extract device type from user agent
export function getDeviceFromUserAgent(userAgent: string | null): string {
    if (!userAgent) return "Unknown";

    const ua = userAgent.toLowerCase();
    if (ua.includes("tablet") || ua.includes("ipad")) return "tablet";
    if (ua.includes("mobile") || ua.includes("android") || ua.includes("iphone")) return "mobile";

    return "desktop";
}

// Helper to extract OS from user agent
export function getOSFromUserAgent(userAgent: string | null): string {
    if (!userAgent) return "Unknown";

    if (userAgent.includes("iPhone") || userAgent.includes("iPad")) return "iOS";
    if (userAgent.includes("Android")) return "Android";
    if (userAgent.includes("Windows")) return "Windows";
    if (userAgent.includes("Mac OS")) return "macOS";
    if (userAgent.includes("Linux")) return "Linux";

    return "Other";
}

interface CreateSessionParams {
    userId: string;
    tokenId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    expiresAt: Date;
    /** La llave de acceso con que se abrió, si fue con una. */
    passkeyId?: string;
    /** Con qué se entró: decide cuánto dura y si ya confirmó quién es. */
    ingreso: Ingreso;
    /** ¿La cuenta ya había entrado bien desde ese lugar? Si no, se avisa aunque no haya otra sesión abierta. */
    conocido?: boolean;
    /** País y ciudad que entrega Cloudflare con la petición de inicio de sesión. */
    geo?: GeoCloudflare | null;
}

/**
 * Create a new user session and check for concurrent sessions
 */
export async function createUserSession(params: CreateSessionParams): Promise<{
    session: { id: string };
    concurrentSessions: number;
    isNewLocation: boolean;
}> {
    const { userId, tokenId, ipAddress, userAgent, expiresAt, geo, passkeyId, ingreso, conocido } = params;
    const normalizedIpAddress = normalizeIpAddress(ipAddress);

    const browser = getBrowserFromUserAgent(userAgent || null);
    const device = getDeviceFromUserAgent(userAgent || null);
    const os = getOSFromUserAgent(userAgent || null);
    const currentFingerprint = buildSessionFingerprint({ ipAddress: normalizedIpAddress, browser, device, os });

    const city = geo?.city || null;
    const country = geo?.country || null;
    const countryCode = geo?.countryCode || null;

    await prisma.userSession.updateMany({
        where: { userId, ...sesionCaduca() },
        data: {
            isActive: false,
            revokedAt: new Date(),
            revokeReason: "expired",
        },
    });

    // Get existing active sessions for concurrent detection
    const existingSessions = await prisma.userSession.findMany({
        where: { userId, ...sesionVigente() },
        select: {
            id: true,
            tokenId: true,
            ipAddress: true,
            browser: true,
            device: true,
            os: true,
            lastActivity: true,
            createdAt: true,
        },
    });

    const equivalentSessions = existingSessions.filter(
        (session) => buildSessionFingerprint(session) === currentFingerprint
    );

    if (equivalentSessions.length > 0) {
        await prisma.userSession.updateMany({
            where: {
                id: { in: equivalentSessions.map((session) => session.id) },
                isActive: true,
            },
            data: {
                isActive: false,
                revokedAt: new Date(),
                revokeReason: "replaced_by_new_login",
            },
        });
    }

    let remainingSessions: ActiveSessionSnapshot[] = existingSessions.filter(
        (session) => !equivalentSessions.some((equivalent) => equivalent.id === session.id)
    );

    const overflowCount = Math.max(0, remainingSessions.length - (MAX_ACTIVE_SESSIONS_PER_USER - 1));
    if (overflowCount > 0) {
        const oldestSessions = [...remainingSessions]
            .sort((left, right) => left.lastActivity.getTime() - right.lastActivity.getTime())
            .slice(0, overflowCount);

        await prisma.userSession.updateMany({
            where: {
                id: { in: oldestSessions.map((session) => session.id) },
                isActive: true,
            },
            data: {
                isActive: false,
                revokedAt: new Date(),
                revokeReason: "session_limit_enforced",
            },
        });

        remainingSessions = remainingSessions.filter(
            (session) => !oldestSessions.some((oldest) => oldest.id === session.id)
        );
    }

    // Check if this is a new location (different IP)
    const isNewLocation = conocido === false || (existingSessions.length > 0 &&
        !existingSessions.some(s => s.ipAddress === normalizedIpAddress));

    // Check for concurrent sessions from different devices/browsers
    const differentDeviceSessions = remainingSessions.filter(
        (session) => buildSessionFingerprint(session) !== currentFingerprint
    );
    const concurrentSessionCount = countUniqueSessions(differentDeviceSessions);

    // Create the new session
    const session = await prisma.userSession.create({
        data: {
            userId,
            tokenId,
            ipAddress: normalizedIpAddress,
            userAgent: userAgent || null,
            browser,
            device,
            os,
            city,
            country,
            countryCode,
            expiresAt,
            passkeyId,
            ingreso,
        },
        select: { id: true },
    });

    // If there are concurrent sessions from different locations, create notification
    if (concurrentSessionCount > 0) {
        await createNotification({
            type: "CONCURRENT_SESSION_DETECTED",
            priority: "HIGH",
            title: "Sesión detectada en otro dispositivo",
            message: `Entraron a tu cuenta desde ${browser} en ${os}. ${concurrentSessionCount === 1 ? "Hay otra sesión abierta" : `Hay otras ${concurrentSessionCount} sesiones abiertas`} en otro equipo o lugar. Si no fuiste tú, ciérrala y cambia tu clave.`,
            metadata: {
                newIP: ipAddress,
                country,
                countryCode,
                newBrowser: browser,
                newDevice: device,
                existingSessions: concurrentSessionCount,
                enforcedSessionLimit: MAX_ACTIVE_SESSIONS_PER_USER,
                replacedSessions: equivalentSessions.length + overflowCount,
            },
            targetUserId: userId,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
        });

        // Log security event
        await createAuditLog({
            action: AuditActions.CONCURRENT_SESSION,
            category: "security",
            userId,
            metadata: {
                newIP: ipAddress?.substring(0, 10) + "...",
                country,
                existingSessions: concurrentSessionCount,
                browser,
                device,
            },
            ipAddress: normalizedIpAddress || undefined,
            userAgent: userAgent || undefined,
        });
    }

    // If this is a new location, create a different notification
    if (isNewLocation && differentDeviceSessions.length === 0) {
        await createNotification({
            type: "SESSION_FROM_NEW_LOCATION",
            priority: "MEDIUM",
            title: "Entraron a tu cuenta desde un lugar nuevo",
            message: `${browser} en ${os}${city || country ? `, cerca de ${city || country}` : ""}. Si no fuiste tú, cierra esa sesión en Mi perfil y cambia tu clave.`,
            metadata: {
                ip: ipAddress,
                country,
                countryCode,
                browser,
                device,
                os,
            },
            targetUserId: userId,
            expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48h
        });
    }

    return {
        session,
        concurrentSessions: concurrentSessionCount,
        isNewLocation,
    };
}

/**
 * Get all active sessions for a user
 */
export async function getUserSessions(userId: string) {
    return prisma.userSession.findMany({
        where: { userId, ...sesionVigente() },
        orderBy: { lastActivity: "desc" },
        select: {
            id: true,
            tokenId: true,
            ipAddress: true,
            browser: true,
            device: true,
            os: true,
            city: true,
            country: true,
            countryCode: true,
            lastActivity: true,
            createdAt: true,
            expiresAt: true,
        },
    });
}

/**
 * Revoke a specific session
 */
export async function revokeSession(
    sessionId: string,
    userId: string,
    reason: string = "manual_revoke",
    actorId?: string
): Promise<boolean> {
    const session = await prisma.userSession.findFirst({
        where: {
            id: sessionId,
            userId,
            isActive: true,
        },
    });

    if (!session) return false;

    await prisma.userSession.update({
        where: { id: sessionId },
        data: {
            isActive: false,
            revokedAt: new Date(),
            revokeReason: reason,
        },
    });

    // Log the revocation
    await createAuditLog({
        action: AuditActions.SESSION_REVOKED,
        category: "security",
        userId: actorId || userId,
        targetId: sessionId,
        targetType: "session",
        metadata: {
            reason,
            revokedSessionIP: session.ipAddress,
            revokedSessionBrowser: session.browser,
        },
    });

    return true;
}

/**
 * Revoke all sessions for a user except the current one
 */
export async function revokeAllOtherSessions(
    userId: string,
    currentTokenId: string
): Promise<number> {
    const result = await prisma.userSession.updateMany({
        where: {
            userId,
            tokenId: { not: currentTokenId },
            isActive: true,
        },
        data: {
            isActive: false,
            revokedAt: new Date(),
            revokeReason: "revoke_all_others",
        },
    });

    if (result.count > 0) {
        await createAuditLog({
            action: AuditActions.SESSION_REVOKED,
            category: "security",
            userId,
            metadata: {
                reason: "revoke_all_others",
                count: result.count,
            },
        });
    }

    return result.count;
}

/**
 * Anota que la sesión se usó. Solo si todavía vale: este aviso corre antes de comprobarla, y sin el filtro una sesión
 * olvidada por días se renovaría sola con la primera petición.
 */
export async function updateSessionActivity(tokenId: string): Promise<void> {
    await prisma.userSession.updateMany({
        where: { tokenId, ...sesionVigente() },
        data: { lastActivity: new Date() },
    });
}

/**
 * Cleanup expired sessions (should run periodically)
 */
export async function cleanupExpiredSessions(): Promise<number> {
    const result = await prisma.userSession.updateMany({
        where: sesionCaduca(),
        data: {
            isActive: false,
            revokeReason: "expired",
        },
    });

    return result.count;
}
