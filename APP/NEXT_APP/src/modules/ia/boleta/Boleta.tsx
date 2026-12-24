"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { bajarTexto, megas } from "../comun";
import { FotoGrande, fotoDe } from "../foto";
import { csv, entender, lineas, pesos, revisar, type Boleta as Datos, type Detalle, type Renglon } from "./leer";

/**
 * «Boleta»: una foto pasa a una tabla con sus productos, el IVA y el total, y las cuentas dicen si se leyó bien. El modelo corre en
 * un Worker (public/ia/boleta.worker.js); qué es cada línea lo decide leer.ts. La foto no sale del equipo.
 */
const PESO_MB = 21, EJEMPLO = "/ia/boleta-ejemplo.jpg", LADO = 2000, TOPE = 20;

type Caja = Pick<Renglon, "x" | "y" | "largo" | "alto" | "giro">;
/** Una foto y lo que se sacó de ella. `datos` es null mientras se lee: ahí se muestra lo que se va entendiendo. */
interface Hoja { id: number; nombre: string; url: string; ancho: number; alto: number; cajas: Caja[]; renglones: (Renglon | null)[]; datos: Datos | null; mal?: string }
type Mensaje =
    | { tipo: "progreso"; cargado: number } | { tipo: "listo" } | { tipo: "cajas"; id: number; cajas: Caja[] }
    | { tipo: "renglon"; id: number; n: number; texto: string; seguro: number } | { tipo: "leida"; id: number } | { tipo: "error"; id?: number; mensaje: string };

const NADA: Renglon = { x: 0, y: 0, largo: 1, alto: 1, giro: 0, texto: "", seguro: 0 };
const entendida = (h: Hoja) => entender(lineas(h.renglones.map((r) => r ?? NADA)));
const aNumero = (s: string) => { const n = s.replace(/[^\d-]/g, "").replace(/(?!^)-/g, ""); return n && n !== "-" ? Number(n.slice(0, 11)) : null; };
let cuenta = 0;

/** Un monto que se escribe suelto y se muestra con puntos al salir. */
function Monto({ valor, nombre, alCambiar }: { valor: number | null; nombre: string; alCambiar: (n: number | null) => void }) {
    // Al entrar no se toca lo escrito: cambiarlo ahí mueve el cursor y borra la selección.
    const [escribe, setEscribe] = useState<string | null>(null), puesto = valor === null ? "" : valor.toLocaleString("es-CL");
    return <input type="text" inputMode="numeric" autoComplete="off" className="bo-monto" aria-label={nombre} value={escribe ?? puesto}
        onFocus={() => setEscribe(puesto)} onBlur={() => setEscribe(null)} onChange={(e) => { setEscribe(e.target.value); alCambiar(aNumero(e.target.value)); }} />;
}

