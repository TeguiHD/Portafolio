"use client";

import { nombreAccion } from "@/modules/admin/auditoria/nombres";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { useState, useCallback, useRef, useEffect, useId, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { copiarTexto } from "@/lib/tools/copiar";
import {
    Shield, Activity, Monitor, Clock, Key, Edit3, Save, X, LogOut, Download, Eye, EyeOff, CheckCircle, AlertTriangle, Globe, RefreshCw, Copy, Check, Smartphone, ChevronDown, Loader2, QrCode, ShieldCheck, ShieldOff, MapPin, Laptop, Tablet
} from "lucide-react";
import type { LlaveGuardada } from "@/lib/llaves";
import { HORAS_SIN_USO } from "@/lib/sesion-inactiva";
import { FOCO, BTN_PRI, BTN_SEC, BTN_ICONO, CAMPO, CAMPO_CODIGO, OJO, ETIQUETA, BLOQUE, TITULO_BLOQUE, SECCION, CUENTA, GIRO } from "./estilos";
import { Clave } from "./Clave";
import { DosPasos } from "./DosPasos";
import { LlavesDeAcceso } from "./Llaves";

// ─── Types ─────────────────────────────────────────────────────────
interface ProfileUser {
    id: string;
    name: string | null;
    email: string;
    role: string;
    avatar: string | null;
    createdAt: string;
    lastLoginAt: string | null;
    sharingCode: string | null;
    dataExportedAt: string | null;
    mfaEnabled: boolean;
    passwordChangedAt: string | null;
}

interface SessionInfo {
    id: string;
    /** La que está usando esta página. */
    actual: boolean;
    browser: string | null;
    device: string | null;
    os: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    city: string | null;
    country: string | null;
    countryCode: string | null;
    lastActivity: string;
    createdAt: string;
}

interface PermissionInfo {
    name: string;
    description: string | null;
}

interface ActivityInfo {
    id: string;
    action: string;
    details: string | null;
    createdAt: string;
}

/** Las llaves de acceso, con el dominio y el identificador que ve el gestor de llaves del equipo. */
interface Llaves { rpID: string; iniciales: LlaveGuardada[] }

/** Una sola página (sin pestañas): el índice baja a cada sección. ?tab= de los enlaces viejos (notificaciones) lleva a su sección. */
const SECCION_DE_TAB: Record<string, string> = { general: "datos", security: "seguridad", sessions: "sesiones", permissions: "permisos", activity: "actividad" };

const ROLES: Record<string, string> = {
    SUPERADMIN: "Superadministrador",
    ADMIN: "Administrador",
    MODERATOR: "Moderador",
    USER: "Usuario",
};
const nombreRol = (rol: string) => ROLES[rol] ?? rol;

// ─── Helpers ───────────────────────────────────────────────────────
/** Los detalles de la auditoría llegan como JSON: se muestran en palabras (navegador, sistema, equipo, lugar), nunca crudos. */
function resumenDetalle(detalle: string | null): string | null {
    if (!detalle || detalle === "{}" || detalle === "null") return null;
    let d: unknown;
    try { d = JSON.parse(detalle); } catch { return /[{}"]/.test(detalle) ? null : detalle.slice(0, 120); }
    if (typeof d === "string") return d.slice(0, 120);
    if (!d || typeof d !== "object") return null;
    const o = d as Record<string, unknown>;
    const t = (k: string) => (typeof o[k] === "string" && o[k] ? String(o[k]) : null);
    const lugar = [t("city"), t("country")].filter(Boolean).join(", ") || null;
    const partes = [t("newBrowser") ?? t("browser"), t("os"), t("newDevice") ?? t("device"), lugar].filter(Boolean);
    return partes.length ? partes.join(", ") : null;
}

function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "justo ahora";
    if (mins < 60) return `hace ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `hace ${hrs}h`;
    const days = Math.floor(hrs / 24);
    return days === 1 ? "ayer" : `hace ${days} días`;
}

// Con la zona fija y reloj de 24 horas: el servidor (en UTC) y el navegador (en Chile) escriben lo mismo y React no
// choca al hidratar (#418). Con «a. m.», Node pone un espacio normal y Chrome uno duro (U+00A0): nunca coincidían.
function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("es-CL", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Santiago" });
}

function formatDateTime(dateStr: string) {
    return new Date(dateStr).toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Santiago" });
}

const sinSuscripcion = () => () => {};
/**
 * «hace 5 min» depende de la hora del navegador: en el servidor y al hidratar va la fecha (la misma en los dos), y el
 * tiempo relativo después de montar. Antes se calculaba en el render y daba el error #418 de React. Con `conFecha`, el
 * relativo va seguido de la fecha.
 */
function Hace({ fecha, conFecha = false }: { fecha: string; conFecha?: boolean }) {
    const montado = useSyncExternalStore(sinSuscripcion, () => true, () => false);
    const completa = formatDateTime(fecha);
    return <time dateTime={fecha} title={completa}>{!montado ? completa : conFecha ? `${timeAgo(fecha)}, ${completa}` : timeAgo(fecha)}</time>;
}

function DeviceIcon({ device, os }: { device: string | null; os: string | null }) {
    const d = (device || os || "").toLowerCase();
    if (d.includes("mobile") || d.includes("android") || d.includes("iphone"))
        return <Smartphone size={18} className="text-[var(--mut)]" aria-hidden="true" />;
    if (d.includes("tablet") || d.includes("ipad")) return <Tablet size={18} className="text-[var(--mut)]" aria-hidden="true" />;
    return <Laptop size={18} className="text-[var(--mut)]" aria-hidden="true" />;
}

/** Los códigos de antes de que la auditoría usara nombres con punto; los de hoy salen de la misma lista que en Auditoría. */
const CODIGOS_VIEJOS: Record<string, string> = {
    PASSWORD_CHANGE_FAILED: "password.change_failed", LOGIN: "login.success", LOGOUT: "logout", PASSWORD_CHANGE: "password.changed",
    PROFILE_UPDATE: "profile.updated", SESSION_REVOKED: "session.revoked", QUOTATION_CREATE: "quotation.created", QUOTATION_UPDATE: "quotation.updated",
};

function buildPaginationItems(currentPage: number, totalPages: number): Array<number | string> {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const items: Array<number | string> = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) {
        items.push("ellipsis-start");
    }

    for (let pageNumber = start; pageNumber <= end; pageNumber++) {
        items.push(pageNumber);
    }

    if (end < totalPages - 1) {
        items.push("ellipsis-end");
    }

    items.push(totalPages);
    return items;
}

// ─── Main Component ────────────────────────────────────────────────
export function ProfilePageClient({
    user,
    sessions,
    permissions,
    recentActivity,
    totalActivityCount,
    llaves,
    exigidos,
}: {
    user: ProfileUser;
    sessions: SessionInfo[];
    permissions: PermissionInfo[];
    recentActivity: ActivityInfo[];
    totalActivityCount: number;
    llaves: Llaves;
    /** El superadministrador exige los dos pasos a todas las cuentas. */
    exigidos: boolean;
}) {
    const bloqueado = exigidos && !user.mfaEnabled;
    const [isEditing, setIsEditing] = useState(false);
    const router = useRouter();
    const idNombre = useId();

    // Handle ?tab= query parameter from URL (e.g., from notification links)
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const destino = bloqueado ? "seguridad" : SECCION_DE_TAB[params.get("tab") ?? ""];
        if (destino) document.getElementById(destino)?.scrollIntoView({ block: "start" });
        if (bloqueado) toast.warning("Activa la verificación en dos pasos", { description: "El panel la exige para abrir las demás secciones.", duration: 10000 });
    }, [bloqueado]);
    const [name, setName] = useState(user.name || "");
    const [saving, setSaving] = useState(false);

    const handleSaveName = useCallback(async () => {
        if (!name.trim()) {
            toast.error("El nombre no puede estar vacío");
            return;
        }
        if (name.trim().length < 2) {
            toast.error("El nombre debe tener al menos 2 caracteres");
            return;
        }
        setSaving(true);
        try {
            const res = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: name.trim() }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Error al guardar");
            toast.success("Nombre actualizado correctamente");
            setIsEditing(false);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Error al actualizar el nombre");
        } finally {
            setSaving(false);
        }
    }, [name]);

    const handleRevokeSession = useCallback(async (sessionId: string) => {
        if (!(await confirmar({ titulo: "¿Cerrar esta sesión?", detalle: "El dispositivo quedará desconectado y tendrá que volver a entrar.", accion: "Cerrar sesión", peligro: true }))) return;
        try {
            const res = await fetch("/api/admin/sessions", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sessionId }),
            });
            if (!res.ok) throw new Error("Error");
            toast.success("Sesión cerrada");
            router.refresh();
        } catch {
            toast.error("No se pudo cerrar la sesión");
        }
    }, [router]);

    const cerrarLasDemas = useCallback(async () => {
        if (!(await confirmar({ titulo: "¿Cerrar todas las demás sesiones?", detalle: "Queda abierta solo esta. Los otros equipos tendrán que volver a entrar.", accion: "Cerrar las demás", peligro: true }))) return;
        try {
            const res = await fetch("/api/admin/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revokeAll: true }) });
            const r = await res.json().catch(() => ({})) as { message?: string };
            if (!res.ok) throw new Error("Error");
            toast.success(r.message ?? "Sesiones cerradas");
            router.refresh();
        } catch {
            toast.error("No se pudieron cerrar las demás sesiones");
        }
    }, [router]);

    const secciones = [
        { id: "seguridad", label: "Seguridad" },
        { id: "sesiones", label: "Sesiones" },
        { id: "actividad", label: "Actividad" },
        ...(user.role !== "SUPERADMIN" ? [{ id: "permisos", label: "Permisos" }] : []),
        { id: "datos", label: "Tus datos" },
    ];

    return (
        <div className="max-w-4xl mx-auto space-y-10">
            {/* Cabecera */}
            <header className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                    <div className="size-16 shrink-0 rounded-full grid place-items-center overflow-hidden bg-[color-mix(in_srgb,var(--acento)_15%,transparent)] text-[var(--acento)] text-2xl font-semibold font-mono">
                        {user.avatar ? (
                            <img src={user.avatar} alt="Foto de perfil" className="size-full object-cover" />
                        ) : (
                            <span aria-hidden="true">{(user.name || user.email).charAt(0).toUpperCase()}</span>
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        {isEditing ? (
                            <div className="flex items-center gap-2">
                                <label htmlFor={idNombre} className="sr-only">Nombre</label>
                                <input
                                    id={idNombre}
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className={`${CAMPO} max-w-md text-lg font-semibold`}
                                    autoFocus
                                    onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                                    maxLength={100}
                                    autoComplete="name"
                                />
                                <button
                                    type="button"
                                    onClick={handleSaveName}
                                    disabled={saving}
                                    className={BTN_ICONO}
                                    aria-label="Guardar nombre"
                                >
                                    {saving ? <RefreshCw size={18} className={GIRO} aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setIsEditing(false); setName(user.name || ""); }}
                                    className={BTN_ICONO}
                                    aria-label="Cancelar edición del nombre"
                                >
                                    <X size={18} aria-hidden="true" />
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 min-w-0">
                                <h1 className="ad-titulo truncate">
                                    {user.name || "Sin nombre"}
                                </h1>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(true)}
                                    className={BTN_ICONO}
                                    aria-label="Editar nombre"
                                    title="Editar nombre"
                                >
                                    <Edit3 size={16} aria-hidden="true" />
                                </button>
                            </div>
                        )}
                        <p className="mt-1 text-[15px] text-[var(--mut)] break-all">{user.email}</p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--mut)]">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--acento)_13%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--acento)]">
                                <Shield size={12} aria-hidden="true" />
                                {nombreRol(user.role)}
                            </span>
                            {user.role === "SUPERADMIN" && <span>Acceso a todo el panel</span>}
                            <span>Miembro desde {formatDate(user.createdAt)}</span>
                            {user.lastLoginAt && (
                                <span>Último acceso <Hace fecha={user.lastLoginAt} /></span>
                            )}
                        </p>
                    </div>
                </div>

            </header>

            {/* Índice de la página (enlaces a cada sección, sin JavaScript). */}
            <nav aria-label="Secciones del perfil" className="-mt-4 flex gap-1 max-sm:gap-0 overflow-x-auto border-b border-[var(--linea)] [scrollbar-width:none]">
                {secciones.map((sec) => (
                    <a key={sec.id} href={`#${sec.id}`} className={`-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 border-transparent px-3 max-sm:px-2 text-sm font-medium text-[var(--mut)] transition-colors duration-150 hover:border-[var(--linea-2)] hover:text-[var(--txt)] motion-reduce:transition-none ${FOCO}`}>
                        {sec.label}
                    </a>
                ))}
            </nav>

            <div id="seguridad" className="scroll-mt-24"><Seguridad dosPasos={user.mfaEnabled} exigidos={exigidos} passwordChangedAt={user.passwordChangedAt} llaves={llaves} /></div>
            <div id="sesiones" className="scroll-mt-24"><SessionsTab sessions={sessions} onRevoke={handleRevokeSession} alCerrarLasDemas={cerrarLasDemas} /></div>
            <div id="actividad" className="scroll-mt-24"><ActivityTab initialActivities={recentActivity} totalCount={totalActivityCount} /></div>
            {user.role !== "SUPERADMIN" && <div id="permisos" className="scroll-mt-24"><PermissionsTab permissions={permissions} role={user.role} /></div>}
            <div id="datos" className="scroll-mt-24"><TusDatos user={user} /></div>
        </div>
    );
}

