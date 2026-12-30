"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { signOut } from "next-auth/react";
import { ArrowUpRight, ChevronDown, LogOut, Menu, Moon, NotebookPen, Search, Sun, X } from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { cambiarTema } from "@/modules/esqueleto/tema";
import { useAtajo } from "@/hooks/useAtajo";
import { Anotar } from "@/modules/admin/apuntes/Anotar";
import { anotar } from "@/modules/admin/apuntes/eventos";
import { NotificationButton } from "@/modules/admin/components/NotificationPanel";
import { ACCIONES, GRUPOS, INICIO, EN_CELULAR, activo, cookiePlegados, migas, puede, type Destino } from "./navegacion";
import { useMigaDe } from "./miga";
import { anotarReciente, guarda, leerRecientes, leerTecla } from "./paleta";
import { AppPanel, InstalarPanel } from "./AppPanel";
import { Buscador } from "./Buscador";
import { Atajos } from "./Atajos";
import { yaEsDelPanel } from "@/modules/medidas/propio";
import "./armazon.css";

const RETORNO_2FA = "admin-mfa-return-to";
const ROL: Partial<Record<Role, string>> = { SUPERADMIN: "superadmin", ADMIN: "admin", MODERATOR: "moderador" };
const SIN_ATAJOS = "panel:sin-atajos";
/** Donde una tecla suelta es para escribir, no un atajo. */
const ESCRIBE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"]';

const SIN_NADA: never[] = [];

export interface Conteos { propuestas?: number; mensajes?: number }
interface Usuario { id: string; name: string | null; email: string; role: Role; mfaEnabled?: boolean }

/**
 * El armazón del panel con el lenguaje del sitio, sin partículas (es una herramienta de trabajo).
 * Riel con las secciones agrupadas, barra con migas, buscador (Ctrl/⌘ K), atajos de teclado (?), avisos, tema y salida.
 * En celular: barra inferior con lo más usado y «Más» con el resto.
 * Si el panel exige los dos pasos y la cuenta no los tiene, todo queda bloqueado y se va a Mi perfil.
 */
