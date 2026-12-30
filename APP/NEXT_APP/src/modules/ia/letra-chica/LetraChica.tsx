"use client";

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { Despues, useLlegada } from "../guardado/Despues";
import { nombreBase } from "../guardado/pieza";
import { abrirDocumento, ACEPTA, MOTIVO, NoSirve, type Documento } from "../subraya/documentos";
import { Hoja } from "../subraya/Hoja";
import { limpio } from "../subraya/pasajes";
import { clausulas, enPagina, espacios, especial, leerContrato, loQueFalta, tipoDe, unir, type Hallazgo } from "./leer";
import { Lector, type Pesos, type Tipo } from "./modelo";
import { DONDE, FICHAS, LEYES, NOMBRE_TIPO, REVISADO } from "./puntos";

/**
 * «Letra chica»: lee un contrato y le pone al lado lo que dice la ley. Marca lo que no calza, lo que conviene conversar y lo que hay que comparar;
 * nunca dice «ilegal» ni reemplaza a un abogado. Las reglas y el modelo (unos KB) corren en la página: el contrato no sale del equipo.
 */
const EJEMPLO = { ruta: "/ia/letra-chica-ejemplo.pdf", nombre: "Contrato de trabajo inventado.pdf" }, TIPOS = ["trabajo", "arriendo", "servicios"] as const, CORTO = 200;
type Guardado = { nombre: string; paginas: string[]; pdf?: Blob; diminuta?: number; tipo: Tipo };
type Fase = { t: "quieto" } | { t: "abriendo"; nombre: string } | { t: "error"; mensaje: ReactNode };
let pesos: Promise<Record<Tipo, Pesos>> | null = null;
const traerPesos = () => (pesos ??= import("./pesos.json").then((m) => m.default as unknown as Record<Tipo, Pesos>, (e) => { pesos = null; throw e; }));
const cuantas = (n: number, una: string, varias: string) => `${n === 1 ? una : `${n} ${varias}`}`;

