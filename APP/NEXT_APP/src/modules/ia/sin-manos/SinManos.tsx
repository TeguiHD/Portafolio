"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDocumentoPropio } from "../comun";
import { Despues } from "../guardado/Despues";
import { abrirCara, type Cara } from "../titere/cara";
import { escribir, Gesto, Permanencia, puntero, sugerir, type Accion } from "./manos";
import { PALABRAS } from "./palabras";

/**
 * «Sin manos»: escribir y hablar moviendo la cabeza. MediaPipe sigue la cara (como en Títere), la cabeza mueve un puntero sobre
 * el tablero y se elige quedándose quieto, abriendo la boca o cerrando los ojos. Lo escrito se lee en voz alta con la voz del
 * equipo. El tablero también funciona con el mouse, el dedo o el teclado.
 */
export const FRASES = [
    "Sí", "No", "Gracias", "Espera un momento", "Tengo sed", "Tengo hambre", "Me duele", "Quiero ir al baño",
    "Tengo frío", "Tengo calor", "Quiero cambiar de posición", "Estoy bien", "Llama a alguien, por favor", "No entiendo", "Repite, por favor", "Te quiero",
];
const FILAS = ["abcdefg", "hijklmn", "ñopqrst", "uvwxyz,"];
type Modo = "quieto" | "boca" | "ojos";
type Estado = { t: "apagada" } | { t: "abriendo" } | { t: "lista"; cara: boolean } | { t: "error"; mensaje: string };

/** Dice la frase con una voz que ya está en el equipo: las demás mandan el texto a un servidor. Sin ninguna, devuelve false y la frase queda escrita en grande. */
const decir = (texto: string): boolean => {
    if (!texto.trim()) return true;
    if (typeof speechSynthesis === "undefined") return false;
    speechSynthesis.cancel();
    const voces = speechSynthesis.getVoices().filter((v) => v.localService), voz = voces.find((v) => v.lang === "es-CL") ?? voces.find((v) => v.lang.startsWith("es-4") || v.lang === "es-MX") ?? voces.find((v) => v.lang.startsWith("es"));
    if (!voz) return false;
    const u = new SpeechSynthesisUtterance(texto); u.voice = voz; u.lang = voz.lang; speechSynthesis.speak(u); return true;
};