export function Armazon({ user, permisos, conteos = {}, plegados: alPartir, bloqueado, children }: { user: Usuario; permisos: string[]; conteos?: Conteos; plegados: string[]; bloqueado: boolean; children: ReactNode }) {
    const ruta = usePathname() || "/admin";
    const router = useRouter();
    const atajo = useAtajo("K");
    const miga = useMigaDe(ruta), rastro = migas(ruta);
    if (miga && rastro.length) rastro[rastro.length - 1]!.nombre = miga;
    const falta2fa = bloqueado && ruta !== "/admin/profile";

    // Algunos modales se montan en <body> con createPortal: con la clase en el body también toman el tema del panel.
    useEffect(() => { yaEsDelPanel(); document.body.classList.add("panel"); return () => document.body.classList.remove("panel"); }, []);

    useEffect(() => {
        if (!falta2fa) return;
        if (ruta.startsWith("/admin")) { try { sessionStorage.setItem(RETORNO_2FA, ruta); } catch { /* sin almacenamiento */ } }
        router.replace("/admin/profile");
    }, [falta2fa, ruta, router]);

    const grupos = useMemo(() => GRUPOS.map((g) => ({ ...g, destinos: g.destinos.filter((d) => puede(d, permisos, user.role)) })).filter((g) => g.destinos.length), [permisos, user.role]);
    const conInicio = puede(INICIO, permisos, user.role);
    const todos = useMemo(() => [...(conInicio ? [INICIO] : []), ...grupos.flatMap((g) => g.destinos)], [conInicio, grupos]);
    const celular = useMemo(() => EN_CELULAR.map((h) => todos.find((d) => d.href === h)).filter((d): d is Destino => Boolean(d)).slice(0, 4), [todos]);

    const [plegados, setPlegados] = useState(alPartir);
    const plegar = (g: string) => { const l = plegados.includes(g) ? plegados.filter((x) => x !== g) : [...plegados, g]; setPlegados(l); document.cookie = cookiePlegados(l); };

    const acciones = useMemo(() => ACCIONES.filter((a) => permisos.includes(a.permiso)), [permisos]);

    const anota = !bloqueado && permisos.includes("notes.own");
    const buscador = useRef<HTMLDialogElement>(null), mas = useRef<HTMLDialogElement>(null), ayuda = useRef<HTMLDialogElement>(null);
    const [recientes, setRecientes] = useState<string[]>([]), [atajos, setAtajos] = useState(true);
    const abrirBuscador = useCallback(() => { const d = buscador.current; if (d && !d.open) { mas.current?.close(); d.showModal(); } }, []);
    const abrirAyuda = useCallback(() => { const d = ayuda.current; if (d && !d.open) d.showModal(); }, []);
    useEffect(() => { const id = requestAnimationFrame(() => setAtajos(!guarda()?.getItem(SIN_ATAJOS))); return () => cancelAnimationFrame(id); }, []);
    const cambiarAtajos = (v: boolean) => { setAtajos(v); const a = guarda(); try { if (v) a?.removeItem(SIN_ATAJOS); else a?.setItem(SIN_ATAJOS, "1"); } catch { /* vale para esta visita */ } };
    // Cuándo se apretó «g»: la letra de la sección tiene que venir en seguida. Va aparte del efecto: si la página termina de cargar entre las dos teclas, no se olvida.
    const conG = useRef(0);
    useEffect(() => {
        const tecla = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirBuscador(); return; }
            if (!atajos || bloqueado || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented || e.repeat || e.key === "Shift") return;
            if ((e.target as Element | null)?.closest?.(ESCRIBE) || document.querySelector('dialog[open], [aria-modal="true"]')) return;
            const p = leerTecla(e.key, Date.now() - conG.current < 1200, todos); conG.current = 0;
            if (!p) return;
            if (p.que === "espera") { conG.current = Date.now(); return; }
            e.preventDefault();
            if (p.que === "ir") router.push(p.href); else if (p.que === "buscar") abrirBuscador(); else if (p.que === "ayuda") abrirAyuda(); else if (anota) anotar();
        };
        addEventListener("keydown", tecla);
        return () => removeEventListener("keydown", tecla);
    }, [abrirBuscador, abrirAyuda, anota, atajos, bloqueado, todos, router]);
    // Al cambiar de página se cierra lo que esté abierto, y la sección queda entre las recientes.
    useEffect(() => {
        buscador.current?.close(); mas.current?.close(); ayuda.current?.close();
        const d = todos.find((x) => !x.externo && activo(x.href, ruta)), a = guarda();
        const id = requestAnimationFrame(() => setRecientes((d ? anotarReciente(a, d.href) : leerRecientes(a)).filter((h) => h !== d?.href)));
        return () => cancelAnimationFrame(id);
    }, [ruta, todos]);

    if (falta2fa) {
        return (
            <div className="ad ad-espera" role="status">
                <p>Redirigiendo a tu perfil: el panel queda cerrado hasta que actives la verificación en dos pasos.</p>
            </div>
        );
    }

    // En celular («Más») todo va abierto; en el riel, un grupo plegado sigue mostrando la sección en la que se está.
    const lista = (alElegir?: () => void) => (
        <>
            {conInicio ? <Enlace d={INICIO} ruta={ruta} bloqueado={bloqueado} alElegir={alElegir} /> : null}
            {grupos.map((g) => {
                const cerrado = !alElegir && plegados.includes(g.nombre), id = `ad-grupo-${GRUPOS.findIndex((x) => x.nombre === g.nombre)}`;
                const n = cerrado ? g.destinos.reduce((s, d) => s + (d.contador ? conteos[d.contador] ?? 0 : 0), 0) : 0;
                return (
                <div key={g.nombre} className="ad-grupo" role="group" aria-label={g.nombre} id={alElegir ? undefined : id}>
                    {alElegir ? <p aria-hidden="true">{g.nombre}</p> : (
                        <button type="button" className="ad-plegar" aria-expanded={!cerrado} aria-controls={id} onClick={() => plegar(g.nombre)}>
                            {g.nombre}{n ? <small aria-label={`${n} pendientes`}>{n}</small> : null}<ChevronDown size={15} aria-hidden="true" />
                        </button>
                    )}
                    {g.destinos.filter((d) => !cerrado || activo(d.href, ruta)).map((d) => <Enlace key={d.href} d={d} ruta={ruta} bloqueado={bloqueado} n={d.contador ? conteos[d.contador] : undefined} alElegir={alElegir} />)}
                </div>
                );
            })}
        </>
    );
    const aqui = rastro[rastro.length - 1]?.nombre ?? "Panel";

    return (
        <div className="ad panel">
            <aside className="ad-riel" aria-label="Secciones del panel">
                <Link className="ad-marca" translate="no" href="/admin"><span>devnico<b>.</b>cl</span><small>panel</small></Link>
                <nav className="ad-nav" aria-label="Secciones">{lista()}</nav>
                <InstalarPanel />
                <Yo user={user} bloqueado={bloqueado} />
            </aside>

            <div className="ad-cuerpo">
                <header className="ad-barra">
                    <nav className="ad-migas" aria-label="Estás en">
                        <ol>{rastro.map((m, i) => <li key={m.href}>{i === rastro.length - 1 ? <span aria-current="page">{m.nombre}</span> : <Link href={m.href}>{m.nombre}</Link>}</li>)}</ol>
                    </nav>
                    <p className="ad-aqui">{aqui}</p>
                    <button type="button" className="ad-buscar" onClick={abrirBuscador} aria-haspopup="dialog" aria-label="Buscar en el panel">
                        <Search size={17} aria-hidden="true" /><span>Buscar o hacer algo</span><kbd>{atajo}</kbd>
                    </button>
                    {anota ? <button type="button" className="ad-icono" onClick={() => anotar()} aria-haspopup="dialog" aria-label="Anotar algo" title={atajos ? "Anotar algo (N)" : "Anotar algo"}><NotebookPen size={18} aria-hidden="true" /></button> : null}
                    <div className="ad-avisos"><NotificationButton /></div>
                    <a className="ad-icono ad-solo-ancho" href="/" target="_blank" rel="noopener" aria-label="Ver el sitio (nueva pestaña)" title="Ver el sitio"><ArrowUpRight size={18} aria-hidden="true" /></a>
                    <button type="button" className="ad-icono" onClick={() => signOut({ callbackUrl: matchMedia("(display-mode: standalone)").matches ? "/acceso" : "/" })} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={18} aria-hidden="true" /></button>
                </header>

                <AppPanel pendientes={(conteos.mensajes ?? 0) + (conteos.propuestas ?? 0)} />
                <main id="main-content" className="ad-contenido">{children}</main>
            </div>

            <nav className="ad-abajo" aria-label="Lo más usado">
                {celular.map((d) => {
                    const I = d.icono, n = d.contador ? conteos[d.contador] : undefined;
                    return (
                        <Link key={d.href} href={d.href} aria-current={activo(d.href, ruta) ? "page" : undefined}>
                            <I size={20} aria-hidden="true" />{d.nombre}{n ? <small aria-label={`${n} pendientes`}>{n}</small> : null}
                        </Link>
                    );
                })}
                <button type="button" onClick={() => mas.current?.showModal()} aria-haspopup="dialog"><Menu size={20} aria-hidden="true" />Más</button>
            </nav>

            {/* closedby="any": se cierra con Escape o tocando fuera (React aún no tipa el atributo). */}
            <dialog ref={mas} className="ad-mas" aria-label="Todas las secciones" {...{ closedby: "any" }}>
                <div className="ad-mas-cab">
                    <p>Secciones</p>
                    <button type="button" className="ad-icono" onClick={() => mas.current?.close()} aria-label="Cerrar"><X size={18} aria-hidden="true" /></button>
                </div>
                <nav className="ad-nav" aria-label="Todas las secciones">{lista(() => mas.current?.close())}</nav>
                <InstalarPanel />
                <Yo user={user} bloqueado={bloqueado} />
            </dialog>

            <Buscador refDialogo={buscador} destinos={bloqueado ? SIN_NADA : todos} acciones={bloqueado ? SIN_NADA : acciones} recientes={recientes} atajos={atajos && !bloqueado} alVerAtajos={abrirAyuda} />
            <Atajos refDialogo={ayuda} buscar={atajo} anotar={anota} destinos={todos} activos={atajos} alCambiar={cambiarAtajos} />
            {anota ? <Anotar /> : null}
        </div>
    );
}

