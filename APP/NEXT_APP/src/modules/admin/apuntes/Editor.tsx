"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Archive, ArchiveRestore, ArrowLeft, Copy, ExternalLink, Eye, History, Lock, LockOpen, PencilLine, Pin, PinOff, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { FALTA_IDENTIDAD } from "@/lib/identidad";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { pedirIdentidad } from "@/modules/admin/confirmar/identidad";
import type { ApunteEntero, ApunteGuardado, VersionApunte } from "./datos.server";
import { TOPES, etiquetasLimpias, marcarTarea, nombrar, tareas, trozos } from "./texto";
import { useGuardado, type Estado } from "./useGuardado";

const cuando = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" });
interface Props { id: string; clientes: { id: string; name: string }[]; conocidas: string[]; escribir: boolean; alCerrar: () => void; alCambiar: (a: ApunteGuardado) => void; alBorrar: (id: string) => void }

/** Trae el apunte y, si es reservado, pide antes confirmar la identidad. */
export function Editor(p: Props) {
    const [a, setA] = useState<ApunteEntero | null>(null), [falla, setFalla] = useState(""), [vez, setVez] = useState(0);
    useEffect(() => {
        let vivo = true;
        (async () => {
            for (let i = 0; i < 2; i++) {
                const r = await fetch(`/api/admin/apuntes/${p.id}`, { credentials: "include" }), d = await r.json().catch(() => ({})) as { apunte?: ApunteEntero; error?: string; codigo?: string };
                if (!vivo) return;
                if (r.ok && d.apunte) { setFalla(""); setA(d.apunte); return; }
                if (d.codigo === FALTA_IDENTIDAD && i === 0) { if (await pedirIdentidad("abrir este apunte reservado")) continue; if (vivo) setFalla("Este apunte es reservado: confirma que eres tú para verlo."); return; }
                setFalla(d.error ?? "No se pudo abrir."); return;
            }
        })().catch(() => { if (vivo) setFalla("Sin conexión: no se pudo abrir."); });
        return () => { vivo = false; };
    }, [p.id, vez]);
    if (!a) return (
        <section className="ap-hoja" aria-label="Apunte">
            <div className="ap-barra"><button type="button" className="ap-boton ap-volver" onClick={p.alCerrar}><ArrowLeft size={17} aria-hidden="true" />Volver</button></div>
            <p className="ap-aviso" role="status">{falla || "Abriendo…"} {falla ? <button type="button" className="ap-boton" onClick={() => { setFalla(""); setVez((n) => n + 1); }}>Reintentar</button> : null}</p>
        </section>
    );
    return <Hoja key={`${a.id}-${vez}`} {...p} inicial={a} alRecargar={() => { setA(null); setVez((n) => n + 1); }} />;
}

