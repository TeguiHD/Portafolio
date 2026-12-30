"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { bajarTexto, megas } from "../comun";
import { Despues, useLlegada } from "../guardado/Despues";
import { nombreBase } from "../guardado/pieza";
import { alChileno, alNeutro, type Cambio } from "./glosario";
import { alReves, enLineas, grupos, IDIOMA, parece, unir, type Sentido } from "./texto";

/**
 * «Traduce»: español e inglés con el motor de Firefox, en public/ia/traduce.worker.js. Antes de traducir, lo chileno pasa a un español que el modelo
 * conoce, y lo que sale del inglés pasa a palabras de acá: cada cambio queda a la vista y se puede deshacer.
 */
const PESO_MB = 31, OTRO_MB = 26, MAX = 30_000;
const EJEMPLOS: Record<Sentido, string> = {
    "es-en": "Hola, le escribo por el arriendo. Se echó a perder el calefont y el gásfiter cobra 40 lucas por la visita.\nCon la guagua chica no podemos estar sin agua caliente. ¿Puede venir alguien al tiro?\nLa próxima semana le deposito lo del mes más los gastos comunes.",
    "en-es": "Hi! Your package will arrive on Tuesday between 9 a.m. and 1 p.m.\nPlease make sure someone is home to sign for it. If the elevator is out of service, the driver will wait at the parking lot.\nKeep your receipt: you will need it for a refund.",
};
type Fase = { t: "quieto" } | { t: "modelo"; cargado: number; total: number } | { t: "traduciendo"; va: number } | { t: "error"; mensaje: string };
type Mensaje = { tipo: "progreso"; cargado: number; total: number } | { tipo: "parte"; id: number; i: number; textos: string[] } | { tipo: "hecho"; id: number } | { tipo: "error"; id: number; mensaje: string };
/** Lo traducido, con el texto y el sentido del que salió: si el texto cambia, se sigue viendo hasta que llegue lo nuevo. */
interface Salida { de: string; sentido: Sentido; texto: string; completa: boolean; ficha?: string }
interface Guardada { texto: string; sentido: Sentido; salida: string; sin: string[] }

