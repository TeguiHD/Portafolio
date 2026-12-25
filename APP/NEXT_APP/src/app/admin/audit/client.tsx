"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Shield, ShieldCheck, Search, ChevronLeft, ChevronRight,
    User, LogIn, LogOut, UserPlus, UserMinus, Key, Lock, Unlock,
    Settings, AlertTriangle, RefreshCw, Wallet, Target,
    Receipt, Plus, Edit, Trash2, X
} from "lucide-react";
import { EsqueletoSeccion } from "@/modules/admin/armazon/EsqueletoSeccion";
import { ACCIONES, deIp, nombreAccion, nombreObjeto } from "@/modules/admin/auditoria/nombres";

interface AuditLog {
    id: string;
    action: string;
    category: string;
    userId: string | null;
    user: { id: string; name: string | null; email: string } | null;
    targetId: string | null;
    targetType: string | null;
    metadata: Record<string, unknown> | null;
    ipAddress: string | null;
    createdAt: string;
}

// Estilos comunes (tokens del tema: valen en claro y oscuro).
const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acento)]";
const HOVER = "hover:bg-[color-mix(in_srgb,var(--txt)_4%,transparent)]";
const BTN_ICONO = `grid place-items-center size-10 max-sm:size-11 shrink-0 rounded-lg text-[var(--mut)] transition-colors hover:text-[var(--txt)] hover:bg-[color-mix(in_srgb,var(--txt)_6%,transparent)] disabled:opacity-40 disabled:cursor-not-allowed motion-reduce:transition-none ${FOCO}`;
// Los selectores de fecha siguen el tema (sin esto, en oscuro el calendario sale claro).
const ESQUEMA = "[color-scheme:dark] [:root[data-tema=claro]_&]:[color-scheme:light]";
const CAMPO = `min-h-10 max-sm:min-h-11 px-3 rounded-lg bg-[var(--fondo-2)] border border-[var(--linea-2)] text-sm text-[var(--txt)] placeholder:text-[var(--mut)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--acento)] ${ESQUEMA}`;
const PILDORA = `shrink-0 inline-flex items-center gap-1.5 min-h-10 max-sm:min-h-11 px-3 rounded-full border text-sm font-medium transition-colors motion-reduce:transition-none ${FOCO}`;
const PILDORA_INACTIVA = `border-[var(--linea-2)] text-[var(--mut)] hover:text-[var(--txt)] ${HOVER}`;

const actionIcons: Record<string, React.ReactNode> = {
    "login.success": <LogIn size={16} className="text-green-400" />,
    "login.failed": <AlertTriangle size={16} className="text-red-400" />,
    "logout": <LogOut size={16} className="text-[var(--mut)]" />,
    "account.locked": <Lock size={16} className="text-red-400" />,
    "account.unlocked": <Unlock size={16} className="text-green-400" />,
    "user.created": <UserPlus size={16} className="text-blue-400" />,
    "user.deleted": <UserMinus size={16} className="text-red-400" />,
    "user.role.changed": <Settings size={16} className="text-yellow-400" />,
    "password.changed": <Key size={16} className="text-purple-400" />,
    "permission.granted": <Shield size={16} className="text-green-400" />,
    "permission.revoked": <Shield size={16} className="text-red-400" />,
    // Finance actions
    "transaction.created": <Plus size={16} className="text-green-400" />,
    "transaction.updated": <Edit size={16} className="text-yellow-400" />,
    "transaction.deleted": <Trash2 size={16} className="text-red-400" />,
    "finance.account.created": <Wallet size={16} className="text-blue-400" />,
    "finance.account.updated": <Wallet size={16} className="text-yellow-400" />,
    "finance.account.deleted": <Wallet size={16} className="text-red-400" />,
    "budget.created": <Target size={16} className="text-blue-400" />,
    "budget.exceeded": <AlertTriangle size={16} className="text-amber-400" />,
    "goal.completed": <Target size={16} className="text-green-400" />,
    "ocr.processed": <Receipt size={16} className="text-purple-400" />,
    "ocr.failed": <Receipt size={16} className="text-red-400" />,
    // Security actions
    "session.concurrent": <AlertTriangle size={16} className="text-amber-400" />,
    "session.revoked": <Lock size={16} className="text-red-400" />,
    "autonomous_defense.decision": <Shield size={16} className="text-cyan-400" />,
    "autonomous_defense.approval_required": <AlertTriangle size={16} className="text-amber-400" />,
};