export function Boleta() {
    const [hojas, setHojas] = useState<Hoja[]>([]), [cual, setCual] = useState(0), [baja, setBaja] = useState<number | null>(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [encima, setEncima] = useState(false), [marca, setMarca] = useState<number[]>([]);
    const archivo = useRef<HTMLInputElement>(null), worker = useRef<Worker | null>(null), cola = useRef<{ id: number; fuente: Blob }[]>([]), leyendo = useRef(0), vivo = useRef(true), recibir = useRef<(m: Mensaje) => void>(() => {}), urls = useRef(new Set<string>());
    const hoja = hojas.find((h) => h.id === cual) ?? hojas[0], enLectura = !!hoja && !hoja.datos && !hoja.mal, ocupado = hojas.some((h) => !h.datos && !h.mal);
    const cambiar = (id: number, f: (h: Hoja) => Hoja) => setHojas((hs) => hs.map((h) => (h.id === id ? f(h) : h)));

    useEffect(() => {
        vivo.current = true; const creadas = urls.current;
        return () => { vivo.current = false; worker.current?.terminate(); worker.current = null; for (const u of creadas) URL.revokeObjectURL(u); creadas.clear(); };
    }, []);

    recibir.current = (m) => {
        if (!vivo.current) return;
        if (m.tipo === "progreso") { setBaja(m.cargado); return; }
        if (m.tipo === "listo") { setBaja(null); return; }
        if (m.id !== leyendo.current) return;
        if (m.tipo === "cajas") cambiar(m.id, (h) => ({ ...h, cajas: m.cajas, renglones: m.cajas.map(() => null) }));
        else if (m.tipo === "renglon") cambiar(m.id, (h) => ({ ...h, renglones: h.renglones.map((r, i) => (i === m.n ? { ...h.cajas[i]!, texto: m.texto, seguro: m.seguro } : r)) }));
        else { cambiar(m.id!, (h) => (m.tipo === "error" ? { ...h, mal: "No se pudo leer esta foto. Prueba con otra o recarga la página." } : h.cajas.length ? { ...h, datos: entendida(h) } : { ...h, mal: "No se ve texto en esta foto. Acércate, con la boleta estirada y buena luz." })); leyendo.current = 0; void siguiente(); }
    };

    function motor(): Worker {
        if (worker.current) return worker.current;
        const w = worker.current = new Worker(RUTAS_IA.workerBoleta, { type: "module" });
        w.addEventListener("message", (e: MessageEvent<Mensaje>) => recibir.current(e.data));
        const cae = () => { worker.current = null; leyendo.current = 0; cola.current = []; if (!vivo.current) return; setBaja(null); setHojas((hs) => hs.filter((h) => h.datos || h.mal)); setError("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); };
        w.addEventListener("error", cae); w.addEventListener("message", (e: MessageEvent<Mensaje>) => { if (e.data.tipo === "error" && e.data.id === undefined) { w.terminate(); cae(); } });
        setBaja(0); w.postMessage({ tipo: "cargar" }); return w;
    }

    /** De a una: leer dos fotos a la vez en el mismo hilo solo demora ambas. */
    async function siguiente() {
        const s = cola.current[0]; if (leyendo.current || !s) return; cola.current.shift(); leyendo.current = s.id;
        try {
            const c = await fotoDe(s.fuente, LADO), datos = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data, vista = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.86));
            if (!vivo.current) return; const url = vista ? URL.createObjectURL(vista) : ""; if (url) urls.current.add(url);
            cambiar(s.id, (h) => ({ ...h, url, ancho: c.width, alto: c.height })); motor().postMessage({ tipo: "leer", id: s.id, datos, ancho: c.width, alto: c.height }, [datos.buffer]);
        } catch (e) {
            if (!vivo.current) return; leyendo.current = 0;
            cambiar(s.id, (h) => ({ ...h, mal: e instanceof FotoGrande ? "La foto es demasiado grande (más de 50 megapíxeles o 60 MB). Prueba con una versión más chica." : "No se pudo abrir esa imagen. Prueba con una foto en JPG, PNG o WebP." })); void siguiente();
        }
    }
    function agregar(fs: { fuente: Blob; nombre: string }[]) {
        const caben = fs.slice(0, Math.max(0, TOPE - hojas.length)); setError(caben.length < fs.length ? `Caben ${TOPE} boletas a la vez. Baja la tabla y sigue con las otras.` : ""); if (!caben.length) return;
        const nuevas = caben.map((f) => ({ id: ++cuenta, nombre: f.nombre, url: "", ancho: 3, alto: 4, cajas: [], renglones: [], datos: null })); setHojas((hs) => [...hs, ...nuevas]); setCual(nuevas[0]!.id); setMarca([]); setAviso("");
        cola.current.push(...nuevas.map((n, i) => ({ id: n.id, fuente: caben[i]!.fuente }))); void siguiente();
    }
    const deArchivos = (l: Iterable<File>) => agregar([...l].filter((f) => f.type.startsWith("image/")).map((f) => ({ fuente: f, nombre: f.name || "pegada.png" })));
    const ejemplo = async () => { try { const r = await fetch(EJEMPLO); if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(); if (vivo.current) agregar([{ fuente: b, nombre: "Boleta de ejemplo" }]); } catch { if (vivo.current) setError("No se pudo bajar la foto de ejemplo. Revisa la conexión."); } };
    function quitar(id: number) {
        const h = hojas.find((x) => x.id === id); if (h?.url) { URL.revokeObjectURL(h.url); urls.current.delete(h.url); }
        cola.current = cola.current.filter((c) => c.id !== id); setHojas((hs) => hs.filter((x) => x.id !== id)); setMarca([]);
        // Si era la que se estaba leyendo, el Worker termina solo: lo que mande ya no calza con ninguna.
        if (leyendo.current === id) { leyendo.current = 0; void siguiente(); }
    }

    // Una captura o una foto copiada también se pega (Ctrl + V), salvo que se esté escribiendo en la tabla.
    const pegar = useRef(deArchivos); pegar.current = deArchivos;
    useEffect(() => {
        const alPegar = (e: ClipboardEvent) => { const fs = [...(e.clipboardData?.files ?? [])].filter((q) => q.type.startsWith("image/")); if (fs.length) { e.preventDefault(); pegar.current(fs); } };
        document.addEventListener("paste", alPegar); return () => document.removeEventListener("paste", alPegar);
    }, []);

    const b = useMemo(() => (!hoja || hoja.mal ? null : hoja.datos ?? entendida(hoja)), [hoja]), rs = b && hoja?.datos ? revisar(b) : [], leidas = hojas.filter((h) => h.datos), junto = leidas.reduce((s, h) => s + (h.datos!.total ?? 0), 0), texto = useMemo(() => (hoja ? lineas(hoja.renglones.map((r) => r ?? NADA)).map((l) => l.celdas.join("\t")).join("\n") : ""), [hoja]);
    const van = hoja?.renglones.filter(Boolean).length ?? 0, poner = (v: Partial<Datos>) => hoja && cambiar(hoja.id, (h) => ({ ...h, datos: { ...h.datos!, ...v } })), enDetalle = (i: number, v: Partial<Detalle>) => poner({ detalle: b!.detalle.map((d, k) => (k === i ? { ...d, ...v } : d)) });
    const copiar = async (t: string, dice: string) => { try { await navigator.clipboard.writeText(t); setAviso(dice); } catch { setAviso("El navegador no dejó copiar. Baja el CSV."); } };
    const tabla = () => leidas.flatMap((h) => h.datos!.detalle.map((d) => [h.datos!.fecha, h.datos!.comercio, d.nombre, d.monto].join("\t"))).join("\n");

    return (
        <div className="ia-caso ia-boleta" data-encima={encima || undefined} data-lee={enLectura || undefined}
            onDragOver={(e: DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={() => setEncima(false)}
            onDrop={(e: DragEvent) => { e.preventDefault(); setEncima(false); deArchivos(e.dataTransfer.files); }}>
            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => archivo.current?.click()}>{hojas.length ? "Agregar otra boleta" : "Elegir una o más fotos"}</button>
                    {!hojas.length && <button type="button" className="boton" onClick={() => void ejemplo()}>Probar con una boleta de ejemplo</button>}
                    <input ref={archivo} type="file" accept="image/*" multiple hidden onChange={(e: ChangeEvent<HTMLInputElement>) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; deArchivos(fs); }} />
                </div>
                {!hojas.length && <p className="ia-nota">En el celular puedes sacarle la foto ahí mismo. También puedes arrastrarla aquí o pegarla. La primera vez baja el modelo (unos {PESO_MB} MB) y queda guardado. La foto no sale de tu equipo.</p>}
            </div>

            <div className="ia-estado" role="status">
                {baja !== null ? <><p>Bajando el modelo: {megas(baja)} de unos {PESO_MB} MB</p><progress max={PESO_MB * 1e6} value={Math.min(baja, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>
                    : enLectura ? <><p>{hoja.cajas.length ? "Leyendo renglón por renglón" : hoja.url ? "Buscando dónde hay texto" : "Abriendo la foto"}</p><progress max={hoja.cajas.length || undefined} value={hoja.cajas.length ? van : undefined} aria-label="Lectura de la boleta" /></>
                        : aviso ? <p>{aviso}</p> : null}
                {error && <p className="ia-error">{error}</p>}
            </div>

            {hojas.length > 1 && (
                <fieldset className="bo-hojas"><legend>{leidas.length === hojas.length ? `${hojas.length} boletas, ${pesos(junto)} en total` : `${leidas.length} de ${hojas.length} boletas leídas`}</legend>
                    <div className="ia-opciones">{hojas.map((h) => <label key={h.id}><input type="radio" name="boleta-cual" checked={h.id === hoja?.id} onChange={() => { setCual(h.id); setMarca([]); setAviso(""); }} /><span>{h.datos?.comercio || h.nombre}{h.datos?.total != null && <small>{pesos(h.datos.total)}</small>}</span></label>)}</div>
                </fieldset>
            )}

            {hoja && (
                <div className="bo-mesa">
                    {hoja.url && (
                        <div className="bo-foto" style={{ aspectRatio: `${hoja.ancho} / ${hoja.alto}`, "--proporcion": hoja.ancho / hoja.alto } as CSSProperties}>
                            <img src={hoja.url} alt={hoja.datos ? `Boleta de ${hoja.datos.comercio || "un comercio"}` : "Tu foto"} width={hoja.ancho} height={hoja.alto} />
                            <svg viewBox={`0 0 ${hoja.ancho} ${hoja.alto}`} aria-hidden="true">
                                {hoja.cajas.map((c, i) => <rect key={i} x={c.x - c.largo / 2} y={c.y - c.alto / 2} width={c.largo} height={c.alto} rx={c.alto * 0.12} transform={`rotate(${(c.giro * 180) / Math.PI} ${c.x} ${c.y})`} data-leido={hoja.renglones[i] ? "" : undefined} data-marca={marca.includes(i) || undefined} />)}
                            </svg>
                        </div>
                    )}
                    {hoja.mal ? <div className="bo-datos"><p className="ia-error">{hoja.mal}</p><div className="ia-acciones"><button type="button" className="boton linea chico" onClick={() => quitar(hoja.id)}>Quitar esta foto</button></div></div>
                        : b && (
                            <div className="bo-datos" inert={!hoja.datos}>
                                <div className="bo-cabeza">
                                    <label className="bo-campo bo-ancho"><span>Comercio</span><input type="text" value={b.comercio} onChange={(e) => poner({ comercio: e.target.value })} /></label>
                                    <label className="bo-campo"><span>RUT</span><input type="text" value={b.rut} onChange={(e) => poner({ rut: e.target.value })} /></label>
                                    <label className="bo-campo"><span>Fecha</span><input type="date" value={b.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></label>
                                    <label className="bo-campo"><span>{b.tipo || "Documento"}, folio</span><input type="text" value={b.folio} onChange={(e) => poner({ folio: e.target.value })} /></label>
                                </div>
                                <ul className="bo-detalle" aria-label="Detalle">
                                    {b.detalle.map((d, i) => (
                                        <li key={d.de.length ? `l${d.de[0]}` : `n${i}`} data-dudoso={d.dudoso || undefined} onPointerEnter={() => setMarca(d.de)} onPointerLeave={() => setMarca([])} onFocus={() => setMarca(d.de)} onBlur={() => setMarca([])}>
                                            <input type="text" value={d.nombre} aria-label={`Nombre de la línea ${i + 1}`} onChange={(e) => enDetalle(i, { nombre: e.target.value })} />
                                            <Monto valor={d.monto} nombre={`Monto de la línea ${i + 1}`} alCambiar={(n) => enDetalle(i, { monto: n ?? 0, dudoso: false })} />
                                            <button type="button" className="bo-quita" aria-label={`Quitar ${d.nombre || `la línea ${i + 1}`}`} onClick={() => { setMarca([]); poner({ detalle: b.detalle.filter((_, k) => k !== i) }); }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
                                            {d.dudoso && <small>Se leyó con dudas: compáralo con la foto.</small>}
                                        </li>
                                    ))}
                                </ul>
                                {hoja.datos && <button type="button" className="bo-suma" onClick={() => poner({ detalle: [...b.detalle, { nombre: "", monto: 0, de: [], dudoso: false }] })}>Agregar una línea</button>}
                                <div className="bo-total">
                                    {(b.neto !== null || hoja.datos) && <div><span>Neto</span><Monto valor={b.neto} nombre="Neto" alCambiar={(neto) => poner({ neto })} /></div>}
                                    {(b.iva !== null || hoja.datos) && <div><span>IVA</span><Monto valor={b.iva} nombre="IVA" alCambiar={(iva) => poner({ iva })} /></div>}
                                    <div data-total=""><span>Total</span><Monto valor={b.total} nombre="Total" alCambiar={(total) => poner({ total })} /></div>
                                </div>
                                {hoja.datos && <>
                                    <ul className="bo-revision" aria-label="Lo que se revisó">{rs.length ? rs.map((r) => <li key={r.id} data-bien={r.bien || undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{r.bien ? <path d="M4 10.500l4 4 8-9" /> : <path d="M10 3.500v8M10 15.500v.5" />}</svg><span>{r.dice}</span></li>) : <li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.500v8M10 15.500v.5" /></svg><span>Se leyó el texto, pero no se reconoce un total ni un detalle. Escríbelos o copia el texto de abajo.</span></li>}</ul>
                                    <div className="ia-acciones">
                                        <button type="button" className="boton lleno chico" onClick={() => { bajarTexto(leidas.length > 1 ? "boletas.csv" : "boleta.csv", csv(leidas.map((h) => h.datos!)), "text/csv"); setAviso(leidas.length > 1 ? `Bajaste ${leidas.length} boletas en una tabla.` : "Bajaste la tabla."); }}>Bajar en CSV</button>
                                        <button type="button" className="boton linea chico" onClick={() => void copiar(tabla(), "Copiado: pégalo en una planilla.")}>Copiar la tabla</button>
                                        <button type="button" className="boton linea chico" onClick={() => quitar(hoja.id)}>Quitar esta boleta</button>
                                    </div>
                                    <details className="bo-texto"><summary>Todo el texto que se leyó</summary><pre>{texto}</pre><button type="button" className="boton linea chico" onClick={() => void copiar(texto, "Copiaste el texto.")}>Copiar el texto</button></details>
                                </>}
                            </div>
                        )}
                </div>
            )}
            {ocupado && !enLectura && <p className="ia-nota">Se están leyendo las otras. Puedes seguir revisando esta.</p>}
        </div>
    );
}