function Hoja({ inicial, clientes, conocidas, escribir, alCerrar, alCambiar, alBorrar, alRecargar }: Props & { inicial: ApunteEntero; alRecargar: () => void }) {
    const [a, setA] = useState(inicial), [editando, setEditando] = useState(escribir || !inicial.texto), [suelta, setSuelta] = useState(""), [viejas, setViejas] = useState<VersionApunte[] | null>(null);
    const { estado, cambiar, imponer, guardarYa } = useGuardado(inicial, (n) => { setA((v) => ({ ...v, reservado: n.reservado, updatedAt: n.updatedAt, revision: n.revision })); alCambiar(n); });
    const id = useId(), cuerpo = useRef<HTMLTextAreaElement>(null), dialogo = useRef<HTMLDialogElement>(null), panel = useRef<HTMLElement>(null);
    const poner = (c: Parameters<typeof cambiar>[0], ya = false) => { setA((v) => ({ ...v, ...c, cliente: c.clientId === undefined ? v.cliente : clientes.find((x) => x.id === c.clientId) ?? null })); cambiar(c, ya); };
    useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);

    const sumarEtiqueta = (t: string) => { const l = etiquetasLimpias([...a.etiquetas, ...t.split(/[\s,]+/)]); setSuelta(""); if (l.length !== a.etiquetas.length) poner({ etiquetas: l }, true); };
    async function verVersiones() {
        guardarYa();
        for (let i = 0; i < 2; i++) {
            const r = await fetch(`/api/admin/apuntes/${a.id}/versiones`, { credentials: "include" }).catch(() => null), d = await r?.json().catch(() => null) as { versiones?: VersionApunte[]; codigo?: string } | null;
            if (r?.ok && d?.versiones) { setViejas(d.versiones); dialogo.current?.showModal(); return; }
            if (d?.codigo === FALTA_IDENTIDAD && i === 0 && await pedirIdentidad("ver las versiones de este apunte")) continue;
            if (d?.codigo !== FALTA_IDENTIDAD) toast.error("No se pudieron traer las versiones."); return;
        }
    }
    async function reservar() {
        if (!a.reservado && !(await confirmar({ titulo: "¿Reservar este apunte?", detalle: "Su texto se guarda cifrado y para abrirlo hay que confirmar la identidad. El título, el enlace y las etiquetas siguen a la vista, para poder encontrarlo.", accion: "Reservar" }))) return;
        if (a.reservado && !(await pedirIdentidad("dejar de reservar este apunte"))) return;
        poner({ reservado: !a.reservado }, true);
    }
    async function borrar() {
        if (!(await confirmar({ titulo: `¿Borrar «${nombrar(a)}»?`, detalle: "Se borra también con sus versiones y no se puede deshacer. Si solo quieres sacarlo de la lista, archívalo.", accion: "Borrar", peligro: true }))) return;
        const r = await fetch(`/api/admin/apuntes/${a.id}`, { method: "DELETE", credentials: "include" }).catch(() => null); await r?.text();
        if (r?.ok || r?.status === 404) alBorrar(a.id); else toast.error("No se pudo borrar. Prueba de nuevo.");
    }
    const copiar = async () => { try { await navigator.clipboard.writeText(a.tipo === "ENLACE" && a.url ? a.url : a.texto); toast.success("Copiado"); } catch { toast.error("El navegador no dejó copiar."); } };

    return (
        <section ref={panel} tabIndex={-1} className="ap-hoja" aria-label={`Apunte: ${nombrar(a)}`}>
            <div className="ap-barra">
                <button type="button" className="ap-boton ap-volver" onClick={alCerrar}><ArrowLeft size={17} aria-hidden="true" />Volver</button>
                <Guardando estado={estado} />
                <button type="button" className="ap-boton" aria-pressed={a.fijado} onClick={() => poner({ fijado: !a.fijado }, true)}>{a.fijado ? <PinOff size={17} aria-hidden="true" /> : <Pin size={17} aria-hidden="true" />}{a.fijado ? "Soltar" : "Fijar"}</button>
                {a.texto || a.url ? <button type="button" className="ap-boton" onClick={() => void copiar()}><Copy size={17} aria-hidden="true" />Copiar</button> : null}
                <button type="button" className="ap-boton" onClick={() => { setEditando(!editando); if (!editando) requestAnimationFrame(() => cuerpo.current?.focus()); }}>{editando ? <Eye size={17} aria-hidden="true" /> : <PencilLine size={17} aria-hidden="true" />}{editando ? "Leer" : "Editar"}</button>
            </div>
            {estado.que === "cambio" ? (
                <div className="ap-aviso" role="alert"><p>Este apunte cambió en otra pestaña o equipo mientras lo editabas.</p><button type="button" className="ap-boton" onClick={alRecargar}>Ver el otro</button><button type="button" className="ap-boton" onClick={imponer}>Quedarme con este</button></div>
            ) : null}

            <label className="sr-only" htmlFor={`${id}-t`}>Título</label>
            <input id={`${id}-t`} className="ap-titulo" value={a.titulo} maxLength={TOPES.titulo} placeholder="Sin título" autoComplete="off" onChange={(e) => poner({ titulo: e.target.value })} />
            {a.url ? <p className="ap-url"><a href={a.url} target="_blank" rel="noopener noreferrer">{a.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}<ExternalLink size={14} aria-label="(se abre en otra pestaña)" /></a></p> : null}

            {editando ? (
                <>
                    <label className="sr-only" htmlFor={`${id}-x`}>Texto</label>
                    <textarea ref={cuerpo} id={`${id}-x`} className="ap-texto" data-codigo={a.tipo === "CODIGO" ? "" : undefined} value={a.texto} maxLength={TOPES.texto} placeholder="Escribe aquí. Una línea que parte con - [ ] es una tarea." spellCheck={a.tipo !== "CODIGO"} onChange={(e) => poner({ texto: e.target.value })} />
                </>
            ) : <Lectura texto={a.texto} codigo={a.tipo === "CODIGO"} alMarcar={(linea, hecha) => poner({ texto: marcarTarea(a.texto, linea, hecha) }, true)} />}

            <div className="ap-datos">
                <div className="ap-etiquetas">
                    <label htmlFor={`${id}-e`}>Etiquetas</label>
                    <ul>{a.etiquetas.map((e) => <li key={e}>#{e}<button type="button" onClick={() => poner({ etiquetas: a.etiquetas.filter((x) => x !== e) }, true)} aria-label={`Quitar la etiqueta ${e}`}><X size={14} aria-hidden="true" /></button></li>)}</ul>
                    <input id={`${id}-e`} value={suelta} list={`${id}-l`} placeholder="Agregar" autoComplete="off" onChange={(e) => setSuelta(e.target.value)} onBlur={() => { if (suelta.trim()) sumarEtiqueta(suelta); }}
                        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === ",") && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) { e.preventDefault(); if (suelta.trim()) sumarEtiqueta(suelta); } }} />
                    <datalist id={`${id}-l`}>{conocidas.filter((c) => !a.etiquetas.includes(c)).map((c) => <option key={c} value={c} />)}</datalist>
                </div>
                {clientes.length ? <label>Cliente<select value={a.cliente?.id ?? ""} onChange={(e) => poner({ clientId: e.target.value || null }, true)}><option value="">Ninguno</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label> : null}
                <label>Es<select value={a.tipo} onChange={(e) => poner({ tipo: e.target.value as ApunteEntero["tipo"] }, true)}><option value="NOTA">Una nota</option>{a.url ? <option value="ENLACE">Un enlace</option> : null}<option value="CODIGO">Código o un comando</option></select></label>
            </div>
            <div className="ap-mas">
                <button type="button" className="ap-boton" onClick={() => void reservar()}>{a.reservado ? <LockOpen size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}{a.reservado ? "Dejar de reservar" : "Reservar"}</button>
                <button type="button" className="ap-boton" onClick={() => void verVersiones()}><History size={17} aria-hidden="true" />Versiones</button>
                <button type="button" className="ap-boton" onClick={() => poner({ archivado: !a.archivado }, true)}>{a.archivado ? <ArchiveRestore size={17} aria-hidden="true" /> : <Archive size={17} aria-hidden="true" />}{a.archivado ? "Sacar del archivo" : "Archivar"}</button>
                <button type="button" className="ap-boton ap-peligro" onClick={() => void borrar()}><Trash2 size={17} aria-hidden="true" />Borrar</button>
                <p>Creado el {cuando.format(new Date(a.createdAt))}</p>
            </div>

            <dialog ref={dialogo} className="ad-dialogo ap-versiones" aria-labelledby={`${id}-v`} {...{ closedby: "any" }}>
                <header><h2 id={`${id}-v`}>Versiones anteriores</h2><button type="button" className="ad-icono" onClick={() => dialogo.current?.close()} aria-label="Cerrar"><X size={18} aria-hidden="true" /></button></header>
                {viejas?.length ? <ul>{viejas.map((v) => (
                    <li key={v.id}>
                        <details><summary><b>{cuando.format(new Date(v.createdAt))}</b><span>{v.titulo || v.texto.slice(0, 60) || "Vacío"}</span></summary><pre>{v.texto || "Sin texto."}</pre>
                            <button type="button" className="ap-boton" onClick={() => { poner({ titulo: v.titulo, texto: v.texto, conservar: true }, true); dialogo.current?.close(); toast.success("Volviste a esa versión", { description: "La de antes quedó entre las versiones." }); }}>Volver a esta</button></details>
                    </li>
                ))}</ul> : <p>Todavía no hay. Se guarda una cuando cambias el texto, a lo más cada diez minutos, y quedan las últimas veinte.</p>}
            </dialog>
        </section>
    );
}

