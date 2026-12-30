"use client";

import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import { RUTAS_IA } from "@/lib/ia";
import { heicAJpg } from "@/lib/tools/heic";
import { megas, useDocumentoPropio } from "../comun";
import { SeguirCon } from "../guardado/Despues";
import { mejores, Tokenizador, type Vocab } from "./encuentra";

/**
 * «Encuentra»: busca en las fotos propias escribiendo lo que se busca («un perro en la playa», «la pizarra con fórmulas»).
 * SigLIP 2 corre en public/ia/encuentra.worker.js: mira cada foto una vez (en varios hilos) y lo que resume de cada una queda
 * guardado en este navegador, no la foto. Nada sale del equipo.
 */
const PESO_MB = 180;
const MAX_FOTOS = 3000;
const TANDA = 6;
const MOSTRAR = 30;
/** Bajo esto, ninguna foto se parece de verdad a lo buscado (medido con las fotos de ejemplo: lo correcto da de 0,08 a 0,18). */
const POCO = 0.06;

export const EJEMPLOS = [
    { a: "paine", autor: "Pedro Szekely", lic: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Cuernos_del_Paine_in_Torres_del_Paine_National_Park.jpg" },
    { a: "caballos", autor: "Diego Delso", lic: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Caballos_ante_los_Cuernos_del_Paine,_Parque_Nacional_Torres_del_Paine,_Chile1.jpg" },
    { a: "llama", autor: "Jumars91919120", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Lama_at_Atacama_Desert.jpg" },
    { a: "tren", autor: "David Gubler", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:FCAB_EMD_GT22CU-3_San_Pedro_-_Ascotan.jpg" },
    { a: "empanada", autor: "Rjcastillo", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Empanada_t%C3%ADpica_de_Pomaire,_Chile_-_A741218.jpg" },
    { a: "santiago", autor: "Javier Vieras", lic: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Rainy_night_in_Santiago.jpg" },
    { a: "bulldog", autor: "W.carter", lic: "CC0", url: "https://commons.wikimedia.org/wiki/File:French_bulldog_in_life_jacket.jpg" },
    { a: "gato", autor: "Basile Morin", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus_lying_on_rice_straw.jpg" },
    { a: "torta", autor: "Tim-desser", lic: "CC0", url: "https://commons.wikimedia.org/wiki/File:Birthday_Cake_Bloomsburg,_Pennsylvania.jpg" },
    { a: "pizarra", autor: "David Malone", lic: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Mathematics_(cryptography)_on_a_blackboard.jpg" },
    { a: "bicicleta", autor: "Dietmar Rabich", lic: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Rome_(Italy),_Bicycle_--_2013_--_4368.jpg" },
] as const;
const IDEAS = ["un perro", "comida", "de noche", "montañas con nieve", "una pizarra", "un cumpleaños", "animales", "un medio de transporte"];

type Fase =
    | { t: "inicio" }
    | { t: "modelo"; cargado: number }
    | { t: "mirando"; hechas: number; total: number }
    | { t: "lista" }
    | { t: "buscando" }
    | { t: "error"; mensaje: string };
type Mensaje =
    | { tipo: "progreso"; cargado: number; total: number }
    | { tipo: "listo" }
    | { tipo: "vistas"; id: number; vectores: (Float32Array | null)[] }
    | { tipo: "consulta"; id: number; vector: Float32Array }
    | { tipo: "error"; id?: number; mensaje: string };
interface Foto { nombre: string; archivo: Blob; clave: string; vector: Float32Array | null; url?: string }
interface Hallazgo { i: number; parecido: number }

/** Lo ya mirado queda en IndexedDB, por nombre, tamaño y fecha del archivo: la próxima vez no hay que mirarlo de nuevo. */
const BASE = "devnico-encuentra", ALMACEN = "vectores";
function abrirBase(): Promise<IDBDatabase> {
    return new Promise((ok, mal) => {
        const r = indexedDB.open(BASE, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
        r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
    });
}
async function leerGuardados(claves: string[]): Promise<(Float32Array | null)[]> {
    try {
        const db = await abrirBase();
        return await new Promise((ok) => {
            const a = db.transaction(ALMACEN).objectStore(ALMACEN), sale: (Float32Array | null)[] = new Array(claves.length).fill(null);
            let faltan = claves.length;
            if (!faltan) { db.close(); return ok(sale); }
            claves.forEach((c, i) => {
                const r = a.get(c);
                r.onsuccess = () => { if (r.result instanceof ArrayBuffer) sale[i] = new Float32Array(r.result); if (--faltan === 0) { db.close(); ok(sale); } };
                r.onerror = () => { if (--faltan === 0) { db.close(); ok(sale); } };
            });
        });
    } catch { return claves.map(() => null); }
}
async function guardar(pares: [string, Float32Array][]) {
    try {
        const db = await abrirBase(), tx = db.transaction(ALMACEN, "readwrite"), a = tx.objectStore(ALMACEN);
        for (const [c, v] of pares) a.put(v.slice().buffer, c);
        tx.oncomplete = () => db.close();
    } catch { /* Sin IndexedDB (navegación privada) se mira de nuevo la próxima vez. */ }
}
async function olvidarTodo() {
    await new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(BASE); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
}

function hilos() {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return mem !== undefined && mem <= 4 ? Math.min(2, n) : n;
}
const esFoto = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|bmp|hei[cf])$/i.test(f.name);
const esHeic = (b: Blob, nombre: string) => /image\/hei[cf]/.test(b.type) || /\.hei[cf]$/i.test(nombre);
/** Las HEIC (iPhone) pasan a JPG con la herramienta del sitio: fuera de Safari, el navegador no las abre. */
async function abrible(f: Foto): Promise<void> {
    if (!esHeic(f.archivo, f.nombre) || !(f.archivo instanceof File)) return;
    try { f.archivo = await heicAJpg(f.archivo, 0.85); } catch { /* Queda como está y el modelo la deja fuera. */ }
}

export function Encuentra() {
    useDocumentoPropio("/ia/encuentra");
    const [fase, setFase] = useState<Fase>({ t: "inicio" });
    const [fotos, setFotos] = useState<Foto[]>([]);
    const [consulta, setConsulta] = useState("");
    const [hallazgos, setHallazgos] = useState<{ q: string; lista: Hallazgo[] } | null>(null);
    const [aviso, setAviso] = useState("");
    const workers = useRef<Worker[]>([]);
    const conTexto = useRef(false);
    const tokenizador = useRef<Tokenizador | null>(null);
    const pedido = useRef(0);
    const vivo = useRef(true);
    const idMensaje = useRef(0);
    const archivos = useRef<HTMLInputElement>(null);
    const carpeta = useRef<HTMLInputElement>(null);
    const urls = useRef<string[]>([]);

    const cerrarHilos = () => { workers.current.forEach((w) => w.terminate()); workers.current = []; conTexto.current = false; };
    useEffect(() => {
        vivo.current = true;
        // «webkitdirectory» no está en los tipos de React: se pone a mano.
        carpeta.current?.setAttribute("webkitdirectory", "");
        return () => { vivo.current = false; cerrarHilos(); urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; };
    }, []);
    const error = (mensaje: string) => { if (vivo.current) setFase({ t: "error", mensaje }); };

    function pedir<T extends Mensaje["tipo"]>(w: Worker, m: object, espera: T): Promise<Extract<Mensaje, { tipo: T }>> {
        const id = ++idMensaje.current;
        return new Promise((ok, mal) => {
            const oir = (e: MessageEvent<Mensaje>) => {
                const r = e.data;
                if (r.tipo === "error" && (r.id === id || r.id === undefined)) { w.removeEventListener("message", oir); mal(new Error(r.mensaje)); }
                if (r.tipo === espera && ("id" in r ? r.id === id : true)) { w.removeEventListener("message", oir); ok(r as Extract<Mensaje, { tipo: T }>); }
            };
            w.addEventListener("message", oir); w.postMessage({ ...m, id });
        });
    }
    /** El primer hilo baja los dos modelos (imágenes y texto); los demás, solo el de imágenes, ya desde el caché del navegador. */
    async function abrir(k: number, id: number): Promise<Worker[]> {
        const nuevo = () => {
            const w = new Worker(RUTAS_IA.workerEncuentra, { type: "module" });
            w.addEventListener("error", () => { cerrarHilos(); error("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); });
            return w;
        };
        if (!workers.current.length) {
            setFase({ t: "modelo", cargado: 0 });
            const w = nuevo(); workers.current.push(w);
            const progreso = (e: MessageEvent<Mensaje>) => { if (e.data.tipo === "progreso" && pedido.current === id) setFase({ t: "modelo", cargado: e.data.cargado }); };
            w.addEventListener("message", progreso);
            try { await pedir(w, { tipo: "cargar", texto: true }, "listo"); } finally { w.removeEventListener("message", progreso); }
            conTexto.current = true;
        }
        const faltan = Array.from({ length: Math.max(0, k - workers.current.length) }, nuevo);
        workers.current.push(...faltan);
        await Promise.all(faltan.map((w) => pedir(w, { tipo: "cargar", texto: false }, "listo")));
        return workers.current.slice(0, k);
    }

    async function mirar(lista: { nombre: string; archivo: Blob; clave: string }[]) {
        const id = ++pedido.current, vigente = () => vivo.current && pedido.current === id;
        urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = [];
        setHallazgos(null); setFotos([]);
        setAviso(lista.length > MAX_FOTOS ? `Se miran las primeras ${MAX_FOTOS} fotos de ${lista.length}.` : "");
        const elegidas: Foto[] = lista.slice(0, MAX_FOTOS).map((f) => ({ ...f, vector: null }));
        if (!elegidas.length) return error("No hay fotos entre lo elegido. Sirven JPG, PNG, WebP, GIF y AVIF.");
        const guardados = await leerGuardados(elegidas.map((f) => f.clave));
        guardados.forEach((v, i) => { if (v?.length === 768) elegidas[i].vector = v; });
        const pendientes = elegidas.map((_, i) => i).filter((i) => !elegidas[i].vector);
        let ws: Worker[];
        try { ws = await abrir(Math.max(1, Math.min(hilos(), Math.ceil(pendientes.length / TANDA))), id); }
        catch { cerrarHilos(); if (vigente()) error("No se pudo cargar el modelo. Revisa la conexión y vuelve a intentarlo."); return; }
        if (!vigente()) return;
        let hechas = elegidas.length - pendientes.length, siguiente = 0, fallidas = 0;
        setFase({ t: "mirando", hechas, total: elegidas.length });
        const trabajar = async (w: Worker) => {
            while (siguiente < pendientes.length && vigente()) {
                const tanda = pendientes.slice(siguiente, siguiente + TANDA); siguiente += TANDA;
                for (const i of tanda) await abrible(elegidas[i]);
                const r = await pedir(w, { tipo: "mirar", fotos: tanda.map((i) => elegidas[i].archivo) }, "vistas");
                const nuevos: [string, Float32Array][] = [];
                r.vectores.forEach((v, k) => { const f = elegidas[tanda[k]]; f.vector = v; if (v) nuevos.push([f.clave, v]); else fallidas++; });
                void guardar(nuevos);
                hechas += tanda.length;
                if (vigente()) setFase({ t: "mirando", hechas, total: elegidas.length });
            }
        };
        try { await Promise.all(ws.map(trabajar)); } catch { if (vigente()) error("No se pudieron mirar las fotos. Vuelve a intentarlo."); return; }
        if (!vigente()) return;
        if (fallidas) setAviso((a) => `${a ? a + " " : ""}${fallidas === 1 ? "Una foto no se pudo abrir y quedó fuera" : `${fallidas} fotos no se pudieron abrir y quedaron fuera`}.`);
        setFotos(elegidas); setFase({ t: "lista" });
    }

    async function buscar(q: string) {
        const texto = q.trim();
        if (!texto || !fotos.length || !workers.current[0] || !conTexto.current) return;
        setConsulta(texto); setFase({ t: "buscando" });
        try {
            if (!tokenizador.current) {
                const r = await fetch(RUTAS_IA.encuentraTokenizador);
                if (!r.ok) throw new Error("tokenizador");
                tokenizador.current = new Tokenizador((await r.json()) as Vocab);
            }
            const r = await pedir(workers.current[0], { tipo: "leer", ids: tokenizador.current.codificar(texto) }, "consulta");
            if (!vivo.current) return;
            setHallazgos({ q: texto, lista: mejores(r.vector, fotos.map((f) => f.vector), MOSTRAR) });
            setFase({ t: "lista" });
        } catch { error("No se pudo buscar. Vuelve a intentarlo."); }
    }
    const alEnviar = (e: FormEvent) => { e.preventDefault(); void buscar(consulta); };

    const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
        const lista = [...(e.target.files ?? [])].filter(esFoto); e.target.value = "";
        if (!lista.length) return error("No hay fotos entre lo elegido. Sirven JPG, PNG, WebP, GIF y AVIF.");
        void mirar(lista.map((f) => ({ nombre: f.webkitRelativePath || f.name, archivo: f, clave: `${f.webkitRelativePath || f.name}|${f.size}|${f.lastModified}` })));
    };
    async function ejemplos() {
        setFase({ t: "modelo", cargado: 0 });
        try {
            const lista = await Promise.all(EJEMPLOS.map(async (e) => {
                const r = await fetch(`/ia/encuentra/${e.a}.jpg`); if (!r.ok) throw new Error();
                return { nombre: `${e.a}.jpg`, archivo: await r.blob(), clave: `ejemplo-${e.a}` };
            }));
            await mirar(lista);
        } catch { error("No se pudieron bajar las fotos de ejemplo. Revisa la conexión."); }
    }
    async function olvidar() { await olvidarTodo(); setAviso("Se borró lo guardado. La próxima vez las fotos se miran de nuevo."); }
    const [, repintar] = useState(0);
    useEffect(() => {
        if (!hallazgos) return;
        const pendientes = hallazgos.lista.map((h) => fotos[h.i]).filter((f) => f && esHeic(f.archivo, f.nombre));
        if (!pendientes.length) return;
        let sigue = true;
        void (async () => { for (const f of pendientes) { await abrible(f); f.url = undefined; } if (sigue) repintar((n) => n + 1); })();
        return () => { sigue = false; };
    }, [hallazgos, fotos]);
    const url = (f: Foto) => { if (!f.url) { f.url = URL.createObjectURL(f.archivo); urls.current.push(f.url); } return f.url; };

    const ocupado = fase.t === "modelo" || fase.t === "mirando" || fase.t === "buscando";
    const puedeBuscar = fotos.length > 0 && conTexto.current && !ocupado;
    const mejor = hallazgos?.lista[0]?.parecido ?? 0;
    return (
        <div className="ia-caso en-caso">
            <form className="en-busca" role="search" onSubmit={alEnviar}>
                <label htmlFor="en-q">Qué foto buscas</label>
                <div className="en-fila">
                    <input id="en-q" type="search" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="un perro en la playa" enterKeyHint="search" autoComplete="off" maxLength={200} disabled={!fotos.length} />
                    <button type="submit" className="boton lleno" disabled={!puedeBuscar || !consulta.trim()}>Buscar</button>
                </div>
                {fotos.length > 0 && (
                    <p className="en-ideas">
                        {IDEAS.map((q) => <button key={q} type="button" className="boton linea chico" onClick={() => void buscar(q)} disabled={!puedeBuscar}>{q}</button>)}
                    </p>
                )}
            </form>

            <div className="ia-fuente">
                <div className="ia-acciones">
                    <button type="button" className="boton lleno" onClick={() => carpeta.current?.click()} disabled={ocupado}>Elegir una carpeta</button>
                    <button type="button" className="boton linea" onClick={() => archivos.current?.click()} disabled={ocupado}>Elegir fotos</button>
                    <button type="button" className="boton linea" onClick={() => void ejemplos()} disabled={ocupado}>Probar con {EJEMPLOS.length} fotos de ejemplo</button>
                    <input ref={archivos} type="file" accept="image/*" multiple hidden onChange={alElegir} />
                    <input ref={carpeta} type="file" multiple hidden onChange={alElegir} />
                </div>
                <p className="ia-nota">
                    Hasta {MAX_FOTOS} fotos, también HEIC del iPhone. La primera vez baja el modelo (unos {PESO_MB}&nbsp;MB; conviene Wi‑Fi) y queda guardado. Cada foto se mira una sola vez:
                    lo que el modelo resume de ella (768 números, no la foto) queda en este navegador. Nada sale de tu equipo.
                    {" "}<button type="button" className="en-olvidar" onClick={() => void olvidar()} disabled={ocupado}>Olvidar lo guardado</button>
                </p>
            </div>

            <div className="ia-estado" role="status">
                {fase.t === "modelo" && (<><p>Bajando el modelo: {megas(fase.cargado)} de unos {PESO_MB}&nbsp;MB</p><progress max={PESO_MB * 1e6} value={Math.min(fase.cargado, PESO_MB * 1e6)} aria-label="Descarga del modelo" /></>)}
                {fase.t === "mirando" && (<><p>Mirando las fotos: {fase.hechas} de {fase.total}</p><progress max={fase.total} value={fase.hechas} aria-label="Fotos miradas" /></>)}
                {fase.t === "buscando" && <p>Buscando «{consulta}»…</p>}
                {fase.t === "lista" && !hallazgos && <p>{fotos.length === 1 ? "Una foto lista" : `${fotos.length} fotos listas`}. Escribe arriba qué buscas.</p>}
                {fase.t === "error" && <p className="ia-error">{fase.mensaje}</p>}
                {aviso && <p>{aviso}</p>}
            </div>

            {hallazgos && (
                <section className="en-resultado" aria-labelledby="en-titulo">
                    <h3 id="en-titulo" className="ia-subtitulo">{mejor < POCO ? `Ninguna foto se parece mucho a «${hallazgos.q}»; estas son las más cercanas` : `Lo más parecido a «${hallazgos.q}»`}</h3>
                    <ol className="en-grilla">
                        {hallazgos.lista.map((h) => {
                            const f = fotos[h.i];
                            return (
                                <li key={f.clave} style={{ "--p": Math.max(0, Math.min(1, h.parecido / 0.2)) } as CSSProperties}>
                                    <a href={url(f)} target="_blank" rel="noopener">
                                        {/* Fotos del propio equipo, en object URL: next/image no aplica. */}
                                        <img src={url(f)} alt="" loading="lazy" decoding="async" />
                                        <span className="en-nombre">{f.nombre}<span className="ia-oculto"> (se abre en otra pestaña)</span></span>
                                    </a>
                                    <SeguirCon de="encuentra" archivo={f.archivo} nombre={f.nombre} />
                                </li>
                            );
                        })}
                    </ol>
                    <p className="ia-nota">La raya bajo cada foto muestra cuánto se parece a lo buscado. Si no aparece lo que esperabas, prueba con otras palabras: «una playa», «el mar», «arena».</p>
                </section>
            )}
            {fotos.some((f) => f.clave.startsWith("ejemplo-")) && (
                <p className="ia-nota en-creditos">
                    Fotos de ejemplo de Wikimedia Commons:{" "}
                    {EJEMPLOS.map((e, k) => <span key={e.a}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.a}</a> ({e.autor}, {e.lic}){k < EJEMPLOS.length - 1 ? ", " : "."}</span>)}
                </p>
            )}
        </div>
    );
}
