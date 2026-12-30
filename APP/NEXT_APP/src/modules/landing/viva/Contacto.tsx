"use client";

import { anotar } from "@/modules/medidas/medir";
import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import { Maqueta } from "@/modules/barrio/Maqueta";
import { Letrero } from "@/modules/letrero/Letrero";
import { avisar } from "@/modules/esqueleto/avisos";
import { copiarTexto } from "@/lib/tools/copiar";
import { ORIGENES } from "@/lib/contacto-origen";
import { CORREO_CONTACTO, LIMITES_CONTACTO, MENSAJES_CONTACTO, enviarContacto, medirDesfase, mensajeCorto } from "@/lib/contacto/envio";
import { alPedirContacto, MOTIVOS, motivo as motivoDe, type Motivo } from "@/lib/contacto/motivos";
import "@/modules/portada/portada.css";
import "./contacto.css";
import "./contacto-formulario.css";

const CORREO = CORREO_CONTACTO;
const { MIN_MENSAJE, MAX_MENSAJE, AVISO_LARGO } = LIMITES_CONTACTO;

type Campo = HTMLInputElement | HTMLTextAreaElement;
/** `:user-invalid` es solo visual: esto lo refleja en `aria-invalid` para los lectores de pantalla. */
const marcar = (e: SyntheticEvent<Campo>) => { const c = e.currentTarget; c.setAttribute("aria-invalid", String(!c.validity.valid)); };
const alEscribir = (e: SyntheticEvent<Campo>) => { const c = e.currentTarget; if (c.getAttribute("aria-invalid") === "true" && c.validity.valid) c.setAttribute("aria-invalid", "false"); };
/** El error ya se lee bajo el campo: sin el globo del navegador encima. Al quitarlo hay que llevar el foco a mano al primero que falta. */
const alFaltar = (e: SyntheticEvent<Campo>) => { marcar(e); e.preventDefault(); const c = e.currentTarget; if (c.form?.querySelector("input:invalid, textarea:invalid") === c) c.focus(); };
const campo = { onBlur: marcar, onInvalid: alFaltar, onInput: alEscribir };

/**
 * Contacto: la puerta de la casa. El citófono (o el botón, que es lo mismo) abre el formulario; al enviarlo, la carta entra al
 * buzón. `comoPagina`: en /contacto la sección es la página entera y su título pasa a ser el h1 (en la portada es un h2).
 */
