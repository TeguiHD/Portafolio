"use client";

import { Fragment, useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
    AlertTriangle, CheckCircle, Clock, RefreshCw,
    Eye, X, ChevronDown, ChevronLeft, ChevronRight, Search,
    AlertOctagon, Radio, MapPin,
    ShieldCheck, User, MessageSquare,
} from "lucide-react";
import DialogoFormulario from "@/app/admin/gestion-comercial/dialogo-formulario";
import { toast } from "sonner";
import { EsqueletoSeccion } from "@/modules/admin/armazon/EsqueletoSeccion";
import { Curva } from "@/modules/admin/components/Curva";
import { type RangoTendencia, rotuloCorto, rotuloLargo } from "@/lib/tendencia-seguridad";
import { FalloDeCarga, motivoDeFallo } from "@/modules/admin/components/FalloDeCarga";

// Types
interface SecurityStats {
    bySeverity: { CRITICAL: number; HIGH: number; MEDIUM: number; LOW: number };
    byType: Array<{ type: string; count: number }>;
    unresolvedCount: number;
    hourlyTrend: Array<{ hour: string; count: number }>;
    suspiciousIps: Array<{ ipHash: string; count: number }>;
    recentIncidents: SecurityIncident[];
    /** Robots que prueban rutas de otros sistemas; el sitio les responde que no existen. */
    sondeos: { total: number; origenes: number; rutas: { ruta: string; veces: number }[] };
    range?: string;
    lastUpdated: string;
}

interface SecurityIncident {
    id: string;
    type: string;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    ipHash: string;
    path: string | null;
    userAgent: string | null;
    userId: string | null;
    details: Record<string, unknown> | null;
    resolved: boolean;
    resolvedAt: string | null;
    resolvedBy: string | null;
    resolution: string | null;
    createdAt: string;
}

interface IncidentsResponse {
    incidents: SecurityIncident[];
    total: number;
    page: number;
    totalPages: number;
}

// Estilos comunes (tokens del tema: valen en claro y oscuro).
const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acento)]";
const HOVER = "hover:bg-[color-mix(in_srgb,var(--txt)_4%,transparent)]";
const BTN_SEC = `inline-flex items-center justify-center gap-2 min-h-10 max-sm:min-h-11 px-3 rounded-lg border border-[var(--linea-2)] text-sm text-[var(--txt)] transition-colors ${HOVER} disabled:opacity-50 motion-reduce:transition-none ${FOCO}`;
const BTN_ICONO = `grid place-items-center size-10 max-sm:size-11 shrink-0 rounded-lg text-[var(--mut)] transition-colors hover:text-[var(--txt)] hover:bg-[color-mix(in_srgb,var(--txt)_6%,transparent)] disabled:opacity-50 motion-reduce:transition-none ${FOCO}`;
// Los selectores de fecha y las listas nativas siguen el tema (sin esto, en oscuro el calendario sale claro).
const ESQUEMA = "[color-scheme:dark] [:root[data-tema=claro]_&]:[color-scheme:light]";
const CAMPO = `min-h-10 max-sm:min-h-11 px-3 rounded-lg bg-[var(--fondo-2)] border border-[var(--linea-2)] text-sm text-[var(--txt)] placeholder:text-[var(--mut)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--acento)] ${ESQUEMA}`;
const H2 = "text-[15px] font-semibold text-[var(--mut)]";
const INSIGNIA = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

// Constants
const SEVERITY_CONFIG = {
    CRITICAL: { bg: "bg-red-500/10", text: "text-red-400", barra: "bg-red-400", icon: AlertOctagon },
    HIGH: { bg: "bg-amber-500/10", text: "text-amber-400", barra: "bg-amber-400", icon: AlertTriangle },
    MEDIUM: { bg: "bg-yellow-500/10", text: "text-yellow-400", barra: "bg-yellow-400", icon: Eye },
    LOW: { bg: "bg-emerald-500/10", text: "text-emerald-400", barra: "bg-emerald-400", icon: CheckCircle },
};

const SEVERITY_LABELS: Record<string, string> = { CRITICAL: "Crítica", HIGH: "Alta", MEDIUM: "Media", LOW: "Baja" };
const ACTION_LABELS: Record<string, string> = { blocked: "Bloqueada", rate_limited: "Frenada por límite", honeypot_served: "Respondido: no existe" };

const TYPE_LABELS: Record<string, string> = {
    honeypot: "Sondeo de un robot", blocked_url: "URL bloqueada", suspicious_ua: "Navegador sospechoso",
    rate_limit: "Límite de frecuencia", blocked_request: "Petición bloqueada",
    unauthorized_tool_access: "Acceso no autorizado", privilege_escalation: "Escalada de privilegios",
};

const ACTION_COLORS: Record<string, string> = {
    blocked: "bg-red-500/10 text-red-400", rate_limited: "bg-yellow-500/10 text-yellow-400",
    honeypot_served: "bg-purple-500/10 text-purple-400",
};

const TIME_RANGES: { value: RangoTendencia; label: string }[] = [
    { value: "24h", label: "24 h" },
    { value: "7d", label: "7 días" },
    { value: "30d", label: "30 días" },
    { value: "365d", label: "1 año" },
];

// Debounce hook
function useDebounce<T extends (...args: unknown[]) => void>(fn: T, delay: number) {
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    return useCallback((...args: Parameters<T>) => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => fn(...args), delay);
    }, [fn, delay]);
}

