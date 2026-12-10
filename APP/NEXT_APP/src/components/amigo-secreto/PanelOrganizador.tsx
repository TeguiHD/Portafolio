"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { enlaceDeFragmento, enlaceWhatsApp, mensajeDeInvitacion } from "@/lib/amigo-secreto/enlaces";
import { useCopiar } from "@/lib/tools/copiar";

const sinSuscripcion = () => () => {};

/**
 * Lo que ve quien organiza: el enlace de cada persona, «Soy yo» y borrar el grupo. Nunca el sorteo.
 * `como`: el nombre con que también juega en este navegador, si apretó «Soy yo».
 */
export function PanelOrganizador({ grupo, nombreGrupo, enlaces, como }: { grupo: string; nombreGrupo: string; enlaces: { nombre: string; fragmento: string }[]; como: string | null }) {
    const router = useRouter();
    // El origen se conoce recién en el navegador: hasta entonces los enlaces no se muestran a medias.
    const origen = useSyncExternalStore(sinSuscripcion, () => window.location.origin, () => "");
    const { copiado, fallo, copiar } = useCopiar(2000);
    const [estado, setEstado] = useState("");
    const confirmar = useRef<HTMLDialogElement>(null);
    const cancelar = useRef<HTMLButtonElement>(null);
    const lista = useRef<HTMLUListElement>(null);
    // Tras «Soy yo» o «No soy …», el botón apretado desaparece: el foco sigue a lo que apareció en su lugar.
    const esperaFoco = useRef(false);

    useEffect(() => {
        if (!esperaFoco.current) return;
        esperaFoco.current = false;
        (como ? document.getElementById("as-ver") : lista.current?.querySelector("button"))?.focus();
    }, [como]);

    async function soyYo(nombre: string, fragmento: string) {
        const r = await fetch("/api/amigo-secreto/entrar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secreto: fragmento }) });
        if (!r.ok) return setEstado("No se pudo abrir ese enlace. Prueba de nuevo.");
        esperaFoco.current = true;
        setEstado(`Entraste como ${nombre}.`);
        router.refresh();
    }

    async function noSoy(nombre: string) {
        const r = await fetch("/api/amigo-secreto/salir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ grupo, papel: "participante" }) });
        if (!r.ok) return setEstado("No se pudo. Prueba de nuevo.");
        esperaFoco.current = true;
        setEstado(`Ya no entras como ${nombre} en este navegador.`);
        router.refresh();
    }

    function abrirConfirmacion() {
        confirmar.current?.showModal();
        cancelar.current?.focus();
    }

    async function alCerrar() {
        const d = confirmar.current;
        if (!d) return;
        const eleccion = d.returnValue;
        d.returnValue = "";
        if (eleccion !== "borrar") return;
        const r = await fetch(`/api/amigo-secreto/grupos/${grupo}`, { method: "DELETE" });
        if (r.status === 204) router.push("/amigo-secreto");
        else setEstado("No se pudo borrar el grupo. Prueba de nuevo.");
    }

    return (
        <section className="as-seccion" aria-labelledby="as-enlaces-t">
            <h2 id="as-enlaces-t">Los enlaces</h2>
            {como ? (
                <div className="as-acciones">
                    <p className="as-meta">En este navegador también entras como {como}.</p>
                    <button type="button" className="as-boton" onClick={() => { void noSoy(como); }}>No soy {como}</button>
                </div>
            ) : (
                <p className="as-meta">Quien abre un enlace ve a quién le regala esa persona. «Soy yo» abre el tuyo en este navegador, para cuando también juegas.</p>
            )}
            <ul ref={lista} className="as-enlaces" aria-label="Los enlaces">
                {enlaces.map((p, i) => {
                    const url = origen ? enlaceDeFragmento(origen, p.fragmento) : "";
                    return (
                        <li key={p.fragmento}>
                            <span>{p.nombre}</span>
                            {url ? (
                                <>
                                    <a className="as-boton" href={enlaceWhatsApp(mensajeDeInvitacion(p.nombre, nombreGrupo, url))} target="_blank" rel="noopener noreferrer"
                                        aria-label={`Enviar por WhatsApp el enlace de ${p.nombre}`}>WhatsApp</a>
                                    <button type="button" className="as-boton" aria-label={`Copiar el enlace de ${p.nombre}`} onClick={() => { void copiar(url, `p${i}`); }}>
                                        {copiado === `p${i}` ? "Copiado" : "Copiar"}
                                    </button>
                                </>
                            ) : null}
                            {como ? null : (
                                <button type="button" className="as-boton" aria-label={`Soy yo, ${p.nombre}: abrir mi enlace en este navegador`} onClick={() => { void soyYo(p.nombre, p.fragmento); }}>Soy yo</button>
                            )}
                        </li>
                    );
                })}
            </ul>
            <p role="status" className="as-meta">{copiado ? "Copiado al portapapeles." : fallo ? "No se pudo copiar. Mantén presionado «Enviar por WhatsApp» y copia el enlace desde ahí." : estado}</p>
            <div className="as-acciones">
                <button type="button" className="as-boton as-peligro" onClick={abrirConfirmacion}>Borrar el grupo</button>
            </div>
            <dialog ref={confirmar} className="as-confirmar" aria-labelledby="as-borrar-t" onClose={() => { void alCerrar(); }}>
                <h1 id="as-borrar-t">¿Borrar «{nombreGrupo}»?</h1>
                <p>Se borran el sorteo, los deseos y los enlaces. Nadie podrá volver a entrar, y no se puede deshacer.</p>
                <form method="dialog" className="as-acciones">
                    <button ref={cancelar} type="submit" value="cancelar" className="as-boton">Cancelar</button>
                    <button type="submit" value="borrar" className="as-boton as-peligro" data-principal>Borrar el grupo</button>
                </form>
            </dialog>
        </section>
    );
}
