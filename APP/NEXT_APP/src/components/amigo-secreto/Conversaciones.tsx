"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Chat, Conversacion, Lado, Mensaje } from "@/lib/amigo-secreto/chat";
import { LIMITES } from "@/lib/amigo-secreto/validar";
import { caraDeChat, Personaje } from "./Personaje";

/**
 * Las dos conversaciones de quien juega: con la persona a quien le regala y con quien le regala. Los mensajes nuevos se
 * piden cada pocos segundos mientras la pestaña está a la vista, y más espaciado si nadie escribe. El nombre no aparece
 * nunca aquí: alguien puede estar mirando la pantalla.
 */
const LADOS: readonly Lado[] = ["regalo", "recibo"];
const TEXTOS: Record<Lado, { pestana: string; vacio: string; ideas: string[]; ayuda: string }> = {
    regalo: {
        pestana: "A quien le regalas",
        vacio: "Pregúntale lo que quieras. No sabe quién eres.",
        ideas: ["¿Qué talla usas?", "¿Hay algo que no te gustaría recibir?", "¿Dulce o salado?"],
        ayuda: "No firmes con tu nombre.",
    },
    recibo: {
        pestana: "Quien te regala",
        vacio: "Todavía no te escribe. También puedes partir tú.",
        ideas: ["Hola, ¿quién eres?", "Dame una pista", "¿Nos vemos seguido?"],
        ayuda: "Sí sabe quién eres.",
    },
};
const HORA = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false });
const DIA = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long" });
const mismoDia = (a: string, b?: string) => !!b && new Date(a).toDateString() === new Date(b).toDateString();
const diaDe = (iso: string) => (mismoDia(iso, new Date().toISOString()) ? "Hoy" : DIA.format(new Date(iso)));

/** Junta lo que ya se tenía con lo que llegó, sin repetir y en orden. */
const juntar = (antes: Mensaje[], nuevos: Mensaje[]) => (nuevos.length ? [...antes.filter((m) => !nuevos.some((x) => x.n === m.n)), ...nuevos].sort((a, b) => a.n - b.n) : antes);
/** Cada cuánto preguntar, según hace cuánto hubo movimiento. */
const espera = (quieto: number) => (quieto < 60_000 ? 4000 : quieto < 300_000 ? 9000 : 25_000);

