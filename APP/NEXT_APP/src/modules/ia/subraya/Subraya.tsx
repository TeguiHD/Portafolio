"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { NOMBRES_IA } from "@/lib/ia-nombres";
import { megas } from "../comun";
import { listar } from "../guardado/base";
import { Despues, useLlegada } from "../guardado/Despues";
import { nombreBase, type Ficha } from "../guardado/pieza";
import { candidatos, DIMENSION, indice, LO_DICE, nota, parecidos } from "./buscar";
import { abrirDocumento, ACEPTA, MOTIVO, NoSirve, type Documento } from "./documentos";
import { Hoja } from "./Hoja";
import { Motor } from "./motor";
import { frases, limpio, pasajes, type Pasaje, type Tramo } from "./pasajes";

/**
 * «Subraya»: se le pregunta algo a los documentos propios, con las palabras de uno, y marca la frase que lo dice. No redacta una respuesta: muestra
 * la del documento, en su página. El modelo corre en public/ia/subraya.worker.js y los archivos no salen del equipo.
 */
const PESO_MB = 87, MAX_PASAJES = 4000, CUANTOS = 5;
const EJEMPLO = { ruta: "/ia/subraya-codigo-del-trabajo.pdf", nombre: "Código del Trabajo (extracto).pdf" };
const IDEAS = ["¿El sábado cuenta como día de vacaciones?", "¿En cuánto tiempo me tienen que pagar el finiquito?", "Falleció mi esposa, ¿cuánto permiso me dan?", "¿Qué pasa si falto dos lunes?", "How much notice must the employer give?"];

interface Leido extends Documento { pasajes: Pasaje[]; huellas: Float32Array }
interface Guardada { docs: { nombre: string; paginas: string[]; pdf?: Blob; huellas: Float32Array }[] }
type Fase = { t: "quieto" } | { t: "modelo"; cargado: number } | { t: "abriendo"; nombre: string } | { t: "leyendo"; hechos: number; total: number } | { t: "buscando" } | { t: "error"; mensaje: string };
interface Hallazgo { doc: number; pasaje: Pasaje; frase: Tramo }
interface Respuesta { q: string; claro: boolean; lista: Hallazgo[]; elegido: number }

const cuantasPaginas = (d: Documento) => (d.pdf ? `${d.paginas.length} ${d.paginas.length === 1 ? "página" : "páginas"}` : "texto");
const trozo = (d: Documento, pagina: number, t: Tramo) => limpio(d.paginas[pagina]!.slice(t.de, t.a));