export function LetraChica() {
    const [doc, setDoc] = useState<Documento | null>(null), [tipo, setTipo] = useState<Tipo>("trabajo"), [dudoso, setDudoso] = useState(false), [modelo, setModelo] = useState<Record<Tipo, Pesos> | null>(null);
    const [fase, setFase] = useState<Fase>({ t: "quieto" }), [encima, setEncima] = useState(false), [pegado, setPegado] = useState(""), [hoja, setHoja] = useState<Hallazgo | null>(null), [dicho, setDicho] = useState(""), [ficha, setFicha] = useState<string>();
    const archivo = useRef<HTMLInputElement>(null), turno = useRef(0), titulo = useRef<HTMLHeadingElement>(null), id = useId();
    useEffect(() => () => { turno.current++; }, []);
    // El resultado recibe el foco cuando ya está en la página, no antes: quien usa un lector de pantalla empieza por el resumen.
    useEffect(() => { if (doc) titulo.current?.focus(); }, [doc]);

    async function abrir(nombre: string, traer: (sigue: () => boolean) => Promise<Documento>, comoEra?: { tipo: Tipo; ficha?: string }) {
        const mio = ++turno.current, sigue = () => turno.current === mio; setFase({ t: "abriendo", nombre }); setDicho("");
        try {
            const [d, m] = await Promise.all([traer(sigue), traerPesos()]); if (!sigue()) return;
            const { texto } = unir(d.paginas); if (limpio(texto).length < CORTO) { setFase({ t: "error", mensaje: "Es muy corto para ser un contrato. Prueba con el documento completo." }); return; }
            const parece = tipoDe(texto); setModelo(m); setDoc(d); setTipo(comoEra?.tipo ?? parece ?? "servicios"); setDudoso(!comoEra && !parece); setFicha(comoEra?.ficha); setHoja(null); setFase({ t: "quieto" });
        } catch (e) {
            if (!sigue()) return;
            setFase({ t: "error", mensaje: e instanceof NoSirve ? <>«{nombre}» {MOTIVO[e.causa]}.{e.causa === "escaneo" && <> <a href="/herramientas/imagen-a-texto">Sácale el texto a la foto</a> y pégalo aquí.</>}</> : "No se pudo abrir. Revisa la conexión y vuelve a intentarlo." });
        }
    }
    const deArchivo = (f: File | undefined) => { if (f) void abrir(f.name, (s) => abrirDocumento(f, f.name, s)); };
    const alElegir = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; deArchivo(f); };
    const alSoltar = (e: DragEvent) => { e.preventDefault(); setEncima(false); deArchivo(e.dataTransfer.files[0]); };
    const ejemplo = () => void abrir(EJEMPLO.nombre, async (s) => { const r = await fetch(EJEMPLO.ruta); if (!r.ok) throw new Error("sin ejemplo"); return abrirDocumento(await r.blob(), EJEMPLO.nombre, s); });
    const dePegado = () => void abrir("Texto pegado", () => abrirDocumento(new Blob([pegado], { type: "text/plain" }), "Texto pegado.txt"));
    useLlegada("letra-chica", (l) => { const g = l.datos as Guardado | undefined; void abrir(l.nombre, g ? async () => g : (s) => abrirDocumento(l.archivo, l.nombre, s), g && { tipo: g.tipo, ficha: l.ficha }); });

    const leido = useMemo(() => {
        if (!doc || !modelo) return null;
        const { texto, parte } = unir(doc.paginas), todo = leerContrato(texto, tipo, new Lector(modelo[tipo])), de = (v: Hallazgo["veredicto"]) => todo.filter((h) => h.veredicto === v), rojas = new Set(todo.filter((h) => h.veredicto === "choca" || h.veredicto === "ojo").map((h) => h.punto));
        return { texto, parte, choca: de("choca"), ojo: de("ojo"), compara: de("compara"), bien: [...new Set(de("bien").map((h) => h.punto))].filter((p) => !rojas.has(p)), clausulas: clausulas(texto).length, falta: tipo === "trabajo" ? loQueFalta(texto) : [], vacios: espacios(texto).length, especial: tipo === "trabajo" ? especial(texto) : null };
    }, [doc, modelo, tipo]);
    const resumen = leido && ([leido.choca.length && cuantas(leido.choca.length, "una cláusula no calza con la ley", "cláusulas no calzan con la ley"), leido.ojo.length && cuantas(leido.ojo.length, "una conviene leerla con calma", "conviene leerlas con calma"), leido.compara.length && cuantas(leido.compara.length, "una es para comparar con la ley", "son para comparar con la ley")].filter(Boolean) as string[]);
    const frase = (h: Hallazgo) => limpio(leido!.texto.slice(h.de, h.a)), enTexto = () => {
        const l = leido!, bloque = (t: string, hs: Hallazgo[]) => (hs.length ? [`${t}\n`, ...hs.map((h) => { const f = FICHAS[h.punto]; return `${f.tema}\n«${frase(h)}»\n${h.nota ? `${h.nota} ` : ""}${f.regla}\n${LEYES[f.ley].nombre}, artículo ${f.art}: «${f.cita}»\n`; })] : []);
        return [`${nombreBase(doc!.nombre)}\n`, ...bloque("No calza con la ley", l.choca), ...bloque("Léelo con calma", l.ojo), ...bloque("Compáralo con la ley", l.compara), ...(l.falta.length ? [`No lo encontré en el contrato: ${l.falta.join("; ").toLowerCase()}.\n`] : []), `Texto de la ley leído el ${REVISADO}. Esto no es asesoría legal: ${DONDE[tipo].map((d) => `${d.quien}, ${d.url}`).join("; ")}`].join("\n");
    };
    const copiar = async () => { try { await navigator.clipboard.writeText(enTexto()); setDicho("Copiado, con las cláusulas y sus artículos."); } catch { setDicho("El navegador no dejó copiar."); } };

    const cita = (h: Hallazgo) => { const f = FICHAS[h.punto], l = LEYES[f.ley]; return <p className="lc-ley"><q>{f.cita}</q> <a href={l.url} target="_blank" rel="noopener">{l.nombre}, artículo {f.art}</a></p>; };
    const cuerpo = (h: Hallazgo) => {
        const f = FICHAS[h.punto], p = enPagina(h, leido!.parte, leido!.texto.length), abierta = hoja === h;
        return (
            <>
                <div className="lc-par">
                    <blockquote><mark>{frase(h)}</mark></blockquote>
                    <div><p className="lc-regla">{h.nota && <strong>{h.nota} </strong>}{f.regla}</p>{cita(h)}</div>
                </div>
                {doc!.pdf && <p className="lc-donde"><button type="button" className="su-enlace" aria-expanded={abierta} onClick={() => setHoja(abierta ? null : h)}>{abierta ? "Cerrar la hoja" : `Verlo en la hoja ${p.pagina + 1}`}</button></p>}
                {abierta && doc!.pdf && <Hoja pdf={doc!.pdf} nombre={doc!.nombre} pagina={p.pagina} tramo={p} />}
            </>
        );
    };
    const lista = (clase: "choca" | "ojo", nombre: string, hs: Hallazgo[]) => hs.length > 0 && (
        <section className="lc-grupo" data-clase={clase} aria-labelledby={`${id}${clase}`}>
            <h3 id={`${id}${clase}`} className="ia-subtitulo">{nombre}</h3>
            <ol>{hs.map((h) => <li key={`${h.punto}${h.de}`}><h4>{FICHAS[h.punto].tema}</h4>{cuerpo(h)}</li>)}</ol>
        </section>
    );
    const abriendo = fase.t === "abriendo";

    return (
        <div className="ia-caso lc" data-encima={encima || undefined} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setEncima(false); }} onDrop={alSoltar}>
            <div className="ia-acciones">
                <button type="button" className={doc ? "boton linea" : "boton lleno"} disabled={abriendo} onClick={() => archivo.current?.click()}>{doc ? "Leer otro contrato" : "Elegir el contrato"}</button>
                {doc?.nombre !== EJEMPLO.nombre && <button type="button" className="boton linea" disabled={abriendo} onClick={ejemplo}>Probar con uno inventado</button>}
                <input ref={archivo} type="file" accept={ACEPTA} hidden onChange={alElegir} />
            </div>
            {!doc && <p className="ia-nota">Un contrato de trabajo, de arriendo de una vivienda o de un servicio, en PDF, Word o texto; también se puede arrastrar aquí. No sale de tu equipo.</p>}
            <details className="lc-pegar">
                <summary>Pegar el texto</summary>
                <label className="ia-oculto" htmlFor={`${id}p`}>Texto del contrato</label>
                <textarea id={`${id}p`} value={pegado} onChange={(e) => setPegado(e.target.value)} rows={6} placeholder="Copia el contrato y pégalo aquí" />
                <button type="button" className="boton linea chico" disabled={abriendo || pegado.trim().length < 40} onClick={dePegado}>Leer este texto</button>
            </details>
            <div className="ia-estado" role="status">
                {abriendo && <p>Leyendo «{fase.nombre}»</p>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
            </div>

            {doc && leido && (
                <div className="ia-resultado lc-resultado" data-chocan={leido.choca.length} data-ojos={leido.ojo.length} data-comparan={leido.compara.length}>
                    <div className="lc-cabeza">
                        <h3 ref={titulo} tabIndex={-1} className="lc-titulo">{resumen!.length ? `${resumen!.join(", ").replace(/^./, (c) => c.toUpperCase()).replace(/, ([^,]*)$/, " y $1")}.` : "No encontré cláusulas que choquen con la ley."}</h3>
                        <fieldset><legend>{dudoso ? "No me queda claro de qué es. Elígelo:" : `${doc.nombre}: ${cuantas(leido.clausulas, "una cláusula", "cláusulas")}. Lo leí como`}</legend><div className="ia-opciones">{TIPOS.map((t) => <label key={t}><input type="radio" name={`${id}t`} checked={tipo === t} onChange={() => { setTipo(t); setDudoso(false); setHoja(null); }} /><span>{NOMBRE_TIPO[t]}</span></label>)}</div></fieldset>
                        {leido.especial && <p className="lc-regla">{leido.especial}</p>}
                    </div>
                    {lista("choca", "No calza con la ley", leido.choca)}
                    {lista("ojo", "Léelo con calma", leido.ojo)}
                    {(leido.falta.length > 0 || leido.vacios > 0 || (doc.diminuta ?? 0) > 0.02) && (
                        <section className="lc-grupo" aria-labelledby={`${id}f`}>
                            <h3 id={`${id}f`} className="ia-subtitulo">Antes de firmar</h3>
                            <ul className="lc-avisos">
                                {leido.falta.length > 0 && <li>No encontré {leido.falta.length === 1 ? "algo" : "cosas"} que un contrato de trabajo tiene que decir (artículo 10): <strong>{leido.falta.join("; ").toLowerCase()}</strong>.</li>}
                                {leido.vacios > 0 && <li>Tiene {cuantas(leido.vacios, "un espacio sin llenar", "espacios sin llenar")}. {tipo === "servicios" ? "Lo que quede en blanco al firmar no vale (artículo 16 f de la Ley del Consumidor)." : "Llénalos o táchalos antes de firmar."}</li>}
                                {tipo === "servicios" && (doc.diminuta ?? 0) > 0.02 && <li>El {Math.round(doc.diminuta! * 100)}&nbsp;% del texto está en letra de menos de 2,5 milímetros. En un contrato de consumo, lo escrito así no obliga al consumidor (artículo 17).</li>}
                            </ul>
                        </section>
                    )}
                    {leido.compara.length > 0 && (
                        <section className="lc-grupo" aria-labelledby={`${id}c`}>
                            <h3 id={`${id}c`} className="ia-subtitulo">Compáralo con la ley</h3>
                            <p className="ia-nota">Estas cláusulas hablan de algo que la ley regula. No sé decir si están bien: ábrelas y compara.</p>
                            {leido.compara.map((h) => <details key={`${h.punto}${h.de}`}><summary>{FICHAS[h.punto].tema}</summary><div>{cuerpo(h)}</div></details>)}
                        </section>
                    )}
                    {leido.bien.length > 0 && <p className="ia-nota">En regla, según sus números o sus palabras: {leido.bien.map((p) => FICHAS[p].tema.toLowerCase()).join(", ")}.</p>}
                    <p className="lc-regla">Esto no es asesoría legal, y puede pasar algo por alto. Antes de firmar o reclamar, pregunta gratis: {DONDE[tipo].map((d) => <span key={d.url}><a href={d.url} target="_blank" rel="noopener">{d.quien}</a>, {d.que}</span>)}. Texto de la ley leído el {REVISADO}.</p>
                    <div className="ia-acciones"><button type="button" className="boton linea" onClick={() => void copiar()}>Copiar todo con sus artículos</button></div>
                    <p className="ia-nota" role="status">{dicho}</p>
                    <Despues key={ficha ?? doc.nombre} caso="letra-chica" resultado={doc} version={leido} ficha={ficha} pieza={() => ({ titulo: nombreBase(doc.nombre), texto: enTexto(), datos: { nombre: doc.nombre, paginas: doc.paginas, pdf: doc.pdf, diminuta: doc.diminuta, tipo } satisfies Guardado })} />
                </div>
            )}
        </div>
    );
}