export function Conversaciones({ grupo }: { grupo: string }) {
    const [chat, setChat] = useState<Chat | null>(null), [cual, setCual] = useState<Lado>("regalo"), [error, setError] = useState(""), [aLaVista, setALaVista] = useState(false);
    const id = useId(), seccion = useRef<HTMLElement>(null), ultimo = useRef<Record<Lado, number>>({ regalo: 0, recibo: 0 }), movimiento = useRef(0), pestanas = useRef<Record<Lado, HTMLButtonElement | null>>({ regalo: null, recibo: null });
    const url = `/api/amigo-secreto/grupos/${grupo}/chat`;

    const recibir = useCallback((c: Chat) => {
        if (LADOS.some((l) => c[l].mensajes.length)) movimiento.current = Date.now();
        for (const l of LADOS) ultimo.current[l] = Math.max(ultimo.current[l], c[l].mensajes.at(-1)?.n ?? 0);
        setChat((antes) => (antes ? { regalo: { ...c.regalo, mensajes: juntar(antes.regalo.mensajes, c.regalo.mensajes) }, recibo: { ...c.recibo, mensajes: juntar(antes.recibo.mensajes, c.recibo.mensajes) } } : c));
    }, []);

    useEffect(() => {
        let reloj = 0, vivo = true, fallas = 0;
        movimiento.current = Date.now();
        const pedir = async () => {
            clearTimeout(reloj);
            if (document.hidden) return;
            try {
                const r = await fetch(`${url}?regalo=${ultimo.current.regalo}&recibo=${ultimo.current.recibo}`, { cache: "no-store" });
                const c = (await r.json().catch(() => null)) as Chat | { error?: string } | null;
                if (!vivo) return;
                if (r.ok && c && "regalo" in c) { fallas = 0; setError(""); recibir(c); }
                else if (r.status === 404) { setError("Este grupo ya no existe, o saliste de él en otra pestaña."); return; }
                else fallas++;
            } catch { fallas++; }
            if (!vivo) return;
            if (fallas === 2) setError("No se pueden cargar los mensajes. Se vuelve a intentar solo.");
            reloj = window.setTimeout(() => void pedir(), fallas ? Math.min(60_000, 5000 * 2 ** fallas) : espera(Date.now() - movimiento.current));
        };
        const alVolver = () => { if (!document.hidden) { movimiento.current = Date.now(); void pedir(); } else clearTimeout(reloj); };
        void pedir();
        document.addEventListener("visibilitychange", alVolver);
        return () => { vivo = false; clearTimeout(reloj); document.removeEventListener("visibilitychange", alVolver); };
    }, [url, recibir]);

    // Se da por leído solo lo que se tiene delante.
    useEffect(() => {
        const e = seccion.current;
        if (!e) return;
        const ojo = new IntersectionObserver((v) => setALaVista(v.at(-1)!.isIntersecting), { threshold: 0.35 });
        ojo.observe(e);
        return () => ojo.disconnect();
    }, []);
    const sinLeer = chat?.[cual].sinLeer ?? 0, hasta = chat?.[cual].mensajes.at(-1)?.n ?? 0;
    useEffect(() => {
        if (!aLaVista || !sinLeer || document.hidden) return;
        const t = setTimeout(() => {
            void fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ lado: cual, leido: hasta }) }).then((r) => r.text()).catch(() => undefined);
            setChat((c) => c && { ...c, [cual]: { ...c[cual], sinLeer: 0 } });
        }, 600);
        return () => clearTimeout(t);
    }, [aLaVista, sinLeer, hasta, cual, url]);

    const alTeclear = (e: KeyboardEvent) => {
        const otro: Lado | null = ["ArrowLeft", "ArrowRight"].includes(e.key) ? (cual === "regalo" ? "recibo" : "regalo") : e.key === "Home" ? "regalo" : e.key === "End" ? "recibo" : null;
        if (!otro) return;
        e.preventDefault(); setCual(otro); pestanas.current[otro]?.focus();
    };
    const cambiar = (lado: Lado, v: Partial<Conversacion>) => setChat((c) => c && { ...c, [lado]: { ...c[lado], ...v } });

    return (
        <section ref={seccion} className="as-seccion as-chat" aria-labelledby={`${id}-t`}>
            <h2 id={`${id}-t`}>Conversaciones</h2>
            <div className="as-pestanas" role="tablist" aria-labelledby={`${id}-t`} onKeyDown={alTeclear}>
                {LADOS.map((l) => (
                    <button key={l} ref={(e) => { pestanas.current[l] = e; }} type="button" role="tab" id={`${id}-${l}`} aria-selected={cual === l} tabIndex={cual === l ? 0 : -1} onClick={() => setCual(l)}>
                        {chat ? <Personaje {...caraDeChat(chat[l].cara)} tamano={34} /> : <span className="as-cara-hueco" />}
                        <span>{TEXTOS[l].pestana}</span>
                        {chat && chat[l].sinLeer > 0 && cual !== l ? <span className="as-nuevos">{chat[l].sinLeer}<span className="sr-solo"> sin leer</span></span> : null}
                    </button>
                ))}
            </div>
            {LADOS.map((l) => (
                <div key={l} role="tabpanel" aria-labelledby={`${id}-${l}`} hidden={cual !== l}>
                    {chat ? <Hilo lado={l} hilo={chat[l]} activo={cual === l} url={url} alCambiar={(v) => cambiar(l, v)} alMandar={(m) => { movimiento.current = Date.now(); ultimo.current[l] = Math.max(ultimo.current[l], m.n); setChat((c) => c && { ...c, [l]: { ...c[l], mensajes: juntar(c[l].mensajes, [m]) } }); }} /> : cual === l && <p className="as-meta as-chat-carga">{error || "Buscando los mensajes…"}</p>}
                </div>
            ))}
            {chat && error ? <p className="as-meta" role="status">{error}</p> : null}
        </section>
    );
}