/** Insignia de cada categoría (fondo suave y texto del mismo tono; siempre con el nombre). */
const categoryColors: Record<string, string> = {
    auth: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    users: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    security: "bg-red-500/10 text-red-400 border-red-500/30",
    tools: "bg-green-500/10 text-green-400 border-green-500/30",
    quotations: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    finance: "bg-pink-500/10 text-pink-400 border-pink-500/30",
    notes: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    system: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
};

const diaChile = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(d);

/** La lista muestra las acciones en castellano, pero se guardan con su código: van los códigos cuyo nombre calza con lo escrito. */
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const codigosDe = (texto: string) => Object.entries(ACCIONES).filter(([, nombre]) => plano(nombre).includes(plano(texto))).map(([c]) => c);

const categoryLabels: Record<string, string> = {
    auth: "Autenticación",
    users: "Usuarios",
    security: "Seguridad",
    tools: "Herramientas",
    quotations: "Propuestas",
    finance: "Finanzas",
    notes: "Apuntes",
    system: "Sistema",
};

interface Comprobacion { total: number; ultimo: number; conPunta: boolean; milisegundos: number; fallas: { que: "cambiado" | "faltan"; orden: number; cuantos?: number; action?: string; createdAt?: string }[] }
const fechaHora = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" });

/** Cada registro lleva un sello que depende del anterior: comprobarlos dice si alguien cambió o borró alguno en la base. */
function Sellos() {
    const [r, setR] = useState<Comprobacion | null>(null), [estado, setEstado] = useState<"" | "va" | "fallo">("");
    const comprobar = async () => {
        setEstado("va");
        try { const x = await fetch("/api/admin/audit/comprobar", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); const d = await x.json(); if (!x.ok) throw new Error(); setR(d); setEstado(""); } catch { setEstado("fallo"); }
    };
    return (
        <section aria-label="Sellos" className="border-y border-[var(--linea)] py-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <p role="status" className="min-w-0 flex-1 basis-72 text-[15px] text-[var(--mut)]">
                    {estado === "fallo" ? "No se pudo comprobar. Prueba de nuevo." : !r ? "Cada registro va sellado con el anterior: si alguien cambia o borra uno en la base, se nota aquí."
                        : r.fallas.length ? <strong className="font-semibold text-[var(--peligro)]">{r.fallas.length === 1 ? "Hay un registro alterado o borrado" : `Hay ${r.fallas.length} registros alterados o tramos borrados`}, de {r.total}.</strong>
                            : <><strong className="font-semibold text-[var(--txt)]">{r.total === 1 ? "El único registro sellado está intacto" : `Los ${r.total} registros sellados están intactos`}.</strong>{r.conPunta ? "" : " No se pudo saber si faltan los últimos: el contador guardado aparte no está."}</>}
                </p>
                <button type="button" onClick={() => void comprobar()} disabled={estado === "va"} className={`inline-flex items-center gap-2 min-h-10 max-sm:min-h-11 px-4 rounded-lg border border-[var(--linea-2)] text-sm font-medium text-[var(--txt)] disabled:opacity-60 ${HOVER} ${FOCO}`}>
                    <ShieldCheck size={16} aria-hidden="true" />{estado === "va" ? "Comprobando…" : r ? "Comprobar de nuevo" : "Comprobar"}
                </button>
            </div>
            {r?.fallas.length ? <ul className="mt-3 space-y-1 text-sm text-[var(--txt)]">{r.fallas.map((f) => <li key={`${f.que}-${f.orden}`}>{f.que === "faltan" ? `Faltan ${f.cuantos} desde el n.º ${f.orden}.` : `El n.º ${f.orden} cambió después de sellarse: ${ACCIONES[f.action ?? ""] ?? f.action}, ${f.createdAt ? fechaHora.format(new Date(f.createdAt)) : ""}.`}</li>)}</ul> : null}
        </section>
    );
}

