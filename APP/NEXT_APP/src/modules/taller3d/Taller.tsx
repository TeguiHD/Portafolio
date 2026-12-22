"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MOVIMIENTO, sinMovimiento } from "@/lib/movimiento";
import { esDeNoche } from "@/lib/sol";
import { useCopiar } from "@/lib/tools/copiar";
import { COSAS, cosa, crearTrabajador, medida, modesto, puede, vestido } from "@/modules/esquina/equipo";
import { escucharGestos } from "@/modules/esquina/gestos";
import type { AlTrabajador, DelTrabajador } from "@/modules/esquina/protocolo";
import { TEMPORADAS, type Temporada } from "@/modules/temporadas/calendario";
import "@/modules/esquina/esquina.css";
import { CAPAS, EN_LA_MESA, MODELO, POSTER, POSTER_ALTO, POSTER_ANCHO, RESPONDEN } from "./datos";

const LOCALES = [[-1, "Toda la esquina"], [0, "Florería"], [1, "Oficinas"], [2, "Taller"]] as const;
const ORDEN: Temporada[] = ["fiestas-patrias", "halloween", "navidad", "anio-nuevo", "san-valentin", "pascua"];
/** El letrero de la florería: lo que cabe en el paño, igual que en la escena. */
const LARGO_LETRERO = 18;
/** El nombre del enlace compartido va después del #: el navegador no se lo manda al servidor. */
const CLAVE_ENLACE = "letrero";
/** Las cosas que quedan en uno de dos estados: su botón dice si están puestas. */
const DOS_ESTADOS: Record<string, string> = { toldo: "abierto", cortina: "abierto", farol: "prendido", ventanas: "prendido" };

const enlaceCon = (nombre: string) => `${location.origin}${location.pathname}#${new URLSearchParams({ [CLAVE_ENLACE]: nombre })}`;
const nombreCapa = (v: number) => (Number.isInteger(v) ? CAPAS[v].nombre : `Entre ${CAPAS[Math.floor(v)].nombre.toLowerCase()} y ${CAPAS[Math.ceil(v)].nombre.toLowerCase()}`);