function Hilo({ lado, hilo, activo, url, alCambiar, alMandar }: { lado: Lado; hilo: Conversacion; activo: boolean; url: string; alCambiar(v: Partial<Conversacion>): void; alMandar(m: Mensaje): void }) {
    const [texto, setTexto] = useState(""), [mandando, setMandando] = useState(false), [error, setError] = useState(""), [abajo, setAbajo] = useState(true);
    const rollo = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), id = useId(), t = TEXTOS[lado], { mensajes, silencio } = hilo, cuantos = mensajes.length;

    const bajar = () => { const r = rollo.current; if (r) r.scrollTop = r.scrollHeight; };
    // Al abrir se ve lo último. Si alguien subió a releer, un mensaje nuevo no se lo quita: aparece el botón para bajar.
    useLayoutEffect(() => { if (activo && (abajo || mensajes.at(-1)?.mio)) bajar(); }, [activo, cuantos]); // eslint-disable-line react-hooks/exhaustive-deps

    async function mandar(e?: FormEvent) {
        e?.preventDefault();
        const limpio = texto.trim();
        if (!limpio || mandando) return;
        setMandando(true); setError("");
        try {
            const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lado, texto: limpio }) });
            const c = (await r.json().catch(() => null)) as (Mensaje & { error?: string }) | null;
            if (r.status === 201 && c) { alMandar(c); setTexto(""); } else setError(c?.error ?? "No se pudo mandar. Prueba de nuevo.");
        } catch { setError("No se pudo mandar. Revisa tu conexión y prueba de nuevo."); } finally { setMandando(false); campo.current?.focus({ preventScroll: true }); }
    }
    const tecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        // Con teclado de verdad, Enter manda y Mayúscula + Enter baja de línea. En el teléfono, Enter baja de línea.
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || !matchMedia("(pointer: fine)").matches) return;
        e.preventDefault(); void mandar();
    };
    async function silenciar(si: boolean) {
        setError("");
        const r = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ lado, silencio: si }) }).catch(() => null);
        await r?.text();
        if (r?.ok) alCambiar({ silencio: si ? "mio" : null }); else setError("No se pudo cambiar. Prueba de nuevo.");
    }

    return (
        <div className="as-hilo">
            <div className="as-hilo-cabeza">
                <Personaje {...caraDeChat(hilo.miCara)} tamano={30} />
                <p className="as-meta">Así te ve. {t.ayuda}</p>
                {silencio !== "mio" ? <button type="button" className="as-boton as-chico" onClick={() => void silenciar(true)}>Silenciar</button> : null}
            </div>
            <div className="as-rollo-marco">
                <div ref={rollo} className="as-rollo" role="log" aria-label={`Mensajes: ${t.pestana.toLowerCase()}`} tabIndex={0} onScroll={(e) => { const r = e.currentTarget; setAbajo(r.scrollHeight - r.scrollTop - r.clientHeight < 40); }}>
                    {cuantos === 0 ? <p className="as-rollo-vacio">{t.vacio}</p> : <ol>{mensajes.map((m, i) => {
                        const antes = mensajes[i - 1], sigue = mensajes[i + 1], cierra = sigue?.mio !== m.mio || !mismoDia(m.cuando, sigue?.cuando);
                        return (
                            <li key={m.n}>
                                {!mismoDia(m.cuando, antes?.cuando) ? <p className="as-dia">{diaDe(m.cuando)}</p> : null}
                                <div className={m.mio ? "as-fila as-mia" : "as-fila"} data-cierra={cierra || undefined}>
                                    {cierra ? <Personaje {...caraDeChat(m.mio ? hilo.miCara : hilo.cara)} tamano={34} /> : <span className="as-cara-hueco" />}
                                    <div className="as-globo"><p className="as-texto"><span className="sr-solo">{m.mio ? "Tú: " : "Te escribe: "}</span>{m.texto}</p><time dateTime={m.cuando}>{HORA.format(new Date(m.cuando))}</time></div>
                                </div>
                            </li>
                        );
                    })}</ol>}
                </div>
                {!abajo && cuantos > 0 ? <button type="button" className="as-boton as-bajar" onClick={bajar}>{hilo.sinLeer ? "Hay mensajes nuevos" : "Ir a lo último"}</button> : null}
            </div>
            {silencio ? (
                <div className="as-silencio" role="status">
                    <p>{silencio === "mio" ? "Silenciaste esta conversación. Mientras siga así no pasan mensajes, ni tuyos ni de la otra persona." : "La otra persona silenció esta conversación. Si la abre de nuevo, puedes seguir escribiendo."}</p>
                    {silencio === "mio" ? <button type="button" className="as-boton" onClick={() => void silenciar(false)}>Volver a conversar</button> : null}
                </div>
            ) : (
                <form className="as-escribir" onSubmit={(e) => void mandar(e)}>
                    {cuantos === 0 ? <div className="as-ideas" role="group" aria-label="Ideas para partir">{t.ideas.map((x) => <button key={x} type="button" className="as-boton as-chico" onClick={() => { setTexto(x); campo.current?.focus(); }}>{x}</button>)}</div> : null}
                    <label className="sr-solo" htmlFor={id}>Tu mensaje</label>
                    <textarea ref={campo} id={id} rows={1} value={texto} maxLength={LIMITES.mensaje} placeholder="Escribe un mensaje" aria-describedby={error ? `${id}-e` : undefined} enterKeyHint="enter" onKeyDown={tecla} onChange={(e) => { setTexto(e.target.value); setError(""); }} />
                    <button type="submit" className="as-boton" data-principal disabled={!texto.trim() || mandando}>Enviar</button>
                    {texto.length > LIMITES.mensaje - 100 ? <p className="as-meta">{texto.length} de {LIMITES.mensaje}</p> : null}
                </form>
            )}
            <p id={`${id}-e`} role="alert" className="as-error">{error}</p>
        </div>
    );
}