export function Contacto({ comoPagina = false }: { comoPagina?: boolean }) {
    const [golpe, setGolpe] = useState<{ pieza: string; golpe: number } | null>(null);
    const accionar = (pieza: string) => setGolpe((g) => ({ pieza, golpe: (g?.golpe ?? 0) + 1 }));
    const dialogo = useRef<HTMLDialogElement>(null), abierto = useRef(0), ocupado = useRef(false), escribio = useRef(false);
    // Cuánto adelanta o atrasa el reloj del servidor respecto del de este equipo (ms). El servidor compara la hora de
    // apertura con SU reloj: con el del visitante adelantado, vería un envío «demasiado rápido» y lo descartaría en silencio.
    const desfase = useRef(0), desfaseMedido = useRef(false);
    const [enviando, setEnviando] = useState(false), [fallo, setFallo] = useState(""), [largo, setLargo] = useState(0), [motivo, setMotivo] = useState<Motivo | null>(null);

    // Cerrar al tocar fuera: nativo con closedby="any"; donde no existe, se comprueba el punto del clic.
    useEffect(() => {
        const d = dialogo.current;
        if (!d || "closedBy" in HTMLDialogElement.prototype) return;
        const fuera = (ev: MouseEvent) => {
            if (ev.target !== d) return;
            const r = d.getBoundingClientRect();
            if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) d.close();
        };
        d.addEventListener("click", fuera);
        return () => d.removeEventListener("click", fuera);
    }, []);

    const copiar = () => {
        // Si el navegador no deja copiar, el aviso no lleva el visto bueno: dice que no se pudo y muestra el correo.
        anotar("contacto", "copia-correo");
        void copiarTexto(CORREO).then((ok) => (ok ? avisar("Correo copiado") : avisar(`No se pudo copiar: ${CORREO}`, false)));
    };
    const abrir = () => {
        const d = dialogo.current; if (!d || d.open) return;
        anotar("contacto", "abre");
        abierto.current ||= Date.now(); // se cuenta desde la primera vez: reabrir con el texto ya escrito no reinicia el reloj
        setFallo(""); // el motivo de un intento anterior no vale para el siguiente
        d.showModal();
        if (!desfaseMedido.current) {
            desfaseMedido.current = true;
            void medirDesfase().then((d) => { if (d === null) desfaseMedido.current = false; else desfase.current = d; });
        }
    };

    // Otra página puede traer el motivo elegido. El manejador del último render: `abrir` cambia con cada uno.
    const conMotivo = useRef((m: Motivo, mensaje?: string) => { void m; void mensaje; });
    useEffect(() => {
        conMotivo.current = (m, mensaje) => {
            setMotivo(m); abrir();
            // Lo que ya se sabe parte escrito, sin pisar lo que la persona haya puesto.
            const caja = dialogo.current?.querySelector<HTMLTextAreaElement>("#ct-mensaje"); if (mensaje && caja && !caja.value) caja.value = mensaje;
        };
    });
    useEffect(() => alPedirContacto((m, mensaje) => conMotivo.current(m, mensaje)), []);

    // Si el envío falla con el formulario ya cerrado, se vuelve a abrir: lo escrito sigue ahí y el motivo queda a la vista.
    const avisarFallo = (texto: string) => { setFallo(texto); const d = dialogo.current; if (d && !d.open) d.showModal(); };

    const enviar = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (ocupado.current) return;
        const f = e.currentTarget, datos = new FormData(f), texto = (k: string) => String(datos.get(k) ?? "").trim();
        // minLength cuenta los espacios; el servidor no. Sin esto, «         a» gastaba uno de los 3 envíos por hora en un rechazo.
        if (mensajeCorto(texto("message"))) { setFallo(MENSAJES_CONTACTO.CORTO); f.querySelector<HTMLTextAreaElement>("#ct-mensaje")?.focus(); return; }
        ocupado.current = true; setEnviando(true); setFallo("");
        try {
            const r = await enviarContacto({ name: texto("name") || undefined, email: texto("email"), message: texto("message"), motivo: motivo?.id, origen: texto("origen") || undefined, website: String(datos.get("website") ?? "") }, abierto.current, desfase.current);
            if (r.ok) {
                anotar("contacto", "envia");
                f.reset(); setMotivo(null); setLargo(0); abierto.current = 0; dialogo.current?.close();
                avisar("Mensaje enviado. Te respondo por correo"); accionar("buzon");
            } else avisarFallo(r.error);
        } finally {
            ocupado.current = false; setEnviando(false);
        }
    };

    return (
        <section id="contacto" className="par" data-parada="" aria-labelledby="ct-titulo">
            <div className="ancho par-rejilla">
                <div className="par-texto">
                    <Letrero como={comoPagina ? "h1" : "h2"} id="ct-titulo" lineas={["Cuéntame", "tu idea"]} tope={128} apertura={0.4} className="par-titulo" />
                    <p>Aunque todavía sea una idea suelta. Respondo yo, por correo.</p>
                    <div className="ct-fila">
                        <button className="boton lleno" id="ct-abrir" type="button" aria-haspopup="dialog" onClick={() => { accionar("citofono"); abrir(); }}>Escribir un mensaje</button>
                        <button className="ct-correo" id="copiar" type="button" onClick={copiar}><span>{CORREO}</span><i>copiar</i></button>
                    </div>
                    <p className="ct-redes">
                        <a href="https://www.linkedin.com/in/nicoholas-lopetegui/" target="_blank" rel="noopener me">LinkedIn</a>
                        <a href="https://github.com/TeguiHD" target="_blank" rel="noopener me">GitHub</a>
                    </p>
                </div>
                <Maqueta nombre="puerta" className="par-maqueta" acciona={golpe} onPieza={(id) => { if (id === "citofono" || id === "timbre") window.setTimeout(abrir, 450); }} />
            </div>

            {/* closedby="any": se cierra con Escape o tocando fuera (React todavía no tipa el atributo). */}
            <dialog className="ct-dialogo" id="ct-dialogo" ref={dialogo} aria-labelledby="ct-dlg-titulo" {...{ closedby: "any" }}>
                {/* Al corregir cualquier campo, el motivo del intento anterior se borra: ya no describe lo que hay escrito. */}
                <form className="ct-form" onSubmit={enviar} onInput={() => { if (!escribio.current) { escribio.current = true; anotar("contacto", "escribe"); } if (fallo) setFallo(""); }}>
                    <header>
                        <h3 id="ct-dlg-titulo">Escríbeme</h3>
                        <button className="ct-cerrar" type="button" aria-label="Cerrar" onClick={() => dialogo.current?.close()}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                        </button>
                    </header>
                    {/* Trampa para bots: las personas no la ven ni llegan a ella con el teclado. */}
                    <input className="ct-trampa" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" />
                    <div className="ct-dos">
                        <p className="ct-campo">
                            <label htmlFor="ct-nombre">Nombre <small>opcional</small></label>
                            <input id="ct-nombre" name="name" type="text" autoComplete="name" maxLength={100} {...campo} />
                        </p>
                        <p className="ct-campo">
                            <label htmlFor="ct-correo">Correo</label>
                            <input id="ct-correo" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} pattern="[^\s@]+@[^\s@]+\.[^\s@]+" aria-describedby="ct-correo-error" {...campo} />
                            <span className="ct-error" id="ct-correo-error">Escribe un correo completo.</span>
                        </p>
                    </div>
                    <p className="ct-campo">
                        <label htmlFor="ct-motivo">¿De qué se trata? <small>opcional</small></label>
                        <select id="ct-motivo" value={motivo?.id ?? ""} onChange={(e) => setMotivo(motivoDe(e.target.value))}>
                            <option value="">Elige una opción</option>
                            {MOTIVOS.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                        </select>
                    </p>
                    <p className="ct-campo">
                        <label htmlFor="ct-mensaje">Mensaje <small>hasta 2.000 caracteres</small></label>
                        {motivo ? <span className="ct-ayuda" id="ct-cuenta-que">{motivo.cuenta}</span> : null}
                        <textarea id="ct-mensaje" name="message" rows={5} required minLength={MIN_MENSAJE} maxLength={MAX_MENSAJE} aria-describedby={motivo ? "ct-cuenta-que ct-mensaje-error" : "ct-mensaje-error"} {...campo}
                            onInput={(e) => { alEscribir(e); const n = e.currentTarget.value.length; setLargo(n >= AVISO_LARGO ? n : 0); /* bajo el umbral no re-renderiza */ }} />
                        <span className="ct-error" id="ct-mensaje-error">Escribe al menos 10 caracteres.</span>
                        {largo >= AVISO_LARGO ? (
                            <span className="ct-cuenta" data-tope={largo >= MAX_MENSAJE || undefined} aria-hidden="true">
                                {largo >= MAX_MENSAJE ? "Llegaste al máximo: lo que escribas o pegues de más no entra." : `${largo.toLocaleString("es-CL")} de 2.000`}
                            </span>
                        ) : null}
                        {/* Solo el tope se anuncia: contar en voz alta cada tecla de las últimas 200 sería ruido. */}
                        <span className="sr-only" role="status">{largo >= MAX_MENSAJE ? "Llegaste al máximo de 2.000 caracteres." : ""}</span>
                    </p>
                    {/* Selector nativo a propósito: en el celular abre la rueda del sistema (base-select la reemplazaría). */}
                    <p className="ct-campo">
                        <label htmlFor="ct-origen">¿Cómo llegaste? <small>opcional</small></label>
                        <select id="ct-origen" name="origen" defaultValue="">
                            <option value="">Elige una opción</option>
                            {ORIGENES.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
                        </select>
                    </p>
                    <p className="ct-fallo" id="ct-fallo" role="alert">{fallo}</p>
                    <footer>
                        <a href={`mailto:${CORREO}`}>{CORREO}</a>
                        <button className="boton lleno" id="ct-enviar" type="submit" aria-disabled={enviando} data-enviando={enviando || undefined}>
                            {enviando ? "Enviando" : "Enviar"}
                            <svg className="flecha" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
                        </button>
                    </footer>
                </form>
            </dialog>
        </section>
    );
}