// Utilities
function formatTimeAgo(dateString: string): string {
    const diff = Date.now() - new Date(dateString).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (mins < 1) return "ahora";
    if (mins < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    return `${days}d`;
}

function formatDateTime(dateString: string): string {
    return new Date(dateString).toLocaleString("es-CL", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
}

// Components
function StatusBadge({ isLive, onToggle, disabled }: { isLive: boolean; onToggle: () => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            disabled={disabled}
            className={`inline-flex items-center gap-2 min-h-10 max-sm:min-h-11 px-3 rounded-full border text-sm font-medium transition-colors disabled:opacity-50 motion-reduce:transition-none ${FOCO} ${isLive ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : `border-[var(--linea-2)] text-[var(--mut)] ${HOVER}`}`}
        >
            {isLive && <span aria-hidden="true" className="size-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />}
            <Radio size={16} aria-hidden="true" />
            {isLive ? "En vivo" : "En pausa"}
        </button>
    );
}

/** Celda de una franja de cifras: separadas por líneas, sin tarjetas (como «Hoy»). */
const CELDA_CIFRA = "flex flex-col-reverse justify-end gap-1 px-3 sm:px-4 py-4 border-[var(--linea)] [&:not(:first-child)]:border-l first:pl-1";

function SeverityCard({ severity, count, total, isActive, onClick }: { severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"; count: number; total: number; isActive: boolean; onClick: () => void }) {
    const config = SEVERITY_CONFIG[severity];
    const pct = total > 0 ? (count / total) * 100 : 0;

    return (
        <button
            type="button"
            aria-pressed={isActive}
            onClick={onClick}
            className={`flex flex-col gap-2 px-4 py-4 text-left border-[var(--linea)] max-lg:even:border-l max-lg:[&:nth-child(n+3)]:border-t lg:[&:not(:first-child)]:border-l transition-colors motion-reduce:transition-none ${FOCO} focus-visible:outline-offset-[-2px] ${isActive ? "bg-[color-mix(in_srgb,var(--acento)_9%,transparent)]" : HOVER}`}
        >
            <span className="flex items-center gap-2 text-[13.5px] text-[var(--mut)]">
                {SEVERITY_LABELS[severity]}
                {isActive && <span className="ml-auto text-xs font-medium text-[var(--acento)]">Filtrando</span>}
            </span>
            <span className="text-[28px] leading-none font-bold tracking-tight tabular-nums text-[var(--txt)]">{count}</span>
            <span aria-hidden="true" className="h-1.5 rounded-full bg-[var(--linea-2)] overflow-hidden">
                <span className={`block h-full rounded-full ${config.barra}`} style={{ width: `${pct}%` }} />
            </span>
        </button>
    );
}

/** Incidentes en el tiempo: se recorre con el puntero o las flechas, y un clic deja fija la cifra al lado. */
function Tendencia({ data, range, elegido, onElegir }: { data: { hour: string; count: number }[]; range: RangoTendencia; elegido: number | null; onElegir: (i: number | null) => void }) {
    if (!data.some((d) => d.count)) return <p className="border-t border-[var(--linea)] py-6 text-[var(--mut)]">Sin incidentes en este periodo.</p>;
    const max = Math.max(...data.map((d) => d.count)), total = data.reduce((s, d) => s + d.count, 0);
    return (
        <div className="border-t border-[var(--linea)]">
            <Curva nombre={`Incidentes en el tiempo: ${total} en total, ${max} en el momento con más.`} unidad={["incidente", "incidentes"]} elegido={elegido} onElegir={onElegir}
                puntos={data.map((d) => ({ clave: d.hour, valor: d.count, corta: rotuloCorto(d.hour, range), larga: rotuloLargo(d.hour, range) }))} />
        </div>
    );
}

function ThreatDistribution({ data }: { data: Array<{ type: string; count: number }> }) {
    const total = data.reduce((s, d) => s + d.count, 0) || 1;
    if (!data.length) return <p className="py-4 text-sm text-[var(--mut)] border-t border-[var(--linea)]">Sin incidentes en este periodo.</p>;
    return (
        <ul className="border-t border-[var(--linea)]">
            {data.slice(0, 4).map((item) => (
                <li key={item.type} className="py-3 border-b border-[var(--linea)]">
                    <div className="flex justify-between gap-3 text-sm mb-1.5">
                        <span className="text-[var(--txt)] min-w-0 truncate">{TYPE_LABELS[item.type] || item.type}</span>
                        <span className="font-medium tabular-nums text-[var(--txt)]">{item.count}</span>
                    </div>
                    <div aria-hidden="true" className="h-1.5 rounded-full bg-[var(--linea-2)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--acento)]" style={{ width: `${(item.count / total) * 100}%` }} />
                    </div>
                </li>
            ))}
        </ul>
    );
}

// Ventana para resolver un incidente (<dialog> nativo).
function ResolutionModal({ incident, onClose, onSubmit }: { incident: SecurityIncident; onClose: () => void; onSubmit: (id: string, resolution: string) => Promise<string | null> }) {
    const [resolution, setResolution] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    return (
        <DialogoFormulario
            titulo="Resolver incidente"
            descripcion={`${TYPE_LABELS[incident.type] || incident.type}, severidad ${(SEVERITY_LABELS[incident.severity] ?? incident.severity).toLowerCase()}`}
            alCerrar={onClose}
        >
            {(cerrar) => (
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (submitting) return;
                        setSubmitting(true);
                        setError(null);
                        // Si falla, la ventana sigue abierta con el motivo (antes se cerraba como si se hubiera resuelto).
                        const fallo = await onSubmit(incident.id, resolution);
                        setSubmitting(false);
                        if (fallo) setError(fallo);
                        else cerrar();
                    }}
                    className="space-y-4"
                >
                    <dl className="grid grid-cols-2 border-y border-[var(--linea)] text-sm">
                        <div className="py-3 pr-3">
                            <dt className="text-xs text-[var(--mut)]">Fecha</dt>
                            <dd className="mt-0.5 text-[var(--txt)]">{formatDateTime(incident.createdAt)}</dd>
                        </div>
                        <div className="py-3 pl-3 border-l border-[var(--linea)] min-w-0">
                            <dt className="text-xs text-[var(--mut)]">Ruta</dt>
                            <dd className="mt-0.5 font-mono text-xs text-[var(--txt)] truncate">{incident.path || "—"}</dd>
                        </div>
                    </dl>
                    <div>
                        <label htmlFor="resolucion-notas" className="flex items-center gap-2 text-sm font-medium text-[var(--txt)] mb-2">
                            <MessageSquare size={16} className="text-[var(--mut)]" aria-hidden="true" />
                            Notas de resolución
                        </label>
                        <textarea
                            id="resolucion-notas"
                            value={resolution}
                            onChange={e => setResolution(e.target.value)}
                            placeholder="Describe cómo se resolvió el incidente"
                            maxLength={2000}
                            className="w-full h-32 px-3 py-2 rounded-lg bg-[var(--fondo-2)] border border-[var(--linea-2)] text-sm text-[var(--txt)] placeholder:text-[var(--mut)] resize-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--acento)]"
                        />
                    </div>
                    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <button type="button" onClick={cerrar} className={BTN_SEC}>Cancelar</button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className={`inline-flex items-center justify-center gap-2 min-h-10 max-sm:min-h-11 px-4 rounded-lg bg-[var(--acento)] text-[var(--acento-tinta)] text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${FOCO}`}
                        >
                            {submitting ? <RefreshCw size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CheckCircle size={16} aria-hidden="true" />}
                            Resolver
                        </button>
                    </div>
                </form>
            )}
        </DialogoFormulario>
    );
}

function nivelRiesgo(valor: number): { clase: string; texto: string } {
    if (valor >= 75) return { clase: "text-red-400", texto: "alto" };
    if (valor >= 50) return { clase: "text-yellow-400", texto: "medio" };
    return { clase: "text-emerald-400", texto: "bajo" };
}

// Fila de incidente (más su fila de detalle cuando está abierta).
function IncidentRow({ incident, onResolve, isExpanded, onToggle }: { incident: SecurityIncident; onResolve: (incident: SecurityIncident) => void; isExpanded: boolean; onToggle: () => void }) {
    const config = SEVERITY_CONFIG[incident.severity];
    const Icon = config.icon;
    const details = incident.details || {};
    const riesgo = details.riskScore != null ? nivelRiesgo(Number(details.riskScore)) : null;
    const accion = details.actionTaken ? String(details.actionTaken) : null;

    return (
        <Fragment>
            <tr onClick={onToggle} className={`border-b border-[var(--linea)] cursor-pointer transition-colors motion-reduce:transition-none ${HOVER} ${incident.resolved ? "opacity-60" : ""}`}>
                <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                        <Icon size={16} className={`shrink-0 ${config.text}`} aria-hidden="true" />
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`${INSIGNIA} ${config.bg} ${config.text}`}>{SEVERITY_LABELS[incident.severity] ?? incident.severity}</span>
                                {incident.resolved && <span className={`${INSIGNIA} bg-emerald-500/10 text-emerald-400`}><CheckCircle size={12} aria-hidden="true" />Resuelto</span>}
                            </div>
                            <p className="mt-0.5 max-w-[24ch] truncate text-[var(--txt)]">{TYPE_LABELS[incident.type] || incident.type}</p>
                        </div>
                    </div>
                </td>
                <td className="hidden md:table-cell px-3 py-2.5 text-xs text-[var(--mut)] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" />{details.country ? String(details.country) : "—"}</span>
                </td>
                <td className="px-3 py-2.5">
                    <div className="max-w-[18ch] truncate font-mono text-xs text-[var(--mut)]">{incident.path || "—"}</div>
                </td>
                <td className="hidden lg:table-cell px-3 py-2.5">
                    {accion ? <span className={`${INSIGNIA} ${ACTION_COLORS[accion] || "bg-[color-mix(in_srgb,var(--txt)_7%,transparent)] text-[var(--mut)]"}`}>{ACTION_LABELS[accion] ?? accion}</span> : null}
                </td>
                <td className="px-3 py-2.5 text-xs text-[var(--mut)] whitespace-nowrap">
                    <span className="hidden sm:inline">{formatDateTime(incident.createdAt)}</span>
                    <span className="sm:hidden">{formatTimeAgo(incident.createdAt)}</span>
                </td>
                <td className="px-2 py-1">
                    <div className="flex items-center justify-end gap-1">
                        {!incident.resolved && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); onResolve(incident); }} className={`${BTN_ICONO} text-emerald-400 hover:text-emerald-400`} aria-label="Resolver" title="Resolver">
                                <CheckCircle size={16} aria-hidden="true" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onToggle(); }}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? "Ocultar detalle" : "Ver detalle"}
                            className={BTN_ICONO}
                        >
                            <ChevronDown size={16} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`} />
                        </button>
                    </div>
                </td>
            </tr>
            {isExpanded && (
                <tr className="border-b border-[var(--linea)] bg-[var(--fondo-2)]">
                    <td colSpan={6} className="px-4 py-4">
                        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-sm">
                            <div className="min-w-0"><dt className="text-xs text-[var(--mut)]">IP (cifrada)</dt><dd className="font-mono text-xs text-[var(--txt)] truncate">{incident.ipHash.slice(0, 16)}…</dd></div>
                            <div><dt className="text-xs text-[var(--mut)]">Fecha y hora</dt><dd className="text-[var(--txt)]">{formatDateTime(incident.createdAt)}</dd></div>
                            <div><dt className="text-xs text-[var(--mut)]">Riesgo</dt><dd className={riesgo ? riesgo.clase : "text-[var(--mut)]"}>{riesgo ? `${String(details.riskScore)}, ${riesgo.texto}` : "—"}</dd></div>
                            <div className="min-w-0"><dt className="text-xs text-[var(--mut)]">Navegador</dt><dd className="text-[var(--txt)] truncate">{incident.userAgent?.slice(0, 40) || "—"}</dd></div>
                        </dl>
                        {incident.resolved && (
                            <div className="mt-4 pt-4 border-t border-[var(--linea)]">
                                <p className="flex items-center gap-2 text-sm font-medium text-emerald-400"><ShieldCheck size={16} aria-hidden="true" />Resuelto</p>
                                <dl className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                    <div className="flex items-start gap-2"><User size={16} className="mt-0.5 shrink-0 text-[var(--mut)]" aria-hidden="true" /><div><dt className="text-xs text-[var(--mut)]">Por</dt><dd className="text-[var(--txt)]">{incident.resolvedBy ? `${incident.resolvedBy.slice(0, 12)}…` : "—"}</dd></div></div>
                                    <div className="flex items-start gap-2"><Clock size={16} className="mt-0.5 shrink-0 text-[var(--mut)]" aria-hidden="true" /><div><dt className="text-xs text-[var(--mut)]">Fecha</dt><dd className="text-[var(--txt)]">{incident.resolvedAt ? formatDateTime(incident.resolvedAt) : "—"}</dd></div></div>
                                    {incident.resolution && <div className="sm:col-span-3 flex items-start gap-2"><MessageSquare size={16} className="mt-0.5 shrink-0 text-[var(--mut)]" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs text-[var(--mut)]">Notas</dt><dd className="text-[var(--txt)] break-words">{incident.resolution}</dd></div></div>}
                                </dl>
                            </div>
                        )}
                    </td>
                </tr>
            )}
        </Fragment>
    );
}

// Main Component
export default function SecurityDashboardClient({ children }: { children?: React.ReactNode }) {
    const [stats, setStats] = useState<SecurityStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [isLive, setIsLive] = useState(true);
    const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
    // Con la carga caída se dice: un cero aquí se leería como «no pasó nada».
    const [vuelta, setVuelta] = useState(0), [falloCifras, setFalloCifras] = useState(""), [falloHistorial, setFalloHistorial] = useState("");
    const [chartRange, setChartRange] = useState<RangoTendencia>("24h");
    const [isRefreshing, setIsRefreshing] = useState(false);

    const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
    const [incidentsTotal, setIncidentsTotal] = useState(0);
    const [incidentsPage, setIncidentsPage] = useState(1);
    const [incidentsTotalPages, setIncidentsTotalPages] = useState(1);
    const [incidentsLoading, setIncidentsLoading] = useState(false);

    const [filterSeverity, setFilterSeverity] = useState<string | null>(null);
    const [filterType, setFilterType] = useState<string | null>(null);
    const [filterResolved, setFilterResolved] = useState<"all" | "pending" | "resolved">("pending");
    const [filterDateFrom, setFilterDateFrom] = useState("");
    const [filterDateTo, setFilterDateTo] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [resolvingIncident, setResolvingIncident] = useState<SecurityIncident | null>(null);

    // Chart-to-panel sync state
    const [elegido, setElegido] = useState<number | null>(null);
    const punto = elegido === null ? undefined : stats?.hourlyTrend[elegido];

    const pageSize = 15;

    // Fetch functions
    const fetchStats = useCallback(async () => {
        try {
            const res = await fetch(`/api/admin/security/stats?range=${chartRange}`);
            if (!res.ok) { setFalloCifras(motivoDeFallo(res.status, "las cifras")); return; }
            setStats(await res.json()); setLastUpdate(new Date()); setFalloCifras("");
        } catch (err) { console.error("Stats error:", err); setFalloCifras(motivoDeFallo(null, "las cifras")); }
        finally { setLoading(false); }
    }, [chartRange]);

    const fetchIncidents = useCallback(async () => {
        setIncidentsLoading(true);
        try {
            const params = new URLSearchParams();
            params.set("page", String(incidentsPage));
            params.set("limit", String(pageSize));
            if (filterSeverity) params.set("severity", filterSeverity);
            if (filterType) params.set("type", filterType);
            if (filterResolved === "pending") params.set("resolved", "false");
            if (filterResolved === "resolved") params.set("resolved", "true");
            if (filterDateFrom) params.set("startDate", filterDateFrom);
            if (filterDateTo) params.set("endDate", filterDateTo);

            const res = await fetch(`/api/admin/security/incidents?${params}`);
            if (!res.ok) { setFalloHistorial(motivoDeFallo(res.status, "los incidentes")); return; }
            const data: IncidentsResponse = await res.json();
            setIncidents(data.incidents);
            setIncidentsTotal(data.total);
            setIncidentsTotalPages(data.totalPages);
            setFalloHistorial("");
        } catch (err) { console.error("Incidents error:", err); setFalloHistorial(motivoDeFallo(null, "los incidentes")); }
        finally { setIncidentsLoading(false); }
    }, [incidentsPage, filterSeverity, filterType, filterResolved, filterDateFrom, filterDateTo]);

    // Debounced refresh
    const debouncedRefresh = useDebounce(() => {
        setIsRefreshing(true);
        setVuelta(v => v + 1);
        Promise.all([fetchStats(), fetchIncidents()]).finally(() => setIsRefreshing(false));
    }, 500);

    const handleManualRefresh = useCallback(() => {
        if (isRefreshing) return;
        debouncedRefresh();
    }, [isRefreshing, debouncedRefresh]);

    useEffect(() => { fetchStats(); }, [fetchStats]);
    useEffect(() => { fetchIncidents(); }, [fetchIncidents]);
    useEffect(() => {
        if (!isLive) return;
        const interval = setInterval(() => { if (document.visibilityState !== "visible") return; fetchStats(); fetchIncidents(); }, 10000); // solo con la pestaña a la vista
        return () => clearInterval(interval);
    }, [isLive, fetchStats, fetchIncidents]);
    useEffect(() => { setIncidentsPage(1); }, [filterSeverity, filterType, filterResolved, filterDateFrom, filterDateTo]);

    /** Devuelve el motivo si falla (la ventana lo muestra), o null si quedó resuelto. */
    const handleResolve = async (id: string, resolution: string): Promise<string | null> => {
        try {
            const res = await fetch(`/api/admin/security/incidents/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ resolved: true, resolution }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => null) as { error?: string } | null;
                return data?.error || "No se pudo resolver el incidente";
            }
            toast.success("Incidente resuelto");
            fetchStats();
            fetchIncidents();
            return null;
        } catch (err) {
            console.error("Resolve error:", err);
            return "No se pudo resolver el incidente: revisa la conexión";
        }
    };

    const totalIncidents = useMemo(() => stats ? stats.bySeverity.CRITICAL + stats.bySeverity.HIGH + stats.bySeverity.MEDIUM + stats.bySeverity.LOW : 0, [stats]);
    const blockRate = useMemo(() => {
        if (!stats?.recentIncidents?.length) return null;
        const blocked = stats.recentIncidents.filter(i => ["blocked", "rate_limited", "honeypot_served"].includes(String(i.details?.actionTaken))).length;
        return Math.round((blocked / stats.recentIncidents.length) * 100);
    }, [stats]);
    const availableTypes = useMemo(() => [...(stats?.byType.map(t => t.type) ?? []), ...(stats?.sondeos.total ? ["honeypot"] : [])], [stats]);
    const displayedIncidents = useMemo(() => {
        if (!searchQuery) return incidents;
        const q = searchQuery.toLowerCase();
        return incidents.filter(i => i.path?.toLowerCase().includes(q) || i.type.toLowerCase().includes(q) || i.ipHash.includes(q));
    }, [incidents, searchQuery]);

    if (loading) {
        return <EsqueletoSeccion nombre="seguridad" cifras={4} filas={5} />;
    }

    const hayFiltros = Boolean(filterSeverity || filterType || filterResolved !== "pending" || filterDateFrom || filterDateTo || searchQuery);

    return (
        <div className="max-w-[1180px] space-y-10 pb-8">
            {resolvingIncident && <ResolutionModal incident={resolvingIncident} onClose={() => setResolvingIncident(null)} onSubmit={handleResolve} />}

            {/* Encabezado */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="ad-titulo">Seguridad</h1>
                    <p className="mt-1 text-[15px] text-[var(--mut)]">Tu cuenta, los incidentes y la defensa automática del sitio.</p>
                </div>
                <div className="flex items-center gap-2">
                    <StatusBadge isLive={isLive} onToggle={() => setIsLive(!isLive)} disabled={isRefreshing} />
                    <button type="button" aria-label="Actualizar" onClick={handleManualRefresh} disabled={isRefreshing} className={`${BTN_ICONO} border border-[var(--linea-2)]`}>
                        <RefreshCw size={16} aria-hidden="true" className={isRefreshing ? "animate-spin motion-reduce:animate-none" : ""} />
                    </button>
                </div>
            </div>

            {children}

            {falloCifras && <FalloDeCarga alReintentar={handleManualRefresh}>{lastUpdate ? `${falloCifras} Lo que ves es de las ${lastUpdate.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}.` : falloCifras}</FalloDeCarga>}

            {stats && <>
            <div className="space-y-6">
                {/* Cifras. Sin la tarjeta «Sistema: Activo»: era un texto fijo, no una medición. */}
                <dl className="grid grid-cols-3 border-y border-[var(--linea)]">
                    <div className={CELDA_CIFRA}>
                        <dt className="text-[13.5px] text-[var(--mut)]">Incidentes ({TIME_RANGES.find(r => r.value === chartRange)?.label ?? chartRange})</dt>
                        <dd className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[var(--txt)]">{totalIncidents}</dd>
                    </div>
                    <div className={CELDA_CIFRA}>
                        <dt className="text-[13.5px] text-[var(--mut)]">Frenados entre los recientes</dt>
                        <dd className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[var(--txt)]">{blockRate === null ? <>—<span className="sr-only"> sin incidentes recientes</span></> : `${blockRate}%`}</dd>
                    </div>
                    <div className={CELDA_CIFRA}>
                        <dt className="text-[13.5px] text-[var(--mut)]">Sin resolver</dt>
                        <dd className={`text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums ${stats?.unresolvedCount ? "text-red-400" : "text-[var(--txt)]"}`}>{stats?.unresolvedCount || 0}</dd>
                    </div>
                </dl>

                {/* Severidad: cada una filtra el historial */}
                <section aria-labelledby="severidad-t">
                    <h2 id="severidad-t" className={H2}>Por severidad</h2>
                    <p className="mb-2 text-sm text-[var(--mut)]">Toca una para filtrar el historial.</p>
                    <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-[var(--linea)]">
                        {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map(sev => (
                            <SeverityCard key={sev} severity={sev} count={stats?.bySeverity[sev] || 0} total={totalIncidents} isActive={filterSeverity === sev} onClick={() => setFilterSeverity(filterSeverity === sev ? null : sev)} />
                        ))}
                    </div>
                </section>
            </div>

            {/* Tendencia y tipos */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)] gap-10 lg:gap-14 items-start">
                <section aria-labelledby="tendencia-t" className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h2 id="tendencia-t" className={H2}>Incidentes en el tiempo</h2>
                        <div role="group" aria-label="Periodo" className="inline-flex rounded-lg border border-[var(--linea-2)] p-0.5">
                            {TIME_RANGES.map(r => (
                                <button
                                    key={r.value}
                                    type="button"
                                    aria-pressed={chartRange === r.value}
                                    onClick={() => { setChartRange(r.value); setElegido(null); }}
                                    className={`min-h-9 max-sm:min-h-11 px-3 rounded-md text-xs transition-colors motion-reduce:transition-none ${FOCO} ${chartRange === r.value ? "bg-[color-mix(in_srgb,var(--acento)_15%,transparent)] text-[var(--txt)] font-semibold" : "text-[var(--mut)] font-medium hover:text-[var(--txt)]"}`}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <Tendencia data={stats?.hourlyTrend ?? []} range={chartRange} elegido={elegido} onElegir={setElegido} />
                </section>
                <section aria-labelledby="tipos-t" className="min-w-0">
                    <h2 id="tipos-t" className={`${H2} mb-2`}>{punto ? rotuloLargo(punto.hour, chartRange) : "Tipos de amenaza"}</h2>
                    <div aria-live="polite">
                        {punto ? (
                            <div className="border-y border-[var(--linea)] py-5">
                                <p className="text-[28px] leading-none font-bold tracking-tight tabular-nums text-[var(--txt)]">{punto.count}</p>
                                <p className="mt-2 text-sm text-[var(--mut)]">{punto.count === 1 ? "incidente" : "incidentes"}</p>
                                <button type="button" onClick={() => setElegido(null)} className={`mt-2 min-h-11 rounded text-sm font-semibold text-[var(--txt)] underline underline-offset-4 ${FOCO}`}>Volver a los tipos de amenaza</button>
                            </div>
                        ) : (
                            <ThreatDistribution data={stats?.byType || []} />
                        )}
                    </div>
                </section>
            </div>
            </>}

            {stats?.sondeos.total ? (
                <section aria-labelledby="sondeos-t">
                    <h2 id="sondeos-t" className={H2}>Sondeos de robots</h2>
                    <p className="mt-1 max-w-[70ch] text-[15px] text-[var(--txt)]">
                        {stats.sondeos.total.toLocaleString("es-CL")} en {TIME_RANGES.find(r => r.value === chartRange)?.label.replace("24 h", "24 horas") ?? "el periodo"}, desde {stats.sondeos.origenes.toLocaleString("es-CL")} {stats.sondeos.origenes === 1 ? "origen" : "orígenes"}. Prueban en todos los sitios las mismas rutas de otros sistemas; aquí ninguna existe, así que no hay nada que hacer.
                    </p>
                    <p className="mt-2 text-sm text-[var(--mut)]">Lo que más buscan: {stats.sondeos.rutas.map((r, i) => <span key={r.ruta}>{i ? ", " : ""}<span className="font-mono text-xs break-all text-[var(--txt)]">{r.ruta}</span> ({r.veces.toLocaleString("es-CL")})</span>)}.</p>
                </section>
            ) : null}

            {/* Historial */}
            <section aria-labelledby="historial-t" className="space-y-3">
                <h2 id="historial-t" className={`${H2} flex items-baseline gap-2`}>Historial {!falloHistorial && <span className="font-mono text-xs font-medium tabular-nums">{incidentsTotal}</span>}</h2>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-52">
                        <label htmlFor="seg-buscar" className="sr-only">Buscar en incidentes</label>
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mut)] pointer-events-none" aria-hidden="true" />
                        <input id="seg-buscar" type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Ruta, tipo o IP cifrada" className={`${CAMPO} w-full pl-9`} />
                    </div>
                    <label htmlFor="seg-severidad" className="sr-only">Severidad</label>
                    <select id="seg-severidad" value={filterSeverity || ""} onChange={e => setFilterSeverity(e.target.value || null)} className={`${CAMPO} max-sm:flex-1`}>
                        <option value="">Toda severidad</option>
                        {["CRITICAL", "HIGH", "MEDIUM", "LOW"].map(s => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
                    </select>
                    <label htmlFor="seg-tipo" className="sr-only">Tipo</label>
                    <select id="seg-tipo" value={filterType || ""} onChange={e => setFilterType(e.target.value || null)} className={`${CAMPO} max-sm:flex-1 max-w-full`}>
                        <option value="">Todo menos sondeos</option>
                        {availableTypes.map(t => <option key={t} value={t}>{TYPE_LABELS[t] || t}</option>)}
                    </select>
                    <label htmlFor="seg-estado" className="sr-only">Estado</label>
                    <select id="seg-estado" value={filterResolved} onChange={e => setFilterResolved(e.target.value as "all" | "pending" | "resolved")} className={`${CAMPO} max-sm:flex-1`}>
                        <option value="pending">Pendientes</option>
                        <option value="all">Todos</option>
                        <option value="resolved">Resueltos</option>
                    </select>
                    <div className="flex items-center gap-2 max-sm:w-full">
                        <label htmlFor="seg-desde" className="text-sm text-[var(--mut)]">Desde</label>
                        <input id="seg-desde" type="date" value={filterDateFrom} onChange={e => setFilterDateFrom(e.target.value)} className={`${CAMPO} min-w-0 max-sm:flex-1`} />
                        <label htmlFor="seg-hasta" className="text-sm text-[var(--mut)]">hasta</label>
                        <input id="seg-hasta" type="date" value={filterDateTo} onChange={e => setFilterDateTo(e.target.value)} className={`${CAMPO} min-w-0 max-sm:flex-1`} />
                    </div>
                    {hayFiltros && (
                        <button type="button" onClick={() => { setFilterSeverity(null); setFilterType(null); setFilterResolved("pending"); setFilterDateFrom(""); setFilterDateTo(""); setSearchQuery(""); }} className={BTN_SEC}>
                            <X size={16} aria-hidden="true" /> Limpiar
                        </button>
                    )}
                </div>

                <div className="relative">
                    {incidentsLoading && (
                        <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-[color-mix(in_srgb,var(--fondo)_60%,transparent)]">
                            <RefreshCw size={18} className="text-[var(--acento)] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            <span className="sr-only">Cargando incidentes…</span>
                        </div>
                    )}
                    <div tabIndex={0} role="region" aria-labelledby="historial-t" className={`max-h-[500px] overflow-auto border-t border-[var(--linea)] ${FOCO} focus-visible:outline-offset-0`}>
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 z-[1] bg-[var(--fondo)]">
                                <tr className="border-b border-[var(--linea)]">
                                    <th scope="col" className="px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Severidad y tipo</th>
                                    <th scope="col" className="hidden md:table-cell px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Ubicación</th>
                                    <th scope="col" className="px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Ruta</th>
                                    <th scope="col" className="hidden lg:table-cell px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Acción</th>
                                    <th scope="col" className="px-3 py-2 text-left text-sm font-medium text-[var(--mut)]">Fecha</th>
                                    <th scope="col" className="px-3 py-2 text-right text-sm font-medium text-[var(--mut)]"><span className="sr-only">Acciones</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {displayedIncidents.length > 0 ? displayedIncidents.map(inc => (
                                    <IncidentRow key={inc.id} incident={inc} onResolve={setResolvingIncident} isExpanded={expandedId === inc.id} onToggle={() => setExpandedId(expandedId === inc.id ? null : inc.id)} />
                                )) : falloHistorial ? (
                                    <tr><td colSpan={6} className="px-3 py-6"><FalloDeCarga alReintentar={handleManualRefresh}>{falloHistorial}</FalloDeCarga></td></tr>
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-12 text-center text-[var(--mut)]">
                                            <ShieldCheck size={18} className="block mx-auto mb-2 text-emerald-400" aria-hidden="true" />
                                            {filterResolved === "pending" ? "Sin incidentes pendientes" : "Sin incidentes"}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {incidentsTotalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                        <span className="text-sm text-[var(--mut)] tabular-nums">{Math.min((incidentsPage - 1) * pageSize + 1, incidentsTotal)}–{Math.min(incidentsPage * pageSize, incidentsTotal)} de {incidentsTotal}</span>
                        <div className="flex items-center gap-2">
                            <button type="button" disabled={incidentsPage <= 1} onClick={() => setIncidentsPage(p => p - 1)} className={BTN_SEC}><ChevronLeft size={16} aria-hidden="true" />Anterior</button>
                            <span className="text-sm text-[var(--mut)] tabular-nums">{incidentsPage}/{incidentsTotalPages}</span>
                            <button type="button" disabled={incidentsPage >= incidentsTotalPages} onClick={() => setIncidentsPage(p => p + 1)} className={BTN_SEC}>Siguiente<ChevronRight size={16} aria-hidden="true" /></button>
                        </div>
                    </div>
                )}

                <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-xs text-[var(--mut)]">
                    <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" /> Actualizado: {lastUpdate?.toLocaleTimeString("es-CL") || "—"}</span>
                    <span>{isLive ? "Se actualiza cada 10 s" : "Actualización en pausa"}</span>
                </p>
            </section>

            <PendingActionsPanel vuelta={vuelta} alReintentar={handleManualRefresh} />
        </div>
    );
}

// ── Defensa automática ──────────────────────────────────────

interface ThreatPendingAction {
    id: string;
    actionType: string;
    ipHash: string | null;
    userId: string | null;
    score: number;
    context: Record<string, unknown>;
    status: string;
    createdAt: string;
    expiresAt: string;
}

interface ThreatMetrics {
    blocks: number;
    mfaStepups: number;
    cooldowns: number;
}

/** `vuelta` cambia con cada «Actualizar» de la página: el panel se pide de nuevo junto con lo demás. */
function PendingActionsPanel({ vuelta, alReintentar }: { vuelta: number; alReintentar: () => void }) {
    const [pending, setPending] = useState<ThreatPendingAction[]>([]);
    const [metrics, setMetrics] = useState<ThreatMetrics>({ blocks: 0, mfaStepups: 0, cooldowns: 0 });
    const [loading, setLoading] = useState(true);
    const [fallo, setFallo] = useState(""), [sinGuardar, setSinGuardar] = useState("");

    useEffect(() => {
        const control = new AbortController();
        const pedir = async (view: string) => { const r = await fetch(`/api/admin/security/autonomous-defense?view=${view}`, { signal: control.signal }); if (!r.ok) throw r; return r.json(); };
        Promise.all([pedir("pending"), pedir("metrics")]).then(([pendingData, metricsData]) => {
            setPending((pendingData as { pending: ThreatPendingAction[] }).pending ?? []);
            setMetrics((metricsData as { today: ThreatMetrics }).today ?? { blocks: 0, mfaStepups: 0, cooldowns: 0 });
            setFallo(""); setLoading(false);
        }, (e: unknown) => { if (control.signal.aborted) return; setFallo(motivoDeFallo(e instanceof Response ? e.status : null, "las acciones de la defensa automática")); setLoading(false); });
        return () => control.abort();
    }, [vuelta]);

    async function handleReview(id: string, action: 'approved' | 'rejected') {
        setSinGuardar("");
        const r = await fetch('/api/admin/security/autonomous-defense', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, action }),
        }).catch(() => null);
        // Si no quedó guardada, sigue en la lista: sacarla la daría por resuelta.
        if (r?.ok) setPending(prev => prev.filter(p => p.id !== id));
        else setSinGuardar(`No se pudo guardar tu decisión${r?.status === 404 ? ": la acción ya venció o alguien la revisó antes" : ""}. La acción sigue pendiente.`);
    }

    return (
        <section aria-labelledby="defensa-t" className="space-y-4">
            <h2 id="defensa-t" className={H2}>Defensa automática de hoy</h2>

            {loading ? (
                <p role="status" className="py-4 text-sm text-[var(--mut)] border-t border-[var(--linea)]">Cargando la defensa automática…</p>
            ) : fallo ? (
                <FalloDeCarga alReintentar={alReintentar} className="border-t border-[var(--linea)] pt-3">{fallo}</FalloDeCarga>
            ) : (
                <>
                    <dl className="grid grid-cols-3 border-y border-[var(--linea)]">
                        <div className={CELDA_CIFRA}>
                            <dt className="text-[13.5px] text-[var(--mut)]">IP bloqueadas</dt>
                            <dd className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[var(--txt)]">{metrics.blocks}</dd>
                        </div>
                        <div className={CELDA_CIFRA}>
                            <dt className="text-[13.5px] text-[var(--mut)]">Verificaciones extra en dos pasos</dt>
                            <dd className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[var(--txt)]">{metrics.mfaStepups}</dd>
                        </div>
                        <div className={CELDA_CIFRA}>
                            <dt className="text-[13.5px] text-[var(--mut)]">Esperas forzadas</dt>
                            <dd className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[var(--txt)]">{metrics.cooldowns}</dd>
                        </div>
                    </dl>

                    {pending.length > 0 ? (
                        <div>
                            {sinGuardar && <p role="alert" className="mb-2 text-sm text-[var(--error)]">{sinGuardar}</p>}
                            <h3 className="flex items-center gap-2 mb-2 text-sm font-semibold text-red-400">
                                <AlertTriangle size={16} aria-hidden="true" />
                                Esperan tu aprobación ({pending.length})
                            </h3>
                            <ul className="border-t border-[var(--linea)]">
                                {pending.map(item => (
                                    <li key={item.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 py-3 px-1 border-b border-[var(--linea)]">
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-[var(--txt)]">{item.actionType}</p>
                                            <p className="mt-1 text-xs text-[var(--mut)]">
                                                Puntaje {item.score}/100, IP cifrada {item.ipHash?.slice(0, 8) ?? '—'}, {new Date(item.createdAt).toLocaleString('es-CL', { timeZone: 'America/Santiago' })}
                                            </p>
                                            {item.context && (
                                                <p className="mt-1 font-mono text-xs text-[var(--mut)] break-all">
                                                    {JSON.stringify(item.context).slice(0, 120)}…
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex gap-2 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => handleReview(item.id, 'approved')}
                                                className={`inline-flex items-center justify-center min-h-10 max-sm:min-h-11 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold transition-opacity hover:opacity-90 max-sm:flex-1 ${FOCO}`}
                                            >
                                                Aprobar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleReview(item.id, 'rejected')}
                                                className={`${BTN_SEC} max-sm:flex-1`}
                                            >
                                                Rechazar
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p className="flex items-center gap-2 text-sm text-emerald-400">
                            <CheckCircle size={16} aria-hidden="true" />
                            Nada espera tu aprobación
                        </p>
                    )}
                </>
            )}
        </section>
    );
}