/** Solo las voces que trae el equipo: las demás mandan el texto a un servidor. */
function vozLocal(lang: string): SpeechSynthesisVoice | null {
    if (typeof speechSynthesis === "undefined") return null;
    const v = speechSynthesis.getVoices().filter((x) => x.localService && x.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    return v.find((x) => x.lang === lang) ?? v.find((x) => /^es[-_](419|MX|US)|^en[-_]US/i.test(x.lang)) ?? v[0] ?? null;
}

export function Traduce() {
    const [sentido, setSentido] = useState<Sentido>("es-en"), [texto, setTexto] = useState(""), [sin, setSin] = useState<ReadonlySet<string>>(new Set());
    const [fase, setFase] = useState<Fase>({ t: "quieto" }), [salida, setSalida] = useState<Salida | null>(null), [vuelta, setVuelta] = useState<{ de: string; texto: string } | "va" | null>(null);
    const [aviso, setAviso] = useState(""), [voz, setVoz] = useState<SpeechSynthesisVoice | null>(null), [nombre, setNombre] = useState("");
    const worker = useRef<Worker | null>(null), pedido = useRef(0), esperas = useRef(new Map<number, (m: Mensaje) => void>()), abiertos = useRef(new Set<Sentido>()), archivo = useRef<HTMLInputElement>(null);
    const idioma = IDIOMA[sentido];

    useEffect(() => () => { worker.current?.terminate(); worker.current = null; if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); }, []);
    useEffect(() => {
        if (typeof speechSynthesis === "undefined") return;
        const ver = () => setVoz(vozLocal(IDIOMA[sentido].langSale));
        const id = requestAnimationFrame(ver); speechSynthesis.addEventListener?.("voiceschanged", ver);
        return () => { cancelAnimationFrame(id); speechSynthesis.removeEventListener?.("voiceschanged", ver); };
    }, [sentido]);

    /** Pasa un texto por el modelo, línea por línea. `alSalir` recibe lo que va; devuelve null si llegó otro pedido antes de terminar. */
    function pasar(t: string, s: Sentido, alSalir: (texto: string, va: number) => void): Promise<string | null> {
        if (!worker.current) {
            const w = (worker.current = new Worker(RUTAS_IA.workerTraduce));
            const cae = (mensaje: string) => { worker.current = null; abiertos.current.clear(); w.terminate(); for (const [id, f] of esperas.current) f({ tipo: "error", id, mensaje }); esperas.current.clear(); };
            w.addEventListener("message", (e: MessageEvent<Mensaje>) => { const m = e.data; if (m.tipo === "progreso") for (const f of esperas.current.values()) f(m); else esperas.current.get(m.id)?.(m); });
            w.addEventListener("error", () => cae("No se pudo abrir el traductor. Revisa la conexión y vuelve a intentarlo."));
        }
        const id = ++pedido.current, lineas = enLineas(t), con = lineas.flatMap((l, i) => (l.texto ? [i] : [])), textos = con.map((i) => lineas[i]!.texto), g = grupos(textos), hechas: string[] = [];
        // Lo que estaba en curso se deja: el Worker lo suelta en el próximo grupo.
        for (const [k, f] of esperas.current) { f({ tipo: "hecho", id: -1 }); esperas.current.delete(k); }
        if (!con.length) return Promise.resolve(t);
        return new Promise((ok, mal) => {
            esperas.current.set(id, (m) => {
                if (m.tipo === "progreso") return setFase({ t: "modelo", cargado: m.cargado, total: m.total });
                if (m.tipo === "parte") { m.textos.forEach((x, k) => { hechas[con[g[m.i]!.desde + k]!] = x; }); alSalir(unir(lineas, hechas), g[m.i]!.hasta / textos.length); return; }
                esperas.current.delete(id);
                if (m.tipo === "error") return mal(new Error(m.mensaje));
                abiertos.current.add(s); ok(m.id === -1 ? null : unir(lineas, hechas));
            });
            worker.current!.postMessage({ tipo: "traducir", id, sentido: s, grupos: g.map((x) => textos.slice(x.desde, x.hasta)) });
        });
    }
    async function traducir(t = texto, s = sentido, quita = sin) {
        if (!t.trim()) { setSalida(null); setFase({ t: "quieto" }); return; }
        setVuelta(null); setAviso(""); setFase(abiertos.current.has(s) ? { t: "traduciendo", va: 0 } : { t: "modelo", cargado: 0, total: PESO_MB * 1e6 });
        try {
            const sale = await pasar(s === "es-en" ? alNeutro(t, quita).texto : t, s, (x, va) => { setFase({ t: "traduciendo", va }); setSalida({ de: t, sentido: s, texto: x, completa: false }); });
            if (sale === null) return;
            setSalida({ de: t, sentido: s, texto: sale, completa: true }); setFase({ t: "quieto" });
        } catch (e) { setFase({ t: "error", mensaje: (e as Error).message.startsWith("No se") ? (e as Error).message : "No se pudo traducir. Revisa la conexión y vuelve a intentarlo." }); }
    }
    // Con el modelo ya abierto, traduce mientras se escribe.
    const ultima = useRef(traducir);
    useEffect(() => { ultima.current = traducir; });
    useEffect(() => {
        if (!abiertos.current.has(sentido) || (salida?.de === texto && salida.sentido === sentido)) return;
        const id = setTimeout(() => void ultima.current(), 450);
        return () => clearTimeout(id);
    }, [texto, sentido, salida]);

    const poner = (t: string, s = sentido, n = "") => { setTexto(t.slice(0, MAX)); setSentido(s); setSin(new Set()); setNombre(n); setAviso(t.length > MAX ? `Se tomaron los primeros ${MAX.toLocaleString("es-CL")} caracteres.` : ""); };
    /** Un texto que llega entero (archivo, ejemplo u otro caso) se traduce de una vez, en el sentido que corresponde. */
    const llega = (t: string, n = "", s?: Sentido) => { const p = parece(t), va = s ?? (p === "en" ? "en-es" : p === "es" ? "es-en" : sentido), corto = t.slice(0, MAX); poner(t, va, n); setSalida(null); void traducir(corto, va, new Set()); };
    const abrir = async (b: Blob, n: string) => { try { const t = new TextDecoder("utf-8", { fatal: true }).decode(await b.arrayBuffer()); if (t.includes("\0")) throw new Error(); llega(t.replace(/^\uFEFF/, ""), n); } catch { setFase({ t: "error", mensaje: "Ese archivo no es de texto. Sirven .txt, .md, .srt y .vtt." }); } };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void abrir(f, f.name); };
    useLlegada("traduce", (l) => {
        const g = l.datos as Guardada | undefined;
        if (!g) return void abrir(l.archivo, l.nombre);
        setTexto(g.texto); setSentido(g.sentido); setSin(new Set(g.sin)); setSalida({ de: g.texto, sentido: g.sentido, texto: g.salida, completa: true, ficha: l.ficha });
    });

    const antes = useMemo(() => (sentido === "es-en" ? alNeutro(texto, sin).cambios : []), [texto, sentido, sin]);
    const chileno = useMemo(() => (salida?.sentido === "en-es" ? alChileno(salida.texto, sin) : null), [salida, sin]);
    const final = salida ? chileno?.texto ?? salida.texto : "";
    const cambios: Cambio[] = sentido === "es-en" ? antes : salida?.sentido === "en-es" ? chileno?.cambios ?? [] : [];
    const apagados = [...sin];
    const cambiar = (clave: string) => {
        const n = new Set(sin); if (!n.delete(clave)) n.add(clave);
        setSin(n);
        // Hacia el español el cambio va sobre lo ya traducido; hacia el inglés hay que volver a traducir.
        if (sentido === "es-en" && salida) void traducir(texto, sentido, n);
    };
    const invertir = () => { const s = alReves(sentido), t = salida?.completa && salida.de === texto ? final : texto; poner(t, s); setSalida(null); setVuelta(null); if (t.trim() && abiertos.current.size) void traducir(t, s, new Set()); };
    const deVuelta = async () => {
        if (!salida) return; const de = final; setVuelta("va");
        try { const r = await pasar(de, alReves(salida.sentido), () => {}); setFase({ t: "quieto" }); setVuelta(r === null ? null : { de, texto: r }); } catch { setVuelta(null); setFase({ t: "error", mensaje: "No se pudo traducir de vuelta. Revisa la conexión y vuelve a intentarlo." }); }
    };
    const oir = () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(final); u.voice = voz; u.lang = voz!.lang; speechSynthesis.speak(u); };
    const copiar = async () => { try { await navigator.clipboard.writeText(final); setAviso("Copiado."); } catch { setAviso("El navegador no dejó copiar. Baja el archivo."); } };
    const extension = /\.(srt|vtt|md)$/i.exec(nombre)?.[0] ?? ".txt", base = nombre ? nombreBase(nombre) : "traduccion", ocupado = fase.t === "modelo";
    const otro = parece(texto), alRevesDe = otro && otro !== sentido.slice(0, 2);

    return (
        <div className="ia-caso td">
            <div className="td-cab">
                <p><b>{idioma.de}</b> a <b>{idioma.a.toLowerCase()}</b></p>
                <button type="button" className="boton linea chico" onClick={invertir}>Cambiar: de {idioma.a.toLowerCase()} a {idioma.de.toLowerCase()}</button>
            </div>
            <div className="td-dos">
                <div className="td-lado">
                    <label htmlFor="td-texto">Tu texto</label>
                    <textarea id="td-texto" value={texto} lang={idioma.lang} maxLength={MAX} rows={7} placeholder={sentido === "es-en" ? "Escribe o pega un texto en español" : "Escribe o pega un texto en inglés"} onChange={(e) => { setTexto(e.target.value); if (!e.target.value.trim()) setSalida(null); }} />
                    {alRevesDe && <p className="ia-nota" role="status">Parece que está en {otro === "en" ? "inglés" : "español"}. <button type="button" className="td-enlace" onClick={() => llega(texto, nombre, alReves(sentido))}>Traducirlo al {otro === "en" ? "español" : "inglés"}</button></p>}
                </div>
                <div className="td-lado">
                    <h3 id="td-sale">En {idioma.a.toLowerCase()}</h3>
                    <div className="td-salida" lang={idioma.langSale} role="group" aria-labelledby="td-sale" tabIndex={0} data-vieja={(salida && (salida.de !== texto || !salida.completa)) || undefined}>{final || <span lang="es">Aquí sale la traducción.</span>}</div>
                </div>
            </div>
            <div className="ia-estado" role="status">
                {fase.t === "modelo" && <><p>Bajando el traductor: {megas(fase.cargado)} de {megas(fase.total)}</p><progress max={fase.total} value={fase.cargado} aria-label="Descarga del traductor" /></>}
                {fase.t === "traduciendo" && fase.va > 0 && fase.va < 1 && <><p>Traduciendo</p><progress max={1} value={fase.va} aria-label="Traducción en curso" /></>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>
            <div className="ia-acciones">
                <button type="button" className="boton lleno" onClick={() => void traducir()} disabled={ocupado || !texto.trim()}>Traducir</button>
                <button type="button" className="boton linea" onClick={() => archivo.current?.click()} disabled={ocupado}>Abrir un texto o subtítulos</button>
                {!texto && <button type="button" className="boton linea" onClick={() => llega(EJEMPLOS[sentido], "", sentido)} disabled={ocupado}>Probar con un ejemplo</button>}
                <input ref={archivo} type="file" accept=".txt,.md,.srt,.vtt,text/plain" hidden onChange={alElegir} />
            </div>
            <p className="ia-nota">La primera vez baja el traductor (unos {PESO_MB}&nbsp;MB) y queda guardado; después traduce mientras escribes. El texto no sale de tu equipo.</p>

            {(cambios.length > 0 || apagados.length > 0) && (
                <div className="td-cambios" role="group" aria-labelledby="td-cambios-t">
                    <h3 id="td-cambios-t">{sentido === "es-en" ? "Lo que se cambió antes de traducir" : "Lo que se pasó al español de Chile"}</h3>
                    <ul>
                        {cambios.map((c) => <li key={c.clave}><span>{c.de}</span> por <b>{c.a}</b> <button type="button" className="td-enlace" onClick={() => cambiar(c.clave)}>Dejarlo como estaba<span className="ia-oculto">: {c.de}</span></button></li>)}
                        {apagados.map((k) => <li key={k} data-fuera=""><span>{k}</span> quedó igual <button type="button" className="td-enlace" onClick={() => cambiar(k)}>Volver a cambiarlo<span className="ia-oculto">: {k}</span></button></li>)}
                    </ul>
                </div>
            )}

            {salida?.completa && (
                <>
                    <div className="ia-acciones">
                        <button type="button" className="boton linea" onClick={() => void copiar()}>Copiar</button>
                        <button type="button" className="boton linea" onClick={() => bajarTexto(`${base}-${salida.sentido.slice(3)}${extension}`, final, extension === ".srt" ? "application/x-subrip" : "text/plain")}>Bajar {extension}</button>
                        {voz && <button type="button" className="boton linea" onClick={oir}>Escuchar</button>}
                        <button type="button" className="boton linea" onClick={() => void deVuelta()} disabled={vuelta === "va"}>Traducirlo de vuelta</button>
                    </div>
                    <p className="ia-nota" role="status">{aviso}</p>
                    {vuelta && vuelta !== "va" && vuelta.de === final
                        ? <div className="td-vuelta"><h3>De vuelta, dice</h3><p lang={IDIOMA[alReves(salida.sentido)].langSale}>{vuelta.texto}</p><p className="ia-nota">Si aquí falta algo o cambió el sentido, escribe esa frase de otra manera.</p></div>
                        : <p className="ia-nota">«Traducirlo de vuelta» sirve para comprobar sin saber el otro idioma. Usa el modelo contrario: otros {OTRO_MB}&nbsp;MB, una vez.</p>}
                    <Despues caso="traduce" resultado={salida.de} version={final} ficha={salida.ficha} pieza={() => ({
                        titulo: nombre ? base : texto.trim().split("\n")[0]!.slice(0, 70), texto: `${texto.trim()}\n\n${final.trim()}`, datos: { texto, sentido, salida: salida.texto, sin: [...sin] } satisfies Guardada,
                    })} />
                </>
            )}
        </div>
    );
}
