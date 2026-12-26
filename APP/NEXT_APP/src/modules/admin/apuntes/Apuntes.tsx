"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Code, Download, Link2, Lock, NotebookPen, Pin, Search } from "lucide-react";
import { toast } from "sonner";
import { pedirIdentidad } from "@/modules/admin/confirmar/identidad";
import { sinTildes } from "@/modules/admin/buscar/consulta";
import { Resaltado } from "@/modules/admin/buscar/Resaltado";
import { Captura } from "./Captura";
import type { ApunteEntero, ApunteFila } from "./datos.server";
import { Editor } from "./Editor";
import { alHaberNuevo } from "./eventos";
import { nombrar } from "./texto";
import "./apuntes.css";

const ICONO = { NOTA: NotebookPen, ENLACE: Link2, CODIGO: Code } as const;
const corta = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" }), conAno = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Santiago" });
const fecha = (iso: string) => (iso.slice(0, 4) === String(new Date().getFullYear()) ? corta : conAno).format(new Date(iso));
const ordenar = (l: ApunteFila[]) => [...l].sort((a, b) => Number(b.fijado) - Number(a.fijado) || b.updatedAt.localeCompare(a.updatedAt));

export function Apuntes({ iniciales, clientes, traido, oferta }: { oferta?: string | null; iniciales: ApunteFila[]; clientes: { id: string; name: string }[]; /** Lo que otra app compartió con el panel: llena la caja, no guarda nada. */ traido: string }) {
    const params = useSearchParams(), router = useRouter(), ver = params.get("ver");
    const [cambios, setCambios] = useState<Map<string, ApunteFila | null>>(new Map()), [nuevo, setNuevo] = useState<string | null>(null);
    const [q, setQ] = useState(""), [et, setEt] = useState<string | null>(null), [archivo, setArchivo] = useState(false), [hallados, setHallados] = useState<{ de: string; calzan: Map<string, string | undefined>; palabras: string[] }>({ de: "", calzan: new Map(), palabras: [] });

    // Lo que trajo el servidor, con lo que cambió aquí encima (hasta que el servidor mande algo más nuevo).
    const todos = useMemo(() => {
        const m = new Map(iniciales.map((a) => [a.id, a]));
        for (const [id, c] of cambios) if (c === null) m.delete(id); else if (!m.has(id) || m.get(id)!.updatedAt <= c.updatedAt) m.set(id, c);
        return ordenar([...m.values()]);
    }, [iniciales, cambios]);
    const poner = useCallback((id: string, f: ApunteFila | null) => setCambios((m) => new Map(m).set(id, f)), []);
    useEffect(() => alHaberNuevo(() => router.refresh()), [router]);

    const t = q.trim();
    useEffect(() => {
        if (t.length < 2) return;
        const corte = new AbortController(), id = setTimeout(async () => {
            try {
                const r = await fetch(`/api/admin/apuntes?q=${encodeURIComponent(t)}`, { signal: corte.signal, credentials: "include" }), d = await r.json() as { calzan?: { id: string; trozo?: string }[]; palabras?: string[] };
                if (r.ok) setHallados({ de: t, calzan: new Map(d.calzan?.map((c) => [c.id, c.trozo])), palabras: d.palabras ?? [] });
            } catch { /* queda lo que se filtra aquí */ }
        }, 220);
        return () => { clearTimeout(id); corte.abort(); };
    }, [t]);

    const vivos = todos.filter((a) => a.archivado === archivo), etiquetas = useMemo(() => {
        const n = new Map<string, number>(); for (const a of todos) if (a.archivado === archivo) for (const e of a.etiquetas) n.set(e, (n.get(e) ?? 0) + 1);
        return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
    }, [todos, archivo]);
    // Al momento, por lo que ya está en la página; al llegar el servidor, también por dentro del texto.
    const palabras = hallados.de === t ? hallados.palabras : sinTildes(t).split(/\s+/).filter(Boolean);
    const lista = vivos.filter((a) => (!et || a.etiquetas.includes(et)) && (t.length < 2 || (hallados.de === t ? hallados.calzan.has(a.id) : palabras.every((p) => sinTildes(`${a.titulo} ${a.extracto} ${a.url ?? ""} #${a.etiquetas.join(" #")} ${a.cliente?.name ?? ""}`).includes(p)))));
    const archivados = todos.filter((a) => a.archivado).length;

    // La dirección dice qué está abierto: atrás lo cierra y el enlace se puede guardar.
    const abrir = (id: string | null) => { const u = id ? `/admin/apuntes?ver=${id}` : "/admin/apuntes"; if (id && ver) history.replaceState(null, "", u); else history.pushState(null, "", u); };
    async function guardado(a: ApunteEntero) {
        poner(a.id, a); setArchivo(false); setQ(""); setEt(null);
        if (traido) history.replaceState(null, "", "/admin/apuntes");
        toast.success("Guardado", { description: nombrar(a), action: { label: "Abrir", onClick: () => { setNuevo(a.id); abrir(a.id); } } });
        if (a.tipo !== "ENLACE" || a.titulo) return;
        const r = await fetch(`/api/admin/apuntes/${a.id}/pagina`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null), d = await r?.json().catch(() => null) as { apunte?: ApunteFila } | null;
        if (d?.apunte) poner(a.id, d.apunte);
    }
    async function bajar() {
        if (!(await pedirIdentidad("bajar todos tus apuntes"))) return;
        const r = await fetch("/api/admin/apuntes/bajar", { credentials: "include" }).catch(() => null); if (!r?.ok) { toast.error("No se pudieron bajar."); return; }
        const u = URL.createObjectURL(await r.blob()), l = Object.assign(document.createElement("a"), { href: u, download: /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "apuntes.md" });
        l.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
    }

    return (
        <div className="ap" data-abierto={ver ? "" : undefined}>
            <header className="ap-cab"><h1 className="ad-titulo">Apuntes</h1>{todos.length ? <button type="button" className="ap-boton" onClick={() => void bajar()}><Download size={17} aria-hidden="true" />Bajar todos</button> : null}</header>
            <div className="ap-lado">
                <Captura inicial={traido} foco={Boolean(traido)} alGuardar={(a) => void guardado(a)} />
                {oferta ? <p className="ap-oferta">Trae el enlace de una oferta de trabajo. <a href={`/admin/jobs/search?importar=${encodeURIComponent(oferta)}`}>Importarla en Postulaciones</a></p> : null}
                {todos.length ? (
                    <div className="ap-filtros">
                        <label className="ap-buscar"><Search size={17} aria-hidden="true" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en tus apuntes" aria-label="Buscar en tus apuntes" autoComplete="off" /></label>
                        {etiquetas.length || archivados ? <div className="ap-chips" role="group" aria-label="Filtrar">
                            {etiquetas.slice(0, 14).map(([e, n]) => <button key={e} type="button" aria-pressed={et === e} onClick={() => setEt(et === e ? null : e)}>#{e} <small>{n}</small></button>)}
                            {archivados || archivo ? <button type="button" aria-pressed={archivo} onClick={() => { setArchivo(!archivo); setEt(null); }}>Archivados <small>{archivados}</small></button> : null}
                        </div> : null}
                    </div>
                ) : null}
                {lista.length ? (
                    <ul className="ap-lista">
                        {lista.map((a) => {
                            const I = ICONO[a.tipo], trozo = hallados.de === t ? hallados.calzan.get(a.id) : undefined, resto = trozo ?? (a.reservado ? "Reservado" : a.titulo ? a.extracto : ""), marcar = t.length >= 2 ? palabras : [];
                            return (
                                <li key={a.id}>
                                    <a href={`/admin/apuntes?ver=${a.id}`} aria-current={ver === a.id || undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); setNuevo(null); abrir(a.id); }}>
                                        {a.reservado ? <Lock size={17} aria-hidden="true" /> : <I size={17} aria-hidden="true" />}
                                        <b><Resaltado texto={nombrar({ titulo: a.titulo, texto: a.extracto, url: a.url })} palabras={marcar} /></b>
                                        <time dateTime={a.updatedAt}>{a.fijado ? <Pin size={13} aria-label="Fijado" /> : null}{fecha(a.updatedAt)}</time>
                                        {resto ? <span><Resaltado texto={resto} palabras={marcar} /></span> : null}
                                        {a.etiquetas.length || a.cliente ? <small>{[a.cliente?.name, ...a.etiquetas.map((e) => `#${e}`)].filter(Boolean).join("  ")}</small> : null}
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                ) : <p className="ap-vacio" role="status">{t || et ? "Ningún apunte calza con eso." : archivo ? "No hay apuntes archivados." : "Aquí queda lo que anotes: ideas, enlaces, comandos, acuerdos con un cliente. También puedes anotar desde cualquier parte del panel con la tecla N."}</p>}
            </div>
            <div className="ap-frente">
                {ver ? <Editor key={ver} id={ver} clientes={clientes} conocidas={etiquetas.map(([e]) => e)} escribir={nuevo === ver} alCerrar={() => abrir(null)} alCambiar={(a) => poner(a.id, a)} alBorrar={(id) => { poner(id, null); abrir(null); toast.success("Apunte borrado"); }} />
                    : todos.length ? <p className="ap-vacio ap-elige">Elige un apunte para leerlo o cambiarlo.</p> : null}
            </div>
        </div>
    );
}