// ─── Tus datos ─────────────────────────────────────────────────────
function TusDatos({ user }: { user: ProfileUser }) {
    const [exporting, setExporting] = useState(false);
    const [copia, setCopia] = useState<"ok" | "fallo" | null>(null);

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await fetchConIdentidad("bajar tus datos", "/api/profile?action=export");
            if (!res.ok) throw new Error("Error al exportar");
            const data = await res.json();

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `datos-perfil-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("Datos exportados");
        } catch {
            toast.error("No se pudieron exportar los datos");
        } finally {
            setExporting(false);
        }
    };

    const handleCopyCode = async () => {
        if (!user.sharingCode) return;
        const ok = await copiarTexto(user.sharingCode);
        setCopia(ok ? "ok" : "fallo");
        if (ok) toast.success("Código copiado");
        setTimeout(() => setCopia(null), 2000);
    };

    return (
        <section aria-labelledby="perfil-datos" className="space-y-3">
            <h2 id="perfil-datos" className={SECCION}>
                <Download size={16} aria-hidden="true" />
                Tus datos
            </h2>
            <p className="text-sm leading-relaxed text-[var(--mut)]">
                Descarga en un archivo JSON todo lo que el panel guarda de tu cuenta.
                {user.dataExportedAt ? ` Última descarga: ${formatDateTime(user.dataExportedAt)}.` : ""}
            </p>
            <button type="button" onClick={handleExport} disabled={exporting} className={BTN_SEC}>
                {exporting ? <RefreshCw size={16} className={GIRO} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                {exporting ? "Descargando…" : "Descargar mis datos"}
            </button>
            {user.sharingCode && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--linea)] pt-4 text-sm">
                    <span className="text-[var(--mut)]">Código para conectar cuentas:</span>
                    <span className="font-mono text-[var(--txt)]">{user.sharingCode}</span>
                    <button
                        type="button"
                        onClick={handleCopyCode}
                        className={BTN_ICONO}
                        aria-label={copia === "ok" ? "Código copiado" : copia === "fallo" ? "No se pudo copiar" : "Copiar código para conectar cuentas"}
                    >
                        {copia === "ok" ? <Check size={16} aria-hidden="true" /> : copia === "fallo" ? <AlertTriangle size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    </button>
                </div>
            )}
        </section>
    );
}

// ─── Seguridad ─────────────────────────────────────────────────────
function Seguridad({ dosPasos, exigidos, passwordChangedAt, llaves }: { dosPasos: boolean; exigidos: boolean; passwordChangedAt: string | null; llaves: Llaves }) {
    return (
        <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2 items-start">
                <Clave dosPasos={dosPasos} ultimo={passwordChangedAt ? <>Último cambio <Hace fecha={passwordChangedAt} />.</> : "Es la misma desde que se creó la cuenta."} />
                <DosPasos activos={dosPasos} exigidos={exigidos} />
            </div>
            <LlavesDeAcceso {...llaves} dosPasos={dosPasos} puedeAgregar={dosPasos || !exigidos} />

            {/* Hechos del código (auth.ts, session-manager.ts y nivel.ts), sin insignias ni normas. */}
            <ul className="space-y-1.5 text-sm text-[var(--mut)]">
                <li>Si entran a tu cuenta desde un lugar nuevo, te avisamos en Notificaciones.</li>
                <li>Tras 5 intentos fallidos, el ingreso con tu correo se pausa 15 minutos.</li>
                <li>{dosPasos ? "Tu sesión dura hasta 7 días." : "Con solo la contraseña, tu sesión dura un día. Con llave de acceso o dos pasos, hasta 7."}</li>
            </ul>
        </div>
    );
}

// ─── Sessions Tab ──────────────────────────────────────────────────
const EQUIPOS: Record<string, string> = { desktop: "Computador", mobile: "Teléfono", tablet: "Tablet", Unknown: "Equipo desconocido" };

function SessionsTab({ sessions, onRevoke, alCerrarLasDemas }: { sessions: SessionInfo[]; onRevoke: (id: string) => void; alCerrarLasDemas: () => void }) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    return (
        <section aria-labelledby="perfil-sesiones" className="space-y-3">
            <h2 id="perfil-sesiones" className={SECCION}>
                <Monitor size={16} aria-hidden="true" />
                Sesiones activas
                <span className={CUENTA}>{sessions.length}</span>
            </h2>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[var(--mut)]">Cada una se cierra sola tras {HORAS_SIN_USO} horas sin uso, y como mucho a los 7 días.</p>
                {sessions.length > 1 ? <button type="button" onClick={alCerrarLasDemas} className={BTN_SEC}><LogOut size={16} aria-hidden="true" />Cerrar las demás</button> : null}
            </div>

            {sessions.length === 0 ? (
                <div className="border-t border-[var(--linea)] py-12 text-center">
                    <Monitor size={32} className="mx-auto mb-3 text-[var(--mut)]" aria-hidden="true" />
                    <p className="text-[var(--mut)]">No hay sesiones activas registradas</p>
                </div>
            ) : (
                <ul className="border-t border-[var(--linea)]">
                    {sessions.map((session) => {
                        const abierta = expandedId === session.id;
                        const detalleId = `perfil-sesion-${session.id}`;
                        return (
                            <li key={session.id} className="border-b border-[var(--linea)]">
                                <div className="flex items-center justify-between gap-3 px-1 py-3">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <DeviceIcon device={session.device} os={session.os} />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-medium text-[var(--txt)]">
                                                {session.browser || "Navegador desconocido"}
                                                {session.os && <span className="font-normal text-[var(--mut)]"> en {session.os}</span>}
                                                {session.actual && <span className="ml-2 inline-block font-medium text-[var(--sube)]">Esta sesión</span>}
                                            </p>
                                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--mut)]">
                                                {session.device && (
                                                    <span className="flex items-center gap-1">
                                                        <Monitor size={12} aria-hidden="true" />
                                                        {EQUIPOS[session.device] ?? session.device}
                                                    </span>
                                                )}
                                                {(session.country || session.countryCode) && (
                                                    <span className="flex items-center gap-1">
                                                        <MapPin size={12} aria-hidden="true" />
                                                        {[session.city, session.country].filter(Boolean).join(", ") || session.countryCode}
                                                    </span>
                                                )}
                                                {session.ipAddress && (
                                                    <span className="flex items-center gap-1 font-mono">
                                                        <Globe size={12} aria-hidden="true" />
                                                        {session.ipAddress}
                                                    </span>
                                                )}
                                                <span className="flex items-center gap-1">
                                                    <Clock size={12} aria-hidden="true" />
                                                    <Hace fecha={session.lastActivity} />
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setExpandedId(abierta ? null : session.id)}
                                            className={BTN_ICONO}
                                            aria-expanded={abierta}
                                            aria-controls={detalleId}
                                            aria-label="Ver detalles de la sesión"
                                            title="Ver detalles"
                                        >
                                            <ChevronDown size={16} className={abierta ? "rotate-180" : ""} aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onRevoke(session.id)}
                                            className={`${BTN_ICONO} hover:text-red-400 hover:bg-red-500/10`}
                                            aria-label="Cerrar esta sesión"
                                            title="Cerrar esta sesión"
                                        >
                                            <LogOut size={16} aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>

                                {/* Detalle */}
                                {abierta && (
                                    <div id={detalleId} className="px-1 pb-4 pt-1 space-y-3">
                                        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                                            <div className="sm:col-span-2">
                                                <dt className="text-[var(--mut)]">IP completa</dt>
                                                <dd className="font-mono break-all text-[var(--txt)]">{session.ipAddress || "—"}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[var(--mut)]">País</dt>
                                                <dd className="text-[var(--txt)]">
                                                    {session.country || "—"}
                                                    {session.countryCode && <span className="ml-1 text-[var(--mut)]">({session.countryCode})</span>}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[var(--mut)]">Navegador</dt>
                                                <dd className="text-[var(--txt)]">{session.browser || "—"}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[var(--mut)]">Dispositivo</dt>
                                                <dd className="text-[var(--txt)]">{session.device ? EQUIPOS[session.device] ?? session.device : "—"}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[var(--mut)]">Sistema operativo</dt>
                                                <dd className="text-[var(--txt)]">{session.os || "—"}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[var(--mut)]">Ciudad</dt>
                                                <dd className="text-[var(--txt)]">{session.city || "—"}</dd>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <dt className="text-[var(--mut)]">Iniciada</dt>
                                                <dd className="text-[var(--txt)]">{formatDateTime(session.createdAt)}</dd>
                                            </div>
                                            {session.userAgent && (
                                                <div className="sm:col-span-2">
                                                    <dt className="text-[var(--mut)]">Navegador (cadena completa)</dt>
                                                    <dd className="mt-0.5 font-mono text-xs break-all text-[var(--mut)]">{session.userAgent}</dd>
                                                </div>
                                            )}
                                        </dl>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            <p className="flex items-start gap-2 pt-2 text-sm text-[var(--mut)]">
                <Shield size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                Abre cada sesión para ver su IP, navegador, dispositivo y país. Si no reconoces una, ciérrala y cambia tu contraseña.
            </p>
        </section>
    );
}

// ─── Permissions Tab ───────────────────────────────────────────────
function PermissionsTab({ permissions, role }: { permissions: PermissionInfo[]; role: string }) {
    const grouped = permissions.reduce<Record<string, PermissionInfo[]>>((acc, p) => {
        const name = p.name.toLowerCase();
        let module = "general";
        if (name.includes("finanz") || name.includes("transac") || name.includes("presupuest") || name.includes("meta") || name.includes("ocr") || name.includes("import") || name.includes("cuenta")) module = "finance";
        else if (name.includes("cotiz") || name.includes("propuesta")) module = "quotations";
        else if (name.includes("cv") || name.includes("currículum")) module = "cv";
        else if (name.includes("herramienta") || name.includes("tool")) module = "tools";
        else if (name.includes("usuario") || name.includes("user")) module = "users";
        else if (name.includes("auditoría") || name.includes("audit")) module = "audit";
        else if (name.includes("seguridad") || name.includes("security") || name.includes("sesión") || name.includes("permiso")) module = "security";
        else if (name.includes("contacto") || name.includes("mensaje")) module = "contact";
        else if (name.includes("notificación") || name.includes("notification")) module = "notifications";
        else if (name.includes("dashboard") || name.includes("panel")) module = "dashboard";
        else if (name.includes("analytic") || name.includes("analít")) module = "analytics";
        else if (name.includes("comercial") || name.includes("contrato") || name.includes("pipeline") || name.includes("client") || name.includes("gasto") || name.includes("pago")) module = "crm";

        if (!acc[module]) acc[module] = [];
        acc[module].push(p);
        return acc;
    }, {});

    const moduleLabels: Record<string, string> = {
        dashboard: "Hoy",
        analytics: "Visitas",
        quotations: "Propuestas",
        cv: "Editor de CV",
        tools: "Herramientas",
        users: "Usuarios",
        audit: "Auditoría",
        security: "Seguridad",
        contact: "Contacto",
        notifications: "Notificaciones",
        finance: "Finanzas",
        crm: "Gestión comercial",
        general: "General",
    };

    return (
        <section aria-labelledby="perfil-permisos" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="perfil-permisos" className={SECCION}>
                    <Key size={16} aria-hidden="true" />
                    Permisos efectivos
                    <span className={CUENTA}>{permissions.length}</span>
                </h2>
                <span className="text-sm text-[var(--mut)]">
                    Rol base: <span className="font-semibold text-[var(--acento)]">{nombreRol(role)}</span>
                </span>
            </div>

            {role === "SUPERADMIN" && (
                <p className="flex items-start gap-2 text-sm text-[var(--mut)]">
                    <Shield size={14} className="mt-0.5 shrink-0 text-[var(--acento)]" aria-hidden="true" />
                    Como superadministrador tienes acceso completo a todos los módulos. Los permisos finos se aplican a los roles inferiores.
                </p>
            )}

            <div className="grid gap-x-10 md:grid-cols-2">
                {Object.entries(grouped)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([module, perms]) => (
                        <section key={module} aria-labelledby={`perfil-mod-${module}`} className="border-t border-[var(--linea)] py-4">
                            <h3 id={`perfil-mod-${module}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--txt)]">
                                {moduleLabels[module] || module}
                                <span className="ml-auto text-xs font-normal tabular-nums text-[var(--mut)]">{perms.length}</span>
                            </h3>
                            <ul className="space-y-2">
                                {perms.map((p) => (
                                    <li key={p.name} className="flex items-start gap-2 text-sm">
                                        <CheckCircle size={14} className="mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
                                        <div className="min-w-0">
                                            <span className="text-[var(--txt)] break-words">{p.name}</span>
                                            {p.description && (
                                                <p className="mt-0.5 text-xs text-[var(--mut)]">
                                                    {p.description}
                                                </p>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
            </div>
        </section>
    );
}

// ─── Activity Tab ──────────────────────────────────────────────────
function ActivityTab({ initialActivities, totalCount }: { initialActivities: ActivityInfo[]; totalCount: number }) {
    const [activities, setActivities] = useState<ActivityInfo[]>(initialActivities);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const LIMIT = 15;
    const totalPages = Math.max(1, Math.ceil(totalCount / LIMIT));
    const paginationItems = buildPaginationItems(page, totalPages);
    const rangeStart = totalCount === 0 ? 0 : ((page - 1) * LIMIT) + 1;
    const rangeEnd = totalCount === 0 ? 0 : rangeStart + activities.length - 1;

    const handlePageChange = async (nextPage: number) => {
        if (loading || nextPage < 1 || nextPage > totalPages || nextPage === page) {
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`/api/user/activity?page=${nextPage}&limit=${LIMIT}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Error");
            setActivities(data.data);
            setPage(data.pagination.page);
        } catch {
            toast.error("Error al cambiar de página");
        } finally {
            setLoading(false);
        }
    };

    return (
        <section aria-labelledby="perfil-actividad" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="perfil-actividad" className={SECCION}>
                    <Activity size={16} aria-hidden="true" />
                    Actividad reciente
                    <span className={CUENTA}>{totalCount}</span>
                </h2>
                <span className="text-sm tabular-nums text-[var(--mut)]" aria-live="polite">
                    Mostrando {rangeStart}-{rangeEnd} de {totalCount}
                </span>
            </div>

            {activities.length === 0 ? (
                <div className="border-t border-[var(--linea)] py-12 text-center">
                    <Activity size={32} className="mx-auto mb-3 text-[var(--mut)]" aria-hidden="true" />
                    <p className="text-[var(--mut)]">Sin actividad registrada</p>
                </div>
            ) : (
                <ol className="border-t border-[var(--linea)]">
                    {activities.map((activity) => {
                        const isSecurityEvent = activity.action.includes("password") ||
                            activity.action.includes("session") ||
                            activity.action.includes("login") ||
                            activity.action.includes("logout") ||
                            activity.action === "PASSWORD_CHANGE_FAILED";

                        return (
                            <li key={activity.id} className="flex items-start gap-3 border-b border-[var(--linea)] px-1 py-3">
                                <span
                                    className={`mt-1.5 size-2 shrink-0 rounded-full ${isSecurityEvent ? "bg-amber-400" : "bg-[var(--acento)]"}`}
                                    aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="flex items-center gap-2 text-sm font-medium text-[var(--txt)]">
                                        {nombreAccion(CODIGOS_VIEJOS[activity.action] ?? activity.action)}
                                        {isSecurityEvent && (
                                            <>
                                                <Shield size={14} className="text-amber-400" aria-hidden="true" />
                                                <span className="sr-only">(seguridad)</span>
                                            </>
                                        )}
                                    </p>
                                    {resumenDetalle(activity.details) && (
                                        <p className="mt-0.5 truncate text-sm text-[var(--mut)] max-w-md">
                                            {resumenDetalle(activity.details)}
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-[var(--mut)]">
                                        <Hace fecha={activity.createdAt} conFecha />
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            )}

            {totalPages > 1 && (
                <nav aria-label="Páginas de actividad" className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <button
                        type="button"
                        onClick={() => handlePageChange(page - 1)}
                        disabled={loading || page === 1}
                        className={BTN_SEC}
                    >
                        Anterior
                    </button>

                    <div className="flex flex-wrap items-center justify-center gap-1">
                        {paginationItems.map((item, index) => (
                            typeof item === "number" ? (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => handlePageChange(item)}
                                    disabled={loading}
                                    aria-current={page === item ? "page" : undefined}
                                    aria-label={`Página ${item}`}
                                    className={`min-h-10 min-w-10 max-sm:min-h-11 max-sm:min-w-11 rounded-lg px-3 text-sm font-medium tabular-nums transition-colors duration-150 motion-reduce:transition-none disabled:opacity-50 ${FOCO} ${page === item
                                        ? "bg-[var(--acento)] text-[var(--acento-tinta)]"
                                        : "text-[var(--mut)] hover:text-[var(--txt)] hover:bg-[color-mix(in_srgb,var(--txt)_4%,transparent)]"
                                        }`}
                                >
                                    {item}
                                </button>
                            ) : (
                                <span key={`${item}-${index}`} className="px-1 text-sm text-[var(--mut)]" aria-hidden="true">
                                    …
                                </span>
                            )
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => handlePageChange(page + 1)}
                        disabled={loading || page === totalPages}
                        className={BTN_SEC}
                    >
                        {loading ? <Loader2 size={16} className={GIRO} aria-hidden="true" /> : null}
                        Siguiente
                    </button>
                </nav>
            )}
        </section>
    );
}

// ─── Shared Components ─────────────────────────────────────────────