function Enlace({ d, ruta, bloqueado, n, alElegir }: { d: Destino; ruta: string; bloqueado: boolean; n?: number; alElegir?: () => void }) {
    const I = d.icono;
    if (bloqueado) return <span className="ad-enlace" aria-disabled="true" title="Requiere verificación en dos pasos"><I size={18} aria-hidden="true" />{d.nombre}</span>;
    if (d.externo) {
        return <a className="ad-enlace" href={d.href} target="_blank" rel="noopener noreferrer" onClick={alElegir}><I size={18} aria-hidden="true" />{d.nombre}<ArrowUpRight className="ad-fuera" size={14} aria-label="(se abre en otra pestaña)" /></a>;
    }
    return (
        <Link className="ad-enlace" href={d.href} aria-current={activo(d.href, ruta) ? "page" : undefined} onClick={alElegir}>
            <I size={18} aria-hidden="true" />{d.nombre}{n ? <small aria-label={`${n} pendientes`}>{n}</small> : null}
        </Link>
    );
}

function Yo({ user, bloqueado }: { user: Usuario; bloqueado: boolean }) {
    const nombre = user.name || user.email;
    const iniciales = nombre.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
    return (
        <div className="ad-yo">
            <Link href="/admin/profile" className="ad-yo-perfil">
                <i aria-hidden="true">{iniciales}</i>
                <span>{nombre}<small>{bloqueado ? "Activa la verificación en dos pasos" : ROL[user.role] ?? String(user.role).toLowerCase()}</small></span>
            </Link>
            <button type="button" className="ad-icono" onClick={(e) => cambiarTema(e)} aria-label="Cambiar entre tema claro y oscuro" title="Tema claro u oscuro">
                <Moon className="ad-luna" size={17} aria-hidden="true" /><Sun className="ad-sol" size={17} aria-hidden="true" />
            </button>
        </div>
    );
}
