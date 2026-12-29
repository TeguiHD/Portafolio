"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { DESTINOS } from "@/lib/destinos";
import "./compartir.css";

const TEXTOS = {
    es: { boton: "Compartir", copiar: "Copiar enlace", mas: "Más aplicaciones", correo: "Correo", listo: "Enlace copiado", mano: "Copia el enlace a mano:" },
    en: { boton: "Share", copiar: "Copy link", mas: "More apps", correo: "Email", listo: "Link copied", mano: "Copy the link by hand:" },
};
const COPIA = "M8 2h11a2 2 0 0 1 2 2v12h-2V4H8zM5 6h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm0 2v12h9V8z";
const PUNTOS = "M5 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z";
const Silueta = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const abreHoja = () => typeof navigator.share === "function";

/**
 * Compartir la página. En el teléfono abre de inmediato la hoja del equipo, con sus contactos y sus aplicaciones. En el computador, un menú
 * con las que más se usan. La dirección va escrita (no se lee de la barra) para no llevar parámetros de quien comparte.
 */
export function Compartir({ ruta, titulo, idioma = "es" }: { ruta: string; titulo: string; idioma?: "es" | "en" }) {
    const t = TEXTOS[idioma], url = `https://devnico.cl${ruta}`, id = useId();
    const [estado, setEstado] = useState<"" | "listo" | "mano">(""), [abierto, setAbierto] = useState(false);
    const reloj = useRef<ReturnType<typeof setTimeout>>(undefined), boton = useRef<HTMLButtonElement>(null), menu = useRef<HTMLSpanElement>(null);
    useEffect(() => () => clearTimeout(reloj.current), []);
    // Va pegado al botón, y si abajo no cabe se abre hacia arriba. A mano: Firefox todavía no sabe anclarlo con CSS.
    useLayoutEffect(() => {
        const b = boton.current?.getBoundingClientRect(), m = menu.current, v = document.documentElement;
        if (!abierto || !b || !m) return;
        const abajo = b.bottom + 6 + m.offsetHeight <= v.clientHeight - 8 || b.top - 6 - m.offsetHeight < 8;
        m.style.top = `${Math.round((abajo ? b.bottom + 6 : b.top - 6 - m.offsetHeight) + scrollY)}px`;
        m.style.left = `${Math.round(Math.max(8, Math.min(b.left, v.clientWidth - m.offsetWidth - 8)) + scrollX)}px`;
        m.dataset.puesto = "";
    }, [abierto]);
    const hoja = async () => { try { await navigator.share({ title: titulo, url }); } catch (e) { if ((e as Error).name !== "AbortError") menu.current?.showPopover(); } };
    const toca = (e: MouseEvent) => { if (abreHoja() && matchMedia("(pointer: coarse)").matches) { e.preventDefault(); void hoja(); } };
    const copia = async () => {
        clearTimeout(reloj.current); menu.current?.hidePopover();
        try { await navigator.clipboard.writeText(url); setEstado("listo"); reloj.current = setTimeout(() => setEstado(""), 3000); } catch { setEstado("mano"); }
    };
    return (
        <span className="compartir">
            <button ref={boton} type="button" popoverTarget={id} onClick={toca}>{t.boton}</button>
            <span role="status">{estado === "listo" ? t.listo : estado === "mano" ? `${t.mano} ${url}` : ""}</span>
            {/* Un span: esta pieza va también dentro de párrafos, y ahí un div parte el párrafo en dos. */}
            <span ref={menu} id={id} popover="auto" className="compartir-menu" role="group" aria-label={t.boton} onToggle={(e) => { const si = e.newState === "open"; setAbierto(si); if (!si) delete e.currentTarget.dataset.puesto; }}>
                {abierto && <>
                    {DESTINOS.map((o) => <a key={o.id} href={o.href(titulo, url)} target="_blank" rel="noopener noreferrer" onClick={() => menu.current?.hidePopover()}><Silueta d={o.d} />{o.id === "correo" ? t.correo : o.nombre}</a>)}
                    <button type="button" onClick={() => void copia()}><Silueta d={COPIA} />{t.copiar}</button>
                    {abreHoja() && <button type="button" className="compartir-mas" onClick={() => { menu.current?.hidePopover(); void hoja(); }}><Silueta d={PUNTOS} />{t.mas}</button>}
                </>}
            </span>
        </span>
    );
}
