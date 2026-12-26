"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { Check, Edit3, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { motivoLlave, type EstadoLlaves, type LlaveGuardada } from "@/lib/llaves";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { avisarLlaves } from "@/modules/portal/llaves-navegador";
import { BLOQUE, BTN_ICONO, BTN_PRI, BTN_SEC, CAMPO, ETIQUETA, GIRO, TITULO_BLOQUE } from "./estilos";

/** Marca que sobrevive a la recarga: al volver, el formulario aparece abierto. */
const AGREGAR = "#agregar-llave";
const fecha = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" }).format(new Date(iso));

/** Quitar una llave pide confirmar quién es; lo demás pasa directo. */
async function pedir<T>(ruta: string, metodo: string, cuerpo?: unknown): Promise<T> {
    const r = await fetchConIdentidad("quitar una llave", ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    const datos = await r.json().catch(() => ({})) as T & { error?: string };
    if (!r.ok) throw new Error(datos.error ?? "No hubo respuesta del servidor.");
    return datos;
}

/**
 * Las llaves de acceso de la cuenta: agregar, ponerles nombre y quitarlas. Al abrir y tras cada cambio se le avisa al gestor
 * de llaves del equipo cuáles siguen sirviendo, para que no ofrezca una muerta. El aviso sale siempre de la lista recién
 * leída del servidor: `iniciales` puede ser una copia vieja (al volver con «Atrás») y el gestor escondería llaves buenas.
 */
export function LlavesDeAcceso({ rpID, iniciales, dosPasos, puedeAgregar }: { rpID: string; iniciales: LlaveGuardada[]; dosPasos: boolean; puedeAgregar: boolean }) {
    const id = useId();
    const [llaves, setLlaves] = useState(iniciales);
    const [agregando, setAgregando] = useState(false);
    const [ocupada, setOcupada] = useState(false);
    const [error, setError] = useState("");
    const [editando, setEditando] = useState<string | null>(null);

    const pedido = useRef(0);
    const refrescar = useCallback(async () => {
        const n = ++pedido.current, estado = await pedir<EstadoLlaves>("/api/auth/llaves", "GET").catch(() => null);
        if (!estado || n !== pedido.current) return;
        setLlaves(estado.llaves);
        await avisarLlaves(rpID, estado.quien, estado.llaves.map((l) => l.id));
    }, [rpID]);
    useEffect(() => { void refrescar(); }, [refrescar]);

    // Quien llegó al panel navegando desde una página del sitio trae sus permisos, que no dejan crear llaves: se carga de nuevo.
    const abrir = () => {
        const permisos = (document as Document & { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
        if (permisos && !permisos.allowsFeature("publickey-credentials-create")) { window.location.hash = AGREGAR; window.location.reload(); return; }
        setAgregando(true);
    };
    useEffect(() => {
        if (window.location.hash !== AGREGAR) return;
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setAgregando(true);
    }, []);

    const agregar = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        setError("");
        setOcupada(true);
        try {
            const opciones = await pedir<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/api/auth/llaves/alta", "POST", { clave: String(datos.get("clave") ?? ""), ...(dosPasos ? { codigo: String(datos.get("codigo") ?? "").replace(/\D/g, "") } : {}) });
            let respuesta;
            try { respuesta = await startRegistration({ optionsJSON: opciones }); }
            catch (fallo) { setError(motivoLlave(fallo) ?? "No se creó la llave. Si fue sin querer, inténtalo de nuevo."); return; }
            const { llave } = await pedir<{ llave: LlaveGuardada }>("/api/auth/llaves/alta", "PUT", respuesta);
            setLlaves((l) => [...l, llave]);
            void refrescar();
            setAgregando(false);
            toast.success("Llave agregada. La próxima vez entras con ella.");
        } catch (fallo) {
            setError(fallo instanceof Error ? fallo.message : "No se pudo agregar la llave.");
        } finally { setOcupada(false); }
    };

    const nombrar = async (e: FormEvent<HTMLFormElement>, llave: LlaveGuardada) => {
        e.preventDefault();
        try {
            const { nombre } = await pedir<{ nombre: string }>(`/api/auth/llaves/${encodeURIComponent(llave.id)}`, "PATCH", { nombre: String(new FormData(e.currentTarget).get("nombre") ?? "") });
            setLlaves((l) => l.map((x) => (x.id === llave.id ? { ...x, nombre } : x)));
            setEditando(null);
        } catch (fallo) { toast.error(fallo instanceof Error ? fallo.message : "No se pudo cambiar el nombre."); }
    };

    const quitar = async (llave: LlaveGuardada) => {
        if (!(await confirmar({ titulo: `¿Quitar «${llave.nombre}»?`, detalle: "Ese equipo ya no podrá entrar con ella y se cierra la sesión que haya abierto así. Tu contraseña sigue sirviendo.", accion: "Quitar llave", peligro: true }))) return;
        try {
            const { cerradas } = await pedir<{ cerradas: number }>(`/api/auth/llaves/${encodeURIComponent(llave.id)}`, "DELETE");
            setLlaves((l) => l.filter((x) => x.id !== llave.id));
            void refrescar();
            toast.success(cerradas ? "Llave quitada. También se cerró la sesión que tenía abierta." : "Llave quitada");
        } catch (fallo) { toast.error(fallo instanceof Error ? fallo.message : "No se pudo quitar la llave."); }
    };

    return (
        <section aria-labelledby={`${id}-t`} className={`${BLOQUE} space-y-4`}>
            <div className="max-w-2xl space-y-1.5">
                <h2 id={`${id}-t`} className={TITULO_BLOQUE}>Llaves de acceso</h2>
                <p className="text-sm leading-relaxed text-[var(--mut)]">
                    Entra con tu huella, tu cara o el PIN del equipo, sin escribir la contraseña{dosPasos ? " ni el código" : ""}. Solo funciona en {rpID}: una página falsa no puede pedirla.
                </p>
            </div>

            {llaves.length ? (
                <ul className="divide-y divide-[var(--linea)] border-y border-[var(--linea)]" data-llaves="">
                    {llaves.map((l) => (
                        <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                            {editando === l.id ? (
                                <form onSubmit={(e) => nombrar(e, l)} className="flex w-full max-w-md items-center gap-1">
                                    <input name="nombre" defaultValue={l.nombre} maxLength={60} aria-label="Nombre de la llave" className={CAMPO} autoFocus onKeyDown={(e) => { if (e.key === "Escape") setEditando(null); }} />
                                    <button type="submit" className={BTN_ICONO} aria-label="Guardar nombre"><Check size={16} aria-hidden="true" /></button>
                                    <button type="button" className={BTN_ICONO} aria-label="Dejar el nombre como estaba" onClick={() => setEditando(null)}><X size={16} aria-hidden="true" /></button>
                                </form>
                            ) : (
                                <>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-[var(--txt)]">{l.nombre}</p>
                                        <p className="text-sm text-[var(--mut)]">
                                            {l.gestor && l.gestor !== l.nombre ? `${l.gestor}. ` : ""}Creada el {fecha(l.creada)}. {l.usada ? `Último uso: ${fecha(l.usada)}.` : "Sin usar todavía."}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0">
                                        <button type="button" className={BTN_ICONO} aria-label={`Cambiar el nombre de ${l.nombre}`} onClick={() => setEditando(l.id)}><Edit3 size={16} aria-hidden="true" /></button>
                                        <button type="button" className={BTN_ICONO} aria-label={`Quitar ${l.nombre}`} onClick={() => quitar(l)}><Trash2 size={16} aria-hidden="true" /></button>
                                    </div>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            ) : null}

            {!puedeAgregar ? (
                <p className="text-sm text-[var(--mut)]">Activa primero la verificación en dos pasos.</p>
            ) : agregando ? (
                <form onSubmit={agregar} className="max-w-md space-y-4">
                    <div>
                        <label htmlFor={`${id}-clave`} className={ETIQUETA}>Tu contraseña</label>
                        <input id={`${id}-clave`} name="clave" type="password" autoComplete="current-password" required autoFocus className={CAMPO} />
                    </div>
                    {dosPasos ? <div>
                        <label htmlFor={`${id}-codigo`} className={ETIQUETA}>Código de tu app autenticadora</label>
                        <input id={`${id}-codigo`} name="codigo" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="\s*\d{3}\s*\d{3}\s*" title="Los 6 dígitos de tu app" required className={CAMPO} />
                    </div> : null}
                    {error ? <p role="alert" className="text-sm text-[var(--error,#f87171)]">{error}</p> : null}
                    <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={ocupada} aria-busy={ocupada} className={BTN_PRI}>
                            {ocupada ? <Loader2 size={16} className={GIRO} aria-hidden="true" /> : null}
                            {ocupada ? "Esperando a tu equipo…" : "Crear la llave"}
                        </button>
                        <button type="button" className={BTN_SEC} onClick={() => { setAgregando(false); setError(""); }}>Cancelar</button>
                    </div>
                </form>
            ) : (
                <button type="button" className={BTN_SEC} onClick={abrir}><Plus size={16} aria-hidden="true" />Agregar una llave</button>
            )}
        </section>
    );
}