function Guardando({ estado: e }: { estado: Estado }) {
    const t = e.que === "al-dia" ? "Guardado" : e.que === "error" ? e.error : e.que === "sin-red" ? "Sin conexión: se guarda al volver" : e.que === "cambio" ? "Sin guardar" : "Guardando…";
    return <p className="ap-estado" role="status" data-mal={["error", "sin-red", "cambio"].includes(e.que) ? "" : undefined}>{t}</p>;
}

/** El texto para leer: los enlaces se abren y las tareas se marcan con un toque. Todo va como texto, nunca como HTML. */
function Lectura({ texto, codigo, alMarcar }: { texto: string; codigo: boolean; alMarcar: (linea: number, hecha: boolean) => void }) {
    if (!texto) return <p className="ap-lectura ap-nada">Sin texto.</p>;
    if (codigo) return <pre className="ap-lectura" data-codigo="" tabIndex={0}>{texto}</pre>;
    const de = new Map(tareas(texto).map((t) => [t.linea, t]));
    return (
        <div className="ap-lectura">
            {texto.split("\n").map((l, i) => {
                const t = de.get(i), partes = trozos(t ? t.texto : l).map((x, k) => (x.que === "enlace" ? <a key={k} href={x.href} target="_blank" rel="noopener noreferrer">{x.v}</a> : x.v));
                return t ? <label key={i} className="ap-tarea"><input type="checkbox" checked={t.hecha} onChange={(e) => alMarcar(i, e.target.checked)} /><span>{partes}</span></label> : <p key={i}>{l ? partes : <br />}</p>;
            })}
        </div>
    );
}