export function SinManos() {
    useDocumentoPropio("/ia/sin-manos");
    const [texto, setTexto] = useState("");
    const [vista, setVista] = useState<"letras" | "frases">("frases");
    const [modo, setModo] = useState<Modo>("quieto");
    const [espera, setEspera] = useState(1.2);
    const [sensibilidad, setSensibilidad] = useState(1.2);
    const [estado, setEstado] = useState<Estado>({ t: "apagada" });
    const [elegida, setElegida] = useState<string | null>(null), [muda, setMuda] = useState(false);
    const hablar = (t: string) => setMuda(!decir(t));
    const video = useRef<HTMLVideoElement>(null);
    const tablero = useRef<HTMLDivElement>(null);
    const punto = useRef<HTMLSpanElement>(null);
    const cara = useRef<Cara | null>(null);
    const turno = useRef(0);
    const ajustes = useRef({ modo, espera, sensibilidad });
    ajustes.current = { modo, espera, sensibilidad };

    const hacer = (a: Accion, id: string) => {
        setTexto((t) => escribir(t, a));
        setElegida(id); setTimeout(() => setElegida((x) => (x === id ? null : x)), 350);
    };

    useEffect(() => () => { turno.current++; cara.current?.cerrar(); cara.current = null; speechSynthesis?.cancel(); }, []);

    async function encender() {
        const mio = ++turno.current;
        setEstado({ t: "abriendo" });
        let c: Cara | null;
        try { c = await abrirCara(video.current!, () => turno.current === mio); }
        catch (e) {
            const n = (e as DOMException)?.name;
            if (turno.current === mio) setEstado({ t: "error", mensaje: n === "NotAllowedError" ? "El navegador no dio permiso para usar la cámara." : n === "NotFoundError" ? "No se encontró una cámara." : "No se pudo cargar el modelo de la cara. Revisa la conexión y vuelve a intentarlo." });
            return;
        }
        if (!c || turno.current !== mio) return;
        cara.current = c;
        setEstado({ t: "lista", cara: false });
        const quieto = new Permanencia(ajustes.current.espera * 1000), gesto = new Gesto();
        let x = 0.5, y = 0.5, antes = performance.now(), visto = false, mirada: HTMLElement | null = null;
        const vuelta = () => {
            if (turno.current !== mio) return;
            const ahora = performance.now(), dt = Math.min(0.1, (ahora - antes) / 1000), g = c.gesto(), t = tablero.current, a = ajustes.current; antes = ahora;
            if (!!g !== visto) { visto = !!g; setEstado({ t: "lista", cara: visto }); }
            if (g && t) {
                const [px, py] = puntero(g.giro, a.sensibilidad), k = 1 - Math.exp(-dt * 9);
                x += (px - x) * k; y += (py - y) * k;
                punto.current?.style.setProperty("--x", x.toFixed(4)); punto.current?.style.setProperty("--y", y.toFixed(4));
                const r = t.getBoundingClientRect(), bajo = document.elementFromPoint(r.left + x * r.width, r.top + y * r.height)?.closest<HTMLElement>("[data-tecla]") ?? null;
                if (bajo !== mirada) { mirada?.removeAttribute("data-mira"); mirada?.style.removeProperty("--avance"); bajo?.setAttribute("data-mira", ""); mirada = bajo; }
                quieto.ms = a.espera * 1000;
                let elegir = false;
                if (a.modo === "quieto") { const q = quieto.mirar(bajo?.dataset.tecla ?? null, ahora); bajo?.style.setProperty("--avance", q.avance.toFixed(3)); elegir = !!q.elegida; }
                else if (a.modo === "boca") elegir = gesto.boca(g.boca, ahora);
                else elegir = gesto.ojos((g.ojoI + g.ojoD) / 2, ahora);
                if (elegir && bajo && !(bajo as HTMLButtonElement).disabled) bajo.click();
            }
            requestAnimationFrame(vuelta);
        };
        requestAnimationFrame(vuelta);
    }
    const apagar = () => { turno.current++; cara.current?.cerrar(); cara.current = null; setEstado({ t: "apagada" }); tablero.current?.querySelector("[data-mira]")?.removeAttribute("data-mira"); };

    const fragmento = texto.match(/[^\s]*$/)?.[0] ?? "", sugeridas = sugerir(fragmento, PALABRAS, 4);
    const encendida = estado.t === "lista" || estado.t === "abriendo";

    return (
        <div className="ia-caso sm-caso">
            <div className="sm-arriba">
                <output className="sm-texto" aria-live="polite" aria-label="Lo escrito">{texto || <span>Lo que escribas aparece aquí.</span>}</output>
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => hablar(texto)} disabled={!texto.trim()}>Decirlo en voz alta</button>
                    <button type="button" className="boton linea" onClick={() => setTexto("")} disabled={!texto}>Borrar todo</button>
                </div>
                {muda && <p className="ia-nota" role="status">Este navegador no trae una voz en español propia: muestra la frase en la pantalla.</p>}
                {texto.trim() && <Despues caso="sin-manos" resultado="texto" version={texto} pieza={() => ({ titulo: texto.trim().slice(0, 60), texto: texto.trim() })} />}
            </div>

            <div className="sm-mesa">
                <div className="sm-lado">
                    <div className="sm-camara" data-encendida={encendida || undefined}>
                        <video ref={video} playsInline muted aria-hidden="true" />
                        {estado.t !== "lista" && <p>{estado.t === "abriendo" ? "Abriendo la cámara…" : "Cámara apagada"}</p>}
                        {estado.t === "lista" && <p className="sm-cara" data-visto={estado.cara || undefined}>{estado.cara ? "Se ve tu cara" : "No se ve una cara"}</p>}
                    </div>
                    <div className="ia-acciones">
                        {encendida
                            ? <><button type="button" className="boton linea chico" onClick={apagar}>Apagar la cámara</button><button type="button" className="boton linea chico" onClick={() => cara.current?.centrar()} disabled={estado.t !== "lista"}>Mirar al frente y centrar</button></>
                            : <button type="button" className="boton lleno" onClick={() => void encender()}>Usar la cámara</button>}
                    </div>
                    {estado.t === "error" && <p className="ia-error" role="alert">{estado.mensaje}</p>}
                    <fieldset className="sm-ajuste">
                        <legend>Para elegir</legend>
                        <div className="ia-opciones">
                            {([["quieto", "Quedarse quieto"], ["boca", "Abrir la boca"], ["ojos", "Cerrar los ojos"]] as const).map(([v, n]) => (
                                <label key={v}><input type="radio" name="sm-modo" value={v} checked={modo === v} onChange={() => setModo(v)} /><span>{n}</span></label>
                            ))}
                        </div>
                    </fieldset>
                    {modo === "quieto" && (
                        <label className="ia-rango"><span>Espera</span><input type="range" min={0.6} max={2.5} step={0.1} value={espera} onChange={(e) => setEspera(Number(e.target.value))} /><span>{espera.toLocaleString("es-CL")} s</span></label>
                    )}
                    <label className="ia-rango"><span>Sensibilidad</span><input type="range" min={0.6} max={2.4} step={0.1} value={sensibilidad} onChange={(e) => setSensibilidad(Number(e.target.value))} /><span>{sensibilidad.toLocaleString("es-CL")}</span></label>
                    <p className="ia-nota">Gira la cabeza para mover el punto. La cámara y el modelo de la cara (unos 4&nbsp;MB) se quedan en tu equipo: no se graba ni se envía nada.</p>
                </div>

                <div className="sm-panel">
                    <div className="ia-opciones sm-vistas" role="radiogroup" aria-label="Tablero">
                        <label><input type="radio" name="sm-vista" checked={vista === "frases"} onChange={() => setVista("frases")} /><span>Frases</span></label>
                        <label><input type="radio" name="sm-vista" checked={vista === "letras"} onChange={() => setVista("letras")} /><span>Letras</span></label>
                    </div>
                    <div ref={tablero} className="sm-tablero" data-vista={vista}>
                        {encendida && <span ref={punto} className="sm-punto" aria-hidden="true" />}
                        {vista === "frases" ? (
                            <div className="sm-frases">
                                {FRASES.map((f) => <Tecla key={f} id={`f-${f}`} elegida={elegida} onClick={() => { hacer({ tipo: "frase", valor: f }, `f-${f}`); hablar(f); }}>{f}</Tecla>)}
                            </div>
                        ) : (
                            <>
                                <div className="sm-sugeridas">
                                    {sugeridas.map((w) => <Tecla key={w} id={`p-${w}`} elegida={elegida} onClick={() => hacer({ tipo: "palabra", valor: w }, `p-${w}`)}>{w}</Tecla>)}
                                </div>
                                <div className="sm-letras">
                                    {FILAS.join("").split("").map((l) => <Tecla key={l} id={`l-${l}`} elegida={elegida} onClick={() => hacer({ tipo: "letra", valor: l }, `l-${l}`)}>{l}</Tecla>)}
                                </div>
                                <div className="sm-especiales">
                                    <Tecla id="espacio" elegida={elegida} onClick={() => hacer({ tipo: "espacio" }, "espacio")}>Espacio</Tecla>
                                    <Tecla id="borrar" elegida={elegida} onClick={() => hacer({ tipo: "borrar" }, "borrar")} disabled={!texto}>Borrar</Tecla>
                                    <Tecla id="decir" elegida={elegida} onClick={() => hablar(texto)} disabled={!texto.trim()}>Decir</Tecla>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Tecla({ id, elegida, onClick, disabled, children }: { id: string; elegida: string | null; onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return <button type="button" className="sm-tecla" data-tecla={id} data-elegida={elegida === id || undefined} onClick={onClick} disabled={disabled}>{children}</button>;
}
