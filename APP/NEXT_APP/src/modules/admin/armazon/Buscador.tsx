"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { ExternalLink, Keyboard, LogOut, NotebookPen, Search, SunMoon, type LucideIcon } from "lucide-react";
import { cambiarTema } from "@/modules/esqueleto/tema";
import { anotar } from "@/modules/admin/apuntes/eventos";
import { TIPOS } from "@/modules/admin/buscar/consulta";
import { ICONOS } from "@/modules/admin/buscar/iconos";
import type { Encontrado, Hallazgo } from "@/modules/admin/buscar/motor";
import { Resaltado } from "@/modules/admin/buscar/Resaltado";
import type { Accion, Destino } from "./navegacion";
import { filtrar } from "./paleta";

/** Una fila del buscador: lleva a una parte o hace algo. */
interface Fila { clave: string; nombre: string; detalle?: string; icono: LucideIcon; pista?: string; tambien?: string; href?: string; externo?: boolean; hacer?: () => void }
interface Grupo { nombre: string; filas: Fila[] }


/**
 * El buscador del panel (Ctrl/⌘ K o «/»): secciones y acciones al momento, y los datos propios desde el servidor.
 * Con el campo vacío ofrece lo último que se visitó y lo que se puede hacer. Todo se maneja con las flechas y Enter.
 */