function bajar(datos: BlobPart, tipo: string, nombre: string) {
    const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a");
    a.href = url; a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * El taller de /3d: la misma esquina de la portada, con todo lo que se le puede hacer a mano y también en botones (así sirve con
 * teclado y con lector de pantalla). Dibuja en un Worker; si el equipo no puede, queda la imagen y el modelo para descargar.
 */
export function Taller() {
    const marco = useRef<HTMLDivElement>(null), decir = useRef<(m: AlTrabajador) => void>(() => {});
    const [estado, setEstado] = useState<"cargando" | "lista" | "sin">("cargando");
    const [capa, setCapa] = useState(4), [noche, setNoche] = useState(false), [fiesta, setFiesta] = useState<Temporada | "">(""), [enfoque, setEnfoque] = useState(-1);
    const [letrero, setLetrero] = useState(""), [tocadas, setTocadas] = useState<ReadonlySet<string>>(new Set()), [puestas, setPuestas] = useState<Record<string, boolean>>({ toldo: true });
    const [haciendo, setHaciendo] = useState<"malla" | "foto" | null>(null), [aviso, setAviso] = useState("");
    const { copiado, fallo, copiar } = useCopiar(2400);
    const nivel = useRef({ ahora: 4, meta: 4, id: 0 }), ambiente = useRef<{ noche: boolean; temporada: Temporada | null }>({ noche: false, temporada: null });

    useEffect(() => {
        const m = marco.current;
        if (!m) return;
        if (!puede()) { queueMicrotask(() => setEstado("sin")); return; }
        let trabajador: ReturnType<typeof crearTrabajador> | null = null, visible = false, lista = false, terminado = false, previa = "";
        const c = document.createElement("canvas"), html = document.documentElement, niv = nivel.current;
        c.className = "t3-lienzo"; c.setAttribute("aria-hidden", "true"); c.dataset.estado = "cargando";
        const enviar = (msj: AlTrabajador, transferir?: Transferable[]) => trabajador?.decir(msj, transferir);
        const caer = () => { if (terminado) return; terminado = true; trabajador?.cerrar(); trabajador = null; c.remove(); setEstado("sin"); };
        const anima = () => enviar({ t: "anima", si: visible && lista && !document.hidden && !sinMovimiento() });
        const alMensaje = (r: DelTrabajador) => {
            if (terminado) return;
            if (r.t === "falla") caer();
            else if (r.t === "lista") {
                lista = true; c.dataset.estado = "lista"; setEstado("lista"); anima();
                const n = new URLSearchParams(location.hash.slice(1)).get(CLAVE_ENLACE)?.slice(0, LARGO_LETRERO);
                if (n) { setLetrero(n); enviar({ t: "rotula", texto: n }); }
            } else if (r.t === "accion") {
                const id = cosa(r.id), x = RESPONDEN.find((q) => q.id === id);
                setTocadas((v) => (v.has(id) ? v : new Set(v).add(id)));
                if (x) setAviso(`${x.nombre} ${x.hace}.`);
                // Al terminar el movimiento más largo, los botones de dos estados dicen cómo quedó cada cosa.
                setTimeout(() => enviar({ t: "pide", que: "objetos" }), 2600);
            } else if (r.t === "objetos") setPuestas(Object.fromEntries(Object.entries(DOS_ESTADOS).map(([id, si]) => [id, id === "ventanas" ? r.lista.filter((o) => o.id.startsWith("ventana:")).every((o) => o.estado === si) : r.lista.find((o) => o.id === id)?.estado === si])));
            else if (r.t === "enfoque") { setEnfoque(r.k); c.dataset.enfoque = String(r.k); }
            else if (r.t === "hora") { ambiente.current.noche = r.noche; setNoche(r.noche); }
            else if (r.t === "sobre") { if (r.id || r.k >= 0) c.dataset.toca = ""; else delete c.dataset.toca; }
            else if (r.t === "foto") { setHaciendo(null); bajar(r.blob, "image/png", "esquina.png"); }
            else if (r.t === "malla") void import("./glb").then(({ glb }) => { bajar(glb(r.malla), "model/gltf-binary", "esquina.glb"); }).catch(() => setAviso("No se pudo armar el archivo. Prueba otra vez.")).finally(() => setHaciendo(null));
        };
        const arrancar = () => {
            m.append(c);
            const t = html.dataset.temporada, temporada = t && t in TEMPORADAS ? (t as Temporada) : null, n = esDeNoche(new Date());
            ambiente.current = { noche: n, temporada }; setNoche(n); setFiesta(temporada ?? "");
            try { trabajador = crearTrabajador(c, alMensaje); } catch { caer(); return; }
            const { ancho, alto, dpr, paso } = medida(m), { fuera } = trabajador;
            previa = `${ancho}x${alto}@${dpr}`;
            enviar({ t: "iniciar", lienzo: fuera, ancho, alto, dpr, paso, modesto: modesto(), sel: -1, anima: false, noche: n, tema: vestido().tema, temporada }, [fuera]);
        };
        decir.current = enviar;

        const enGesto = escucharGestos(c, {
            puede: () => lista,
            alAgarrar: () => enviar({ t: "cursor", punto: null, nx: 0, ny: 0 }),
            alGirar: (dx, dy) => enviar({ t: "gira", dx, dy }),
            alSoltar: () => enviar({ t: "suelta" }),
            alTocar: (x, y, dedo) => enviar({ t: "toque", x, y, dedo }),
        });
        c.addEventListener("pointermove", (e) => {
            if (e.pointerType === "touch" || enGesto() || !lista) return;
            const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
            enviar({ t: "cursor", punto: [x, y], nx: (x / b.width) * 2 - 1, ny: (y / b.height) * 2 - 1 });
        });
        c.addEventListener("pointerleave", () => { if (!enGesto()) enviar({ t: "cursor", punto: null, nx: 0, ny: 0 }); });
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !trabajador && !terminado) arrancar(); else anima(); }, { rootMargin: "120px" });
        const ro = new ResizeObserver(() => {
            if (!lista) return;
            const { ancho, alto, dpr, paso } = medida(m), clave = `${ancho}x${alto}@${dpr}`;
            if (clave !== previa) { previa = clave; enviar({ t: "medida", ancho, alto, dpr, paso }); }
        });
        const mo = new MutationObserver(() => enviar({ t: "aspecto", tema: vestido().tema, ...ambiente.current }));
        const quieto = matchMedia("(prefers-reduced-motion: reduce)");
        io.observe(m); ro.observe(m); mo.observe(html, { attributes: true, attributeFilter: ["data-tema"] });
        document.addEventListener("visibilitychange", anima); window.addEventListener(MOVIMIENTO, anima); quieto.addEventListener("change", anima);
        return () => {
            terminado = true; cancelAnimationFrame(niv.id); decir.current = () => {};
            io.disconnect(); ro.disconnect(); mo.disconnect();
            document.removeEventListener("visibilitychange", anima); window.removeEventListener(MOVIMIENTO, anima); quieto.removeEventListener("change", anima);
            trabajador?.cerrar(); c.remove();
        };
    }, []);

    /** La capa se barre de una a otra; con menos movimiento, cambia de golpe. */
    const irACapa = useCallback((v: number) => {
        const n = nivel.current;
        setCapa(v); n.meta = v; cancelAnimationFrame(n.id);
        if (sinMovimiento()) { n.ahora = v; decir.current({ t: "capa", v }); return; }
        let antes = performance.now();
        const cuadro = (ms: number) => {
            const dt = Math.min(60, ms - antes) / 1000, falta = n.meta - n.ahora; antes = ms;
            const avance = Math.sign(falta) * Math.min(Math.abs(falta), Math.max(1.1, Math.abs(falta) * 3) * dt);
            n.ahora = Math.abs(falta) < 0.004 ? n.meta : n.ahora + avance;
            decir.current({ t: "capa", v: n.ahora });
            if (n.ahora !== n.meta) n.id = requestAnimationFrame(cuadro);
        };
        n.id = requestAnimationFrame(cuadro);
    }, []);
    const vestir = (v: Partial<{ noche: boolean; temporada: Temporada | null }>) => { Object.assign(ambiente.current, v); decir.current({ t: "aspecto", tema: vestido().tema, ...ambiente.current }); };
    const rotular = (v: string) => { setLetrero(v); decir.current({ t: "rotula", texto: v.trim() || null }); };
    const pedir = (que: "malla" | "foto") => { setHaciendo(que); decir.current({ t: "pide", que }); };

    const lista = estado === "lista", actual = CAPAS[Math.round(capa)];
    return (
        <div className="t3" data-estado={estado} data-tocadas={tocadas.size}>
            <div className="t3-escena">
                <div ref={marco} className="t3-maqueta">
                    <img src={POSTER} width={POSTER_ANCHO} height={POSTER_ALTO} alt="Maqueta 3D de una esquina chilena: una florería, un edificio de oficinas y un taller, con un colectivo en la calle y un volantín en los cables." fetchPriority="high" decoding="async" />
                </div>
                <p className="t3-pie">{lista ? "Gírala y toca lo que quieras: todo responde." : estado === "sin" ? "Este equipo no puede mover la maqueta, pero sí descargarla." : "Armando la maqueta"}</p>
            </div>

            <fieldset className="t3-panel" disabled={!lista}>
                <legend className="sr-only">Lo que puedes cambiar en la maqueta</legend>
                <div className="t3-capas">
                    <label htmlFor="t3-capa">De la malla a la luz</label>
                    <input id="t3-capa" type="range" min={0} max={4} step={0.25} value={capa} aria-valuetext={nombreCapa(capa)} aria-describedby="t3-capa-texto"
                        style={{ "--lleno": `${capa * 25}%` } as CSSProperties} onChange={(e) => irACapa(Number(e.target.value))} />
                    <div className="t3-topes">{CAPAS.map((c, i) => <button key={c.nombre} type="button" aria-pressed={capa === i} onClick={() => irACapa(i)}>{c.nombre}</button>)}</div>
                    <p id="t3-capa-texto">{actual.corto}</p>
                </div>

                <div className="t3-letrero">
                    <label htmlFor="t3-nombre">El letrero, con tu nombre</label>
                    <input id="t3-nombre" type="text" value={letrero} maxLength={LARGO_LETRERO} placeholder="Las Camelias" autoComplete="off" spellCheck={false} onChange={(e) => rotular(e.target.value)} onFocus={() => { if (enfoque !== 0) decir.current({ t: "enfoca", k: 0 }); }} />
                    <button type="button" className="t3-enlace" disabled={!letrero.trim()} onClick={() => void copiar(enlaceCon(letrero.trim()))}>{copiado ? "Enlace copiado" : fallo ? "No se pudo copiar" : "Copiar enlace con este letrero"}</button>
                </div>

                <div className="t3-dos">
                    <div role="radiogroup" aria-labelledby="t3-hora">
                        <span id="t3-hora" className="t3-rotulo">Hora</span>
                        <div className="t3-opciones">{([[false, "Día"], [true, "Noche"]] as const).map(([v, n]) => <label key={n}><input type="radio" name="t3-hora" checked={noche === v} onChange={() => { setNoche(v); vestir({ noche: v }); }} /><span>{n}</span></label>)}</div>
                    </div>
                    <div>
                        <label htmlFor="t3-fiesta" className="t3-rotulo">Temporada</label>
                        <select id="t3-fiesta" value={fiesta} onChange={(e) => { const v = e.target.value as Temporada | ""; setFiesta(v); vestir({ temporada: v || null }); }}>
                            <option value="">Ninguna</option>
                            {ORDEN.map((t) => <option key={t} value={t}>{TEMPORADAS[t].nombre}</option>)}
                        </select>
                    </div>
                </div>

                <div role="radiogroup" aria-labelledby="t3-mirar">
                    <span id="t3-mirar" className="t3-rotulo">Acercarse</span>
                    <div className="t3-opciones">{LOCALES.map(([k, n]) => <label key={k}><input type="radio" name="t3-mirar" checked={enfoque === k} onChange={() => decir.current({ t: "enfoca", k })} /><span>{n}</span></label>)}</div>
                </div>
            </fieldset>

            <div className="t3-cosas" role="group" aria-labelledby="t3-cosas">
                <p id="t3-cosas" className="t3-rotulo">Todo responde <span>{tocadas.size === COSAS.length ? "Las encontraste todas" : `${tocadas.size} de ${COSAS.length}`}</span></p>
                <div>{RESPONDEN.map((x) => (
                    <button key={x.id} type="button" disabled={!lista} data-tocada={tocadas.has(x.id) ? "" : undefined} aria-pressed={x.id in DOS_ESTADOS ? !!puestas[x.id] : undefined}
                        onClick={() => { decir.current({ t: "acciona", id: x.id }); }}>
                        <b>{x.nombre}</b> <span>{x.hace}</span>
                    </button>
                ))}</div>
                <p className="sr-only" role="status">{aviso}</p>
            </div>

            <div className="t3-llevar">
                <p className="t3-rotulo">Llévatela</p>
                {estado === "sin" ? <a className="boton lleno" href={MODELO} download="esquina.glb">Descargar el modelo (GLB)</a> : (
                    <>
                        <button type="button" className="boton lleno" disabled={!lista || haciendo !== null} onClick={() => pedir("malla")}>{haciendo === "malla" ? "Armando el archivo" : "Descargar el modelo (GLB)"}</button>
                        <button type="button" className="boton linea" disabled={!lista || haciendo !== null} onClick={() => pedir("foto")}>{haciendo === "foto" ? "Sacando la foto" : "Descargar una imagen (PNG)"}</button>
                    </>
                )}
                <a className="enlace-ir" href={EN_LA_MESA}>Verla sobre tu mesa, con el teléfono</a>
                <p>El modelo sale con tu letrero y se abre en Blender. La imagen viene sin fondo, lista para una presentación.</p>
            </div>
        </div>
    );
}