export function Subraya() {
    const [docs, setDocs] = useState<Leido[]>([]), [fase, setFase] = useState<Fase>({ t: "quieto" }), [avisos, setAvisos] = useState<string[]>([]);
    const [pregunta, setPregunta] = useState(""), [respuesta, setRespuesta] = useState<Respuesta | null>(null), [dicho, setDicho] = useState("");
    const [guardadas, setGuardadas] = useState<Ficha[]>([]), [ficha, setFicha] = useState<string>(), [encima, setEncima] = useState(false);
    const motor = useRef<Motor | null>(null), turno = useRef(0), archivos = useRef<HTMLInputElement>(null), caja = useRef<HTMLInputElement>(null);

    useEffect(() => {
        void listar().then((l) => setGuardadas(l.filter((f) => f.caso !== "subraya" && f.texto.trim().length > 40))).catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps -- es un contador, no un nodo: se quiere el valor de ese momento
        return () => { turno.current++; motor.current?.cerrar(); motor.current = null; };
    }, []);
    const elMotor = () => (motor.current ??= new Motor((cargado) => setFase((f) => (f.t === "modelo" ? { t: "modelo", cargado } : f))));

    const todos = useMemo(() => docs.flatMap((d, doc) => d.pasajes.map((p) => ({ doc, p, texto: trozo(d, p.pagina, p) }))), [docs]);
    const porPalabras = useMemo(() => indice(todos.map((x) => x.texto)), [todos]);
    const huellas = useMemo(() => { const h = new Float32Array(todos.length * DIMENSION); let i = 0; for (const d of docs) { h.set(d.huellas, i); i += d.huellas.length; } return h; }, [docs, todos]);

    /** Abre, parte y lee los documentos; cada uno queda listo para preguntar apenas se termina de leer. */
    async function sumar(lista: { nombre: string; abrir: (sigue: () => boolean) => Promise<Documento> }[], antes: Leido[] = docs) {
        const id = ++turno.current, sigue = () => turno.current === id, fuera: string[] = [];
        setRespuesta(null); setAvisos([]); let van = antes;
        for (const x of lista) {
            if (van.some((d) => d.nombre === x.nombre)) { fuera.push(`«${x.nombre}» ya estaba.`); continue; }
            setFase({ t: "abriendo", nombre: x.nombre });
            try {
                const d = await x.abrir(sigue); if (!sigue()) return;
                let p = pasajes(d.paginas); const cabe = MAX_PASAJES - van.reduce((s, y) => s + y.pasajes.length, 0);
                if (p.length > cabe) { p = p.slice(0, cabe); fuera.push(cabe > 0 ? `De «${x.nombre}» se leyó solo hasta la página ${p.at(-1)!.pagina + 1}: con tantos documentos no cabe entero.` : `«${x.nombre}» no cabe: quita alguno antes.`); if (!cabe) continue; }
                setFase(elMotor().abierto ? { t: "leyendo", hechos: 0, total: p.length } : { t: "modelo", cargado: 0 });
                const h = await elMotor().leer(p.map((y) => trozo(d, y.pagina, y)), "passage", (hechos) => { if (sigue()) setFase({ t: "leyendo", hechos, total: p.length }); }, sigue);
                if (!sigue() || !h) return;
                van = [...van, { ...d, pasajes: p, huellas: h }]; setDocs(van);
            } catch (e) {
                if (!sigue()) return;
                if (e instanceof NoSirve) { fuera.push(`«${x.nombre}» ${MOTIVO[e.causa]}.`); continue; }
                motor.current?.cerrar(); motor.current = null; setFase({ t: "error", mensaje: "No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo." }); return;
            }
        }
        setAvisos(fuera); setFase({ t: "quieto" });
        if (van.length > antes.length) requestAnimationFrame(() => caja.current?.focus({ preventScroll: true }));
    }
    const deArchivos = (l: File[]) => { if (l.length) void sumar(l.map((f) => ({ nombre: f.name, abrir: (s) => abrirDocumento(f, f.name, s) }))); };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; deArchivos(l); };
    const alSoltar = (e: DragEvent) => { e.preventDefault(); setEncima(false); if (!ocupado) deArchivos([...e.dataTransfer.files]); };
    const ejemplo = () => void sumar([{ nombre: EJEMPLO.nombre, abrir: async (s) => { const r = await fetch(EJEMPLO.ruta); if (!r.ok) throw new Error("sin ejemplo"); return abrirDocumento(await r.blob(), EJEMPLO.nombre, s); } }]);
    const deGuardadas = () => { const l = guardadas; setGuardadas([]); void sumar(l.map((f) => { const nombre = `${f.titulo} (${NOMBRES_IA[f.caso]})`; return { nombre, abrir: () => abrirDocumento(new Blob([f.texto]), nombre) }; })); };
    const parar = () => { turno.current++; setFase({ t: "quieto" }); };
    const quitar = (i: number) => { setDocs(docs.filter((_, k) => k !== i)); setRespuesta(null); };

    useLlegada("subraya", (l) => {
        const g = l.datos as Guardada | undefined;
        if (!g) return void sumar([{ nombre: l.nombre, abrir: (s) => abrirDocumento(l.archivo, l.nombre, s) }]);
        const van = g.docs.map((d) => ({ ...d, pasajes: pasajes(d.paginas) }));
        // Si el modo de partir cambió desde que se guardó, lo leído ya no calza: se lee de nuevo.
        if (van.every((d) => d.huellas.length === d.pasajes.length * DIMENSION)) { setDocs(van); setFicha(l.ficha); } else void sumar(g.docs.map((d) => ({ nombre: d.nombre, abrir: async () => d })));
    });

    async function preguntar(texto: string) {
        const q = texto.trim(); if (!q || !todos.length) return;
        const id = ++turno.current, sigue = () => turno.current === id;
        setPregunta(q); setDicho(""); setFase(elMotor().abierto ? { t: "buscando" } : { t: "modelo", cargado: 0 });
        try {
            const v = await elMotor().leer([q], "query"); if (!v || !sigue()) return;
            setFase({ t: "buscando" });
            // Diez por sentido y hasta cinco por palabras; el otro modelo los relee con la pregunta y quedan los mejores.
            const sentido = parecidos(v, huellas), cerca = candidatos(sentido, porPalabras.puntos(q)), r = await elMotor().releer(q, cerca.map((k) => todos[k]!.texto), sigue); if (!r || !sigue()) return;
            const top = cerca.map((k, i) => ({ k, releido: r[i]!, nota: nota(r[i]!, sentido[k]!) })).sort((x, y) => y.nota - x.nota).slice(0, CUANTOS);
            const partes = top.map(({ k }) => { const { doc, p } = todos[k]!, t = docs[doc]!.paginas[p.pagina]!; return frases(t.slice(p.de, p.a)).map((f) => ({ de: p.de + f.de, a: p.de + f.a })); });
            // De cada uno se marca la frase que mejor responde.
            const textos = partes.map((l, i) => { const { doc, p } = todos[top[i]!.k]!; return l.map((f) => trozo(docs[doc]!, p.pagina, f)); }), n = await elMotor().releer(q, textos.flat(), sigue); if (!n || !sigue()) return;
            let va = 0;
            const lista = top.map(({ k }, i): Hallazgo => { const notas = [...n.slice(va, (va += textos[i]!.length))]; return { doc: todos[k]!.doc, pasaje: todos[k]!.p, frase: partes[i]![notas.indexOf(Math.max(...notas))]! }; });
            const claro = top[0]!.nota >= LO_DICE;
            setRespuesta({ q, claro, lista, elegido: 0 }); setFase({ t: "quieto" });
        } catch { if (sigue()) { motor.current?.cerrar(); motor.current = null; setFase({ t: "error", mensaje: "No se pudo buscar. Revisa la conexión y vuelve a intentarlo." }); } }
    }
    const alEnviar = (e: FormEvent) => { e.preventDefault(); void preguntar(pregunta); };
    const copiar = async (h: Hallazgo) => {
        const d = docs[h.doc]!, cita = `«${trozo(d, h.pasaje.pagina, h.frase)}» (${nombreBase(d.nombre)}${d.pdf ? `, página ${h.pasaje.pagina + 1}` : ""})`;
        try { await navigator.clipboard.writeText(cita); setDicho("Copiado, con su documento y su página."); } catch { setDicho("El navegador no dejó copiar."); }
    };

    const ocupado = fase.t === "modelo" || fase.t === "abriendo" || fase.t === "leyendo", hayEjemplo = docs.some((d) => d.nombre === EJEMPLO.nombre);
    return (
        <div className="ia-caso su" data-encima={encima || undefined} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setEncima(false); }} onDrop={alSoltar}>
            {docs.length > 0 && (
                <form className="su-pregunta" role="search" onSubmit={alEnviar}>
                    <label htmlFor="su-q">Qué quieres saber</label>
                    <div>
                        <input ref={caja} id="su-q" type="search" value={pregunta} onChange={(e) => setPregunta(e.target.value)} placeholder="Pregúntalo como se lo dirías a alguien" enterKeyHint="search" autoComplete="off" maxLength={300} />
                        <button type="submit" className="boton lleno" disabled={ocupado || !pregunta.trim()}>Buscar</button>
                    </div>
                    {hayEjemplo && <p className="su-ideas">{IDEAS.map((q) => <button key={q} type="button" className="boton linea chico" lang={q.startsWith("How") ? "en" : undefined} disabled={ocupado} onClick={() => void preguntar(q)}>{q}</button>)}</p>}
                </form>
            )}

            <div className="ia-estado" role="status">
                {fase.t === "modelo" && <><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>}
                {fase.t === "abriendo" && <p>Abriendo «{fase.nombre}»</p>}
                {fase.t === "leyendo" && <><p>Leyendo: {fase.hechos} de {fase.total} pasajes <button type="button" className="su-enlace" onClick={parar}>Detener</button></p><progress max={fase.total} value={fase.hechos} aria-label="Pasajes leídos" /></>}
                {fase.t === "buscando" && !respuesta && <p>Buscando</p>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
                {avisos.map((a) => <p key={a}>{a}{a.includes("escaneo") && <> <a href="/herramientas/imagen-a-texto">Sacarle el texto a una imagen</a></>}</p>)}
            </div>

            {respuesta && (
                <div className="su-respuesta" role="group" aria-labelledby="su-t" data-vieja={fase.t === "buscando" || undefined}>
                    <h3 id="su-t" className="ia-subtitulo" role="status">{respuesta.claro ? <>Lo que dice sobre «{respuesta.q}»</> : <>Puede que no lo diga. Esto es lo más cercano a «{respuesta.q}»</>}</h3>
                    <ol data-hoja={!!docs[respuesta.lista[respuesta.elegido]?.doc ?? -1]?.pdf || undefined}>
                        {respuesta.lista.map((h, i) => {
                            const d = docs[h.doc]!, { pagina, de, a } = h.pasaje, abierto = respuesta.elegido === i, corte = (x: number, y: number) => limpio(d.paginas[pagina]!.slice(x, y));
                            return (
                                <li key={`${h.doc}-${pagina}-${de}`} data-abierto={abierto || undefined}>
                                    <div>
                                        <blockquote>{corte(de, h.frase.de)} <mark>{corte(h.frase.de, h.frase.a)}</mark> {corte(h.frase.a, a)}</blockquote>
                                        <p className="su-donde">
                                            <span>{docs.length > 1 || !d.pdf ? d.nombre : ""}{d.pdf ? `${docs.length > 1 ? ", página" : "Página"} ${pagina + 1}` : ""}</span>
                                            {d.pdf && !abierto && <button type="button" className="su-enlace" onClick={() => setRespuesta({ ...respuesta, elegido: i })}>Verlo en la hoja</button>}
                                            <button type="button" className="su-enlace" onClick={() => void copiar(h)}>Copiar la frase con su cita</button>
                                        </p>
                                    </div>
                                    {abierto && d.pdf && <Hoja pdf={d.pdf} nombre={d.nombre} pagina={pagina} tramo={h.frase} />}
                                </li>
                            );
                        })}
                    </ol>
                    <p className="ia-nota">Van de lo que mejor responde a lo que menos. Mira también los de abajo: el primero no siempre es el que buscabas.</p>
                    <p className="ia-nota" role="status">{dicho}</p>
                </div>
            )}

            {docs.length > 0 && (
                <div className="su-docs" role="group" aria-labelledby="su-docs-t">
                    <h3 id="su-docs-t" className="ia-subtitulo">Dónde busca</h3>
                    <ul>{docs.map((d, i) => <li key={d.nombre}><span>{d.nombre}</span> <small>{cuantasPaginas(d)}</small> <button type="button" className="su-enlace" disabled={ocupado} onClick={() => quitar(i)}>Quitar<span className="ia-oculto"> {d.nombre}</span></button></li>)}</ul>
                </div>
            )}
            <div className="ia-acciones">
                <button type="button" className={`boton ${docs.length ? "linea" : "lleno"}`} disabled={ocupado} onClick={() => archivos.current?.click()}>{docs.length ? "Sumar documentos" : "Elegir documentos"}</button>
                {!hayEjemplo && <button type="button" className="boton linea" disabled={ocupado} onClick={ejemplo}>Probar con el Código del Trabajo</button>}
                {guardadas.length > 0 && <button type="button" className="boton linea" disabled={ocupado} onClick={deGuardadas}>Sumar lo que guardaste en otros casos ({guardadas.length})</button>}
                <input ref={archivos} type="file" accept={ACEPTA} multiple hidden onChange={alElegir} />
            </div>
            <p className="ia-nota">PDF, Word y textos, varios a la vez; también se pueden arrastrar aquí. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB) y queda guardado. Los documentos no salen de tu equipo.</p>
            {docs.length > 0 && !ocupado && (
                <Despues key={ficha ?? "nueva"} caso="subraya" resultado="docs" version={docs} ficha={ficha} pieza={() => ({
                    titulo: docs.length === 1 ? nombreBase(docs[0]!.nombre) : `${nombreBase(docs[0]!.nombre)} y ${docs.length - 1} más`, texto: docs.map((d) => `${d.nombre}\n${d.paginas.map(limpio).join("\n")}`).join("\n\n"),
                    datos: { docs: docs.map(({ nombre, paginas, pdf, huellas: h }) => ({ nombre, paginas, pdf, huellas: h })) } satisfies Guardada,
                })} />
            )}
        </div>
    );
}