export function Buscador({ refDialogo, destinos, acciones, recientes, atajos, alVerAtajos }: {
    refDialogo: React.RefObject<HTMLDialogElement | null>; destinos: Destino[]; acciones: Accion[]; recientes: string[]; atajos: boolean; alVerAtajos: () => void;
}) {
    const router = useRouter();
    const [consulta, setConsulta] = useState("");
    const [datos, setDatos] = useState<{ de: string; lista: Hallazgo[]; dicho?: string[]; palabras?: string[]; como?: Encontrado["como"]; fallo?: boolean }>({ de: "", lista: [] });
    const [marcado, setMarcado] = useState(0);
    const campo = useRef<HTMLInputElement>(null), lista = useRef<HTMLDivElement>(null);
    const q = consulta.trim(), pide = destinos.length > 0 && q.length >= 2;

    useEffect(() => {
        const d = refDialogo.current; if (!d) return;
        // «toggle» llega después de showModal(): si al abrir se vaciara el campo, se borraría lo que ya se alcanzó a escribir.
        // Por eso se limpia al cerrar, y al abrir solo se asegura el foco.
        const alCambiar = (e: Event) => {
            if ((e as ToggleEvent).newState === "open") campo.current?.focus();
            else { setConsulta(""); setDatos({ de: "", lista: [] }); setMarcado(0); }
        };
        d.addEventListener("toggle", alCambiar);
        return () => d.removeEventListener("toggle", alCambiar);
    }, [refDialogo]);

    useEffect(() => {
        if (!pide) return;
        const corte = new AbortController();
        const id = setTimeout(async () => {
            try {
                const r = await fetch(`/api/admin/buscar?q=${encodeURIComponent(q)}`, { signal: corte.signal, credentials: "include" });
                const { resultados, dicho, palabras, como } = await r.json() as { resultados?: Hallazgo[]; dicho?: string[]; palabras?: string[]; como?: Encontrado["como"] };
                setDatos({ de: q, lista: resultados ?? [], dicho, palabras, como, fallo: !r.ok });
            } catch { if (!corte.signal.aborted) setDatos({ de: q, lista: [], fallo: true }); }
        }, 220);
        return () => { clearTimeout(id); corte.abort(); };
    }, [q, pide]);

    const grupos = useMemo<Grupo[]>(() => {
        const seccion = (d: Destino): Fila => ({ clave: d.href, nombre: d.nombre, icono: d.icono, tambien: d.tambien, href: d.href, externo: d.externo, pista: d.externo ? "otra pestaña" : atajos && d.tecla ? `g ${d.tecla}` : undefined });
        const haceres: Fila[] = [
            ...acciones.map((a): Fila => ({ clave: `a-${a.href}`, nombre: a.nombre, icono: a.icono, tambien: a.tambien, pista: atajos ? a.tecla : undefined, ...(a.aqui ? { hacer: () => anotar() } : { href: a.href }) })),
            { clave: "tema", nombre: "Cambiar entre claro y oscuro", icono: SunMoon, tambien: "tema apariencia modo noche día", hacer: () => cambiarTema() },
            { clave: "sitio", nombre: "Ver el sitio", icono: ExternalLink, tambien: "abrir página pública devnico", href: "/", externo: true, pista: "otra pestaña" },
            { clave: "atajos", nombre: "Atajos de teclado", icono: Keyboard, tambien: "ayuda teclas", hacer: alVerAtajos, pista: atajos ? "?" : undefined },
            { clave: "salir", nombre: "Cerrar sesión", icono: LogOut, tambien: "salir desconectar logout", hacer: () => void signOut({ callbackUrl: "/" }) },
        ];
        const secciones = destinos.map(seccion);
        if (!q) {
            const ultimas = recientes.flatMap((h) => secciones.filter((s) => s.href === h)).slice(0, 4).map((s) => ({ ...s, clave: `r-${s.clave}` }));
            return [{ nombre: "Recientes", filas: ultimas }, { nombre: "Acciones", filas: haceres }, { nombre: "Secciones", filas: secciones }].filter((g) => g.filas.length);
        }
        // El grupo con el mejor resultado va primero: «nueva prop» parte por la acción; «prop», por la sección.
        const propios = [{ nombre: "Secciones", hay: filtrar(secciones, q) }, { nombre: "Acciones", hay: filtrar(haceres, q) }].filter((g) => g.hay.length).sort((a, b) => a.hay[0]!.puntos - b.hay[0]!.puntos);
        const remotos = new Map<string, Fila[]>();
        if (datos.de && q.startsWith(datos.de)) for (const [i, h] of datos.lista.entries()) {
            const grupo = TIPOS[h.tipo], monto = h.monto !== null ? `$${Math.round(h.monto).toLocaleString("es-CL")}` : null;
            remotos.set(grupo, [...(remotos.get(grupo) ?? []), { clave: `d-${i}`, nombre: h.nombre, detalle: h.trozo ?? ([monto, h.detalle].filter(Boolean).join(", ") || undefined), icono: ICONOS[h.tipo], href: h.href }]);
        }
        // Lo escrito siempre sirve para algo: verlo con filtros en su página o guardarlo tal cual.
        const conEsto: Fila[] = [
            ...(pide ? [{ clave: "ver-todo", nombre: `Ver todo lo de «${q}»`, icono: Search, href: `/admin/buscar?q=${encodeURIComponent(q)}` }] : []),
            ...(acciones.some((a) => a.aqui === "anotar") ? [{ clave: "guardar-esto", nombre: `Anotar «${q}»`, icono: NotebookPen, hacer: () => anotar({ texto: q }) }] : []),
        ];
        return [...propios.map((g) => ({ nombre: g.nombre, filas: g.hay.map((x) => x.item) })), ...[...remotos].map(([nombre, filas]) => ({ nombre, filas })), ...(conEsto.length ? [{ nombre: "Con lo escrito", filas: conEsto }] : [])];
    }, [q, pide, destinos, acciones, recientes, datos, atajos, alVerAtajos]);

    const filas = grupos.flatMap((g) => g.filas), aqui = Math.min(marcado, Math.max(0, filas.length - 1));
    const buscando = pide && datos.de !== q, fallo = pide && datos.de === q && datos.fallo;
    const mover = (a: number) => { setMarcado(a); requestAnimationFrame(() => lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" })); };
    const ir = (f: Fila | undefined) => {
        if (!f) return;
        refDialogo.current?.close();
        if (f.hacer) f.hacer(); else if (f.externo) window.open(f.href, "_blank", "noopener"); else router.push(f.href!);
    };

    return (
        <dialog ref={refDialogo} className="ad-dialogo" aria-label="Buscar en el panel" {...{ closedby: "any" }}>
            <label className="ad-dialogo-campo">
                <Search size={18} aria-hidden="true" />
                <input ref={campo} type="search" value={consulta} placeholder="Buscar o hacer algo" aria-label="Buscar" autoComplete="off" spellCheck={false}
                    role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="ad-resultados" aria-activedescendant={filas.length ? `ad-r-${aqui}` : undefined}
                    onChange={(e) => { setConsulta(e.target.value); setMarcado(0); lista.current?.scrollTo({ top: 0 }); }}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") { e.preventDefault(); mover((aqui + 1) % Math.max(1, filas.length)); }
                        else if (e.key === "ArrowUp") { e.preventDefault(); mover((aqui - 1 + filas.length) % Math.max(1, filas.length)); }
                        // Con un teclado que compone (acentos, japonés), el primer Enter confirma lo escrito: no elige.
                        else if (e.key === "Enter") { e.preventDefault(); if (!e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) ir(filas[aqui]); }
                        else if (e.key === "Escape") { e.preventDefault(); refDialogo.current?.close(); }
                    }} />
                <kbd>esc</kbd>
            </label>
            <div ref={lista} id="ad-resultados" role="listbox" aria-label="Resultados" className="ad-resultados" aria-busy={buscando || undefined}>
                {grupos.map((g, j) => {
                    const desde = grupos.slice(0, j).reduce((n, x) => n + x.filas.length, 0);
                    return (
                        <div key={g.nombre} role="group" aria-label={g.nombre}>
                            <p aria-hidden="true">{g.nombre}</p>
                            {g.filas.map((f, k) => {
                                const i = desde + k, I = f.icono;
                                return (
                                    <div key={f.clave} id={`ad-r-${i}`} role="option" aria-selected={i === aqui} className="ad-fila" onMouseMove={() => { if (i !== aqui) setMarcado(i); }} onClick={() => ir(f)}>
                                        <I size={18} aria-hidden="true" />
                                        <span>{f.clave.startsWith("d-") ? <Resaltado texto={f.nombre} palabras={datos.palabras ?? []} /> : f.nombre}{f.detalle ? <small><Resaltado texto={f.detalle} palabras={datos.palabras ?? []} /></small> : null}</span>
                                        {f.pista ? <em aria-hidden="true">{f.pista}</em> : null}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
            <p className="ad-pie" role="status">
                {buscando ? "Buscando en tus datos…" : fallo ? "No se pudo buscar en tus datos: revisa la conexión y escribe de nuevo." : pide && datos.de === q ? <>{datos.lista.length ? (datos.como === "parecido" ? "Nada tal cual: esto se le parece." : datos.como === "alguna" ? "Nada con todo eso junto: esto tiene una parte." : `${datos.lista.length} en tus datos`) : "Nada en tus datos con eso."}{datos.dicho?.length ? ` Se entendió: ${datos.dicho.join(", ")}.` : ""}</> : "Un cliente, un folio, una sección o «pagos de noviembre»."}
            </p>
        </dialog>
    );
}