export default function AuditPageClient() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [initialLoading, setInitialLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    // Filters
    const [categoryFilter, setCategoryFilter] = useState<string>("");
    const [searchQuery, setSearchQuery] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const hasActiveFilters = Boolean(categoryFilter || searchQuery || startDate || endDate);
    // Lo que se consulta: 300 ms después de dejar de escribir (antes, una consulta por tecla).
    const [busqueda, setBusqueda] = useState("");
    useEffect(() => {
        const t = setTimeout(() => setBusqueda(searchQuery.trim()), 300);
        return () => clearTimeout(t);
    }, [searchQuery]);
    // Un filtro nuevo vuelve a la página 1 (antes, en la página 5 de un filtro de una página, la lista salía vacía).
    useEffect(() => {
        setPage(1);
    }, [categoryFilter, busqueda, startDate, endDate]);

    const fetchLogs = useCallback(async () => {
        setLoading(true);
        setError(null);

        try {
            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", "30");
            if (categoryFilter) params.set("category", categoryFilter);
            if (busqueda) { params.set("q", busqueda); const c = codigosDe(busqueda); if (c.length) params.set("acciones", c.join(",")); }
            if (startDate) params.set("startDate", startDate);
            if (endDate) params.set("endDate", endDate);

            const res = await fetch(`/api/admin/audit?${params}`);
            if (!res.ok) throw new Error(res.status === 429 ? "Hiciste muchas consultas seguidas. Espera un minuto." : "No se pudo cargar la auditoría.");

            const data = await res.json();
            setLogs(data.logs || []);
            setTotalPages(data.totalPages || 1);
            setTotal(data.total || 0);
        } catch (e) {
            setLogs([]); setTotal(0); setTotalPages(1);
            setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "No hubo respuesta. Revisa tu conexión.");
        } finally {
            setLoading(false);
            setInitialLoading(false);
        }
    }, [page, categoryFilter, busqueda, startDate, endDate]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleString("es-CL", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Santiago",
        });
    };

    // El esqueleto completo, solo en la primera carga
    if (initialLoading) {
        return <EsqueletoSeccion nombre="auditoría" barra filas={8} />;
    }

    return (
        <div className="max-w-[1180px] space-y-6">
            {/* Encabezado */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="ad-titulo">
                        Auditoría
                    </h1>
                    <p className="mt-1 text-[15px] text-[var(--mut)]">Quién hizo qué, cuándo y desde dónde.</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="font-mono text-sm tabular-nums text-[var(--mut)]">{total} {total === 1 ? "registro" : "registros"}</span>
                    <button
                        type="button"
                        aria-label="Actualizar"
                        onClick={fetchLogs}
                        className={`${BTN_ICONO} border border-[var(--linea-2)]`}
                    >
                        <RefreshCw size={16} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <Sellos />

            {/* Filtros */}
            <div className="space-y-3">
                <div className="flex flex-col gap-3">
                    {/* Búsqueda */}
                    <div className="relative min-w-0 sm:max-w-md">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mut)] pointer-events-none" aria-hidden="true" />
                        <input
                            type="search"
                            aria-label="Buscar en la auditoría"
                            placeholder="Una acción, una persona o una IP"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className={`${CAMPO} w-full pl-9 pr-11`}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                aria-label="Borrar búsqueda"
                                onClick={() => setSearchQuery("")}
                                className="absolute right-0.5 top-1/2 -translate-y-1/2 grid place-items-center size-9 rounded-md text-[var(--mut)] hover:text-[var(--txt)] focus-visible:outline-2 focus-visible:outline-[var(--acento)]"
                            >
                                <X size={16} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {/* Categorías */}
                    <div role="group" aria-label="Categoría" className="flex items-center gap-1.5 max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap scrollbar-hide">
                        <button
                            type="button"
                            aria-pressed={!categoryFilter}
                            onClick={() => setCategoryFilter("")}
                            className={`${PILDORA} ${!categoryFilter
                                ? "border-transparent bg-[var(--acento)] text-[var(--acento-tinta)]"
                                : PILDORA_INACTIVA
                                }`}
                        >
                            Todas
                        </button>
                        {Object.entries(categoryLabels).map(([key, label]) => (
                            <button
                                type="button"
                                key={key}
                                aria-pressed={categoryFilter === key}
                                onClick={() => setCategoryFilter(categoryFilter === key ? "" : key)}
                                className={`${PILDORA} ${categoryFilter === key
                                    ? `${categoryColors[key]}`
                                    : PILDORA_INACTIVA
                                    }`}
                            >
                                <span aria-hidden="true" className={`size-1.5 rounded-full ${categoryFilter === key ? "bg-current" : "bg-[var(--linea-2)]"}`} />
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Fechas */}
                <div className="flex flex-wrap items-center gap-2">
                    <div role="group" aria-label="Periodo" className="flex items-center gap-1">
                        {[
                            { label: "Hoy", days: 0 },
                            { label: "7 días", days: 7 },
                            { label: "30 días", days: 30 },
                        ].map((preset) => {
                            // Días de Chile (con toISOString, desde las 21:00 «hoy» ya era mañana).
                            const todayStr = diaChile(new Date());
                            const presetStartStr = diaChile(new Date(Date.parse(`${todayStr}T12:00:00Z`) - preset.days * 86_400_000));
                            const isActive = startDate === presetStartStr && endDate === todayStr;
                            return (
                                <button
                                    type="button"
                                    key={preset.label}
                                    aria-pressed={isActive}
                                    onClick={() => {
                                        setStartDate(presetStartStr);
                                        setEndDate(todayStr);
                                    }}
                                    className={`min-h-10 max-sm:min-h-11 px-3 rounded-lg text-sm transition-colors motion-reduce:transition-none ${FOCO} ${isActive
                                        ? "bg-[color-mix(in_srgb,var(--acento)_15%,transparent)] text-[var(--txt)] font-semibold"
                                        : `text-[var(--mut)] font-medium hover:text-[var(--txt)] ${HOVER}`
                                        }`}
                                >
                                    {preset.label}
                                </button>
                            );
                        })}
                    </div>

                    <span aria-hidden="true" className="hidden sm:block w-px h-5 bg-[var(--linea-2)]" />

                    <div className="flex items-center gap-2 max-sm:w-full">
                        <label htmlFor="audit-desde" className="text-sm text-[var(--mut)]">Desde</label>
                        <input
                            id="audit-desde"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className={`${CAMPO} min-w-0 max-sm:flex-1`}
                        />
                        <label htmlFor="audit-hasta" className="text-sm text-[var(--mut)]">hasta</label>
                        <input
                            id="audit-hasta"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className={`${CAMPO} min-w-0 max-sm:flex-1`}
                        />
                    </div>

                    {loading && (
                        <div role="status" className="ml-auto">
                            <RefreshCw size={16} className="text-[var(--acento)] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            <span className="sr-only">Cargando registros…</span>
                        </div>
                    )}

                    {hasActiveFilters && !loading && (
                        <button
                            type="button"
                            onClick={() => {
                                setStartDate("");
                                setEndDate("");
                                setCategoryFilter("");
                                setSearchQuery("");
                            }}
                            className={`ml-auto inline-flex items-center gap-1.5 min-h-10 max-sm:min-h-11 px-3 rounded-lg text-sm text-[var(--mut)] transition-colors hover:text-red-400 hover:bg-red-500/10 motion-reduce:transition-none ${FOCO}`}
                        >
                            <X size={16} aria-hidden="true" />
                            Limpiar
                        </button>
                    )}
                </div>
            </div>

            {/* Error */}
            {error && (
                <p role="alert" className="flex items-center gap-2 text-sm text-[var(--error)]">
                    <AlertTriangle size={16} aria-hidden="true" />
                    {error}
                    <button type="button" onClick={() => void fetchLogs()} className={`min-h-10 rounded px-2 font-semibold text-[var(--txt)] underline underline-offset-4 ${FOCO}`}>Reintentar</button>
                </p>
            )}

            {/* Registros */}
            <div tabIndex={0} role="region" aria-label="Registros de auditoría" className={`overflow-x-auto border-t border-[var(--linea)] ${FOCO} focus-visible:outline-offset-0`}>
                {/* En el teléfono quedan la acción y su categoría; la fecha, la persona y el detalle van bajo la acción. */}
                <table className="w-full text-sm sm:min-w-[720px]">
                    <thead>
                        <tr className="border-b border-[var(--linea)]">
                            <th scope="col" className="max-sm:hidden px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Fecha</th>
                            <th scope="col" className="px-3 py-2 text-left text-sm font-medium text-[var(--mut)] max-sm:pl-1">Acción</th>
                            <th scope="col" className="px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Categoría</th>
                            <th scope="col" className="max-sm:hidden px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Usuario</th>
                            <th scope="col" className="max-sm:hidden px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Detalles</th>
                        </tr>
                    </thead>
                    <tbody>
                        {logs.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-12 text-center text-[var(--mut)]">
                                    {/* Si la carga falló, «no hay registros» sería falso. */}
                                    {error ? "No se pudo leer el registro." : loading ? "Cargando…" : "No se encontraron registros"}
                                </td>
                            </tr>
                        ) : (
                            logs.map((log) => (
                                <tr
                                    key={log.id}
                                    className={`border-b border-[var(--linea)] transition-colors motion-reduce:transition-none ${HOVER}`}
                                >
                                    <td className="max-sm:hidden px-3 py-3 text-[var(--mut)] whitespace-nowrap tabular-nums">
                                        {formatDate(log.createdAt)}
                                    </td>
                                    <td className="px-3 py-3 max-sm:pl-1">
                                        <div className="flex items-center gap-2">
                                            <span aria-hidden="true" className="shrink-0">
                                                {actionIcons[log.action] || <Settings size={16} className="text-[var(--mut)]" />}
                                            </span>
                                            <span className="text-[var(--txt)]">
                                                {nombreAccion(log.action)}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-[13px] text-[var(--mut)] sm:hidden">
                                            {formatDate(log.createdAt)}, {log.user ? log.user.name || "sin nombre" : "sistema"}
                                            {log.targetType && <>, {nombreObjeto(log.targetType)}</>}
                                            {log.ipAddress && <>, <span className="inline-block">{deIp(log.ipAddress).rotulo} <span className="font-mono text-xs break-all">{deIp(log.ipAddress).valor}</span></span></>}
                                        </p>
                                    </td>
                                    <td className="px-3 py-3 max-sm:pr-1 max-sm:text-right max-sm:align-top">
                                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${categoryColors[log.category] || categoryColors.system}`}>
                                            {categoryLabels[log.category] || log.category}
                                        </span>
                                    </td>
                                    <td className="max-sm:hidden px-3 py-3">
                                        {log.user ? (
                                            <div className="flex items-center gap-2">
                                                <span aria-hidden="true" className="grid place-items-center size-6 shrink-0 rounded-full bg-[color-mix(in_srgb,var(--acento)_15%,transparent)]">
                                                    <User size={12} className="text-[var(--acento)]" />
                                                </span>
                                                <span className="whitespace-nowrap text-[var(--txt)]">
                                                    {log.user.name || "Sin nombre"}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-[var(--mut)]">Sistema</span>
                                        )}
                                    </td>
                                    <td className="max-sm:hidden px-3 py-3 text-[var(--mut)]">
                                        {log.targetType && (
                                            <span>
                                                {nombreObjeto(log.targetType)}{log.targetId ? <> <span className="font-mono text-xs">{log.targetId.length > 14 ? `${log.targetId.slice(0, 8)}…` : log.targetId}</span></> : null}
                                            </span>
                                        )}
                                        {log.ipAddress && (
                                            <span className={`inline-block text-xs ${log.targetType ? "ml-3" : ""}`}>
                                                {deIp(log.ipAddress).rotulo} <span className="font-mono">{deIp(log.ipAddress).valor}</span>
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Paginación */}
            {totalPages > 1 && (
                <nav aria-label="Páginas de la auditoría" className="flex items-center justify-center gap-2">
                    <button
                        type="button"
                        aria-label="Página anterior"
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className={`${BTN_ICONO} border border-[var(--linea-2)]`}
                    >
                        <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <span className="px-3 text-sm tabular-nums text-[var(--mut)]">
                        Página {page} de {totalPages}
                    </span>
                    <button
                        type="button"
                        aria-label="Página siguiente"
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages}
                        className={`${BTN_ICONO} border border-[var(--linea-2)]`}
                    >
                        <ChevronRight size={18} aria-hidden="true" />
                    </button>
                </nav>
            )}
        </div>
    );
}
