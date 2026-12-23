"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Worker as Lector } from "tesseract.js";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { ImageDropzone, useSinAbrirArchivoSoltado } from "@/components/tools/ImageDropzone";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { agrandar, ajustar, azarFijo, azarSeguro, buscarTexto, cubierto, datosSensibles, type Caja, type Forma, type Modo, type Palabra, type Zona } from "@/lib/tools/censura";
import { buscarCaras } from "@/lib/tools/caras";
import { armarLector, leerPalabras } from "@/lib/tools/lector";
import { canvasToBlob, loadImageSource } from "@/lib/tools/image-processing";
import { formatoSalida } from "@/lib/tools/formato-salida";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { pintarZonas } from "./pintar";
import "./censura.css";

const SLUG = "censurar-imagen", LADO_VISTA = 1600, LADO_LECTURA = 2200, MINIMO_LECTURA = 1400;
const MODOS: { valor: Modo; texto: string }[] = [{ valor: "negro", texto: "Negro" }, { valor: "pixelar", texto: "Pixelado" }, { valor: "difuminar", texto: "Difuminado" }];
const FORMAS: { valor: Forma; texto: string }[] = [{ valor: "recuadro", texto: "Recuadro" }, { valor: "ovalo", texto: "Óvalo" }];
interface Foto { imagen: HTMLImageElement; nombre: string; tipo: string; ancho: number; alto: number; url: string }
/** Lo que se está haciendo con el puntero: dibujar una zona, moverla o estirar una esquina (con la opuesta fija). */
type Gesto = { tipo: "nueva" | "estirar"; id: number; fijoX: number; fijoY: number; antes: Zona[]; movio: boolean } | { tipo: "mover"; id: number; dx: number; dy: number; antes: Zona[]; movio: boolean };
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Censurar una imagen: tapa datos y caras sobre los píxeles de una copia, y los busca si se lo piden. Nada sale del equipo. */
export function CensurarImagen() {
    useSinAbrirArchivoSoltado();
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const [foto, setFoto] = useState<Foto | null>(null), [zonas, setZonas] = useState<Zona[]>([]), [elegida, setElegida] = useState<number | null>(null), [atras, setAtras] = useState<Zona[][]>([]);
    const [modo, setModo] = useState<Modo>("negro"), [forma, setForma] = useState<Forma>("recuadro"), [buscado, setBuscado] = useState("");
    const [avance, setAvance] = useState<{ que: string; v?: number } | null>(null), [dicho, setDicho] = useState<{ texto: string; mal?: boolean }>({ texto: "" }), [bajando, setBajando] = useState(false);
    const [puedeCopiar, setPuedeCopiar] = useState(false), [puedeCompartir, setPuedeCompartir] = useState(false), [leida, setLeida] = useState(false);
    const lienzo = useRef<HTMLCanvasElement>(null), base = useRef<HTMLCanvasElement | null>(null), escena = useRef<HTMLDivElement>(null), gesto = useRef<Gesto | null>(null);
    const lector = useRef<Promise<Lector> | null>(null), lineas = useRef<Palabra[][] | null>(null), turno = useRef(0), siguiente = useRef(1), url = useRef<string | null>(null);

    useEffect(() => {
        setPuedeCopiar(typeof ClipboardItem === "function" && !!navigator.clipboard?.write);
        setPuedeCompartir(typeof navigator.canShare === "function" && matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- el turno es un número: al salir se sube el que esté vigente
        return () => { turno.current++; void lector.current?.then((w) => w.terminate(), () => undefined); if (url.current) URL.revokeObjectURL(url.current); };
    }, []);

    const limpiar = () => { setZonas([]); setAtras([]); setElegida(null); setDicho({ texto: "" }); setAvance(null); setLeida(false); lineas.current = null; };
    const recibir = useCallback((archivo: File, u: string) => {
        const mio = ++turno.current; if (url.current && url.current !== u) URL.revokeObjectURL(url.current); url.current = u; limpiar();
        loadImageSource(u).then((imagen) => { if (mio === turno.current) setFoto({ imagen, nombre: archivo.name, tipo: archivo.type, ancho: imagen.naturalWidth, alto: imagen.naturalHeight, url: u }); })
            .catch(() => { if (mio === turno.current) setDicho({ texto: "No se pudo leer la imagen. Prueba con otro archivo.", mal: true }); });
    }, []);
    const cambiarFoto = () => { turno.current++; if (url.current) URL.revokeObjectURL(url.current); url.current = null; base.current = null; setFoto(null); limpiar(); };

    // La foto, una sola vez, al tamaño de la vista; después cada cambio solo la copia y dibuja las zonas encima.
    useEffect(() => {
        if (!foto || !lienzo.current) return;
        const k = Math.min(1, LADO_VISTA / Math.max(foto.ancho, foto.alto)), b = document.createElement("canvas"); b.width = lienzo.current.width = Math.max(1, Math.round(foto.ancho * k)); b.height = lienzo.current.height = Math.max(1, Math.round(foto.alto * k));
        const g = b.getContext("2d"); if (g) { g.imageSmoothingQuality = "high"; g.drawImage(foto.imagen, 0, 0, b.width, b.height); } base.current = b;
        return () => { b.width = b.height = 0; };
    }, [foto]);
    useEffect(() => {
        const c = lienzo.current, b = base.current, g = c?.getContext("2d"); if (!foto || !c || !b || !g) return;
        const cuadro = requestAnimationFrame(() => { g.clearRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0); pintarZonas(g, b, zonas, b.width / foto.ancho, foto, (z) => azarFijo(z.id)); });
        return () => cancelAnimationFrame(cuadro);
    }, [foto, zonas]);

    const guardar = (antes: Zona[]) => setAtras((a) => [...a.slice(-49), antes]);
    const poner = (nuevas: Zona[], antes = zonas) => { guardar(antes); setZonas(nuevas); };
    const deshacer = () => { const antes = atras.at(-1); if (!antes) return; setAtras(atras.slice(0, -1)); setZonas(antes); setElegida((e) => (antes.some((z) => z.id === e) ? e : null)); setDicho({ texto: "Se deshizo el último cambio." }); };
    const quitar = (id: number) => { poner(zonas.filter((z) => z.id !== id)); if (elegida === id) setElegida(null); };
    const actual = zonas.find((z) => z.id === elegida) ?? null;
    const nombreDe = (z: Zona) => `${z.que ?? "Zona"} ${zonas.filter((o) => (o.que ?? "") === (z.que ?? "")).findIndex((o) => o.id === z.id) + 1}`;
    const cambiar = (que: Partial<Pick<Zona, "modo" | "forma">>) => { if (que.modo) setModo(que.modo); if (que.forma) setForma(que.forma); if (actual) poner(zonas.map((z) => (z.id === actual.id ? { ...z, ...que } : z))); };
    /** Suma cajas encontradas, sin repetir lo que ya está tapado. */
    const sumar = (cajas: (Caja & { que?: string; modo: Modo; forma: Forma })[]) => {
        if (!foto) return 0;
        const nuevas: Zona[] = [];
        for (const { que, modo: m, forma: f, ...c } of cajas) { const a = ajustar(c, foto.ancho, foto.alto); if (a && ![...zonas, ...nuevas].some((z) => cubierto(a, z) > 0.85)) nuevas.push({ ...a, id: siguiente.current++, modo: m, forma: f, que }); }
        if (nuevas.length) poner([...zonas, ...nuevas]); return nuevas.length;
    };
    const conBorde = (c: Caja): Caja => agrandar(c, c.h * 0.22, c.h * 0.18);

    /** Lee la foto una vez: a un tamaño en que las letras se distinguen, sin pasarse de lo que aguanta un teléfono. */
    const leer = async (mio: number) => {
        if (lineas.current || !foto) return lineas.current ?? [];
        lector.current ??= armarLector((v) => setAvance((a) => (a ? { ...a, v } : a))); lector.current.catch(() => { lector.current = null; });
        const w = await lector.current; if (mio !== turno.current) return [];
        const mayor = Math.max(foto.ancho, foto.alto), k = mayor > LADO_LECTURA ? LADO_LECTURA / mayor : mayor < MINIMO_LECTURA ? Math.min(MINIMO_LECTURA / mayor, 3) : 1, c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(foto.ancho * k)); c.height = Math.max(1, Math.round(foto.alto * k)); const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(foto.imagen, 0, 0, c.width, c.height);
        try { const l = await leerPalabras(w, c, k); if (mio === turno.current) { lineas.current = l; setLeida(l.length > 0); } return l; } finally { c.width = c.height = 0; }
    };
    const buscar = async () => {
        if (!foto || avance) return;
        const mio = turno.current; setDicho({ texto: "" }); setAvance({ que: "Buscando caras…" });
        const caras = await buscarCaras(foto.imagen, foto.ancho, foto.alto).catch(() => null); if (mio !== turno.current) return;
        setAvance({ que: "Leyendo el texto de la foto…" });
        const datos = await leer(mio).then(datosSensibles, () => null); if (mio !== turno.current) return;
        setAvance(null);
        if (!caras && !datos) { setDicho({ texto: "No se pudo buscar. Revisa tu conexión: la primera vez hay que bajar los lectores. Igual puedes marcar las zonas a mano.", mal: true }); return; }
        const n = sumar([...(caras ?? []).map((c) => ({ ...agrandar(c, c.w * 0.14, c.h * 0.16), que: "Cara", modo: "pixelar" as const, forma: "ovalo" as const })), ...(datos ?? []).map((d) => ({ ...conBorde(d.caja), que: d.que, modo: "negro" as const, forma: "recuadro" as const }))]);
        const encontrado = [caras?.length ? cuantos(caras.length, "cara", "caras") : "", datos?.length ? cuantos(datos.length, "dato", "datos") : ""].filter(Boolean).join(" y ");
        const falta = !caras ? " No se pudieron buscar caras." : !datos ? " No se pudo leer el texto." : "";
        setDicho({ texto: encontrado ? `${n ? "Se taparon" : "Ya estaban tapados"}: ${encontrado}.${falta} Revisa la foto: los nombres y la letra a mano no se reconocen.` : `No se encontraron caras ni datos conocidos.${falta} Marca a mano lo que quieras tapar.` });
        trackImmediate("process", { type: "search" });
    };
    const taparTexto = async () => {
        if (!foto || avance || !buscado.trim()) return;
        const mio = turno.current; setDicho({ texto: "" }); if (!lineas.current) setAvance({ que: "Leyendo el texto de la foto…" });
        const l = await leer(mio).catch(() => null); if (mio !== turno.current) return; setAvance(null);
        if (!l) { setDicho({ texto: "No se pudo leer la foto. Revisa tu conexión y prueba de nuevo.", mal: true }); return; }
        const cajas = buscarTexto(l, buscado), n = sumar(cajas.map((c) => ({ ...conBorde(c), que: "Texto", modo: "negro" as const, forma: "recuadro" as const })));
        setDicho({ texto: !cajas.length ? `«${buscado.trim()}» no aparece en lo que se pudo leer: márcalo a mano.` : n ? `Se tapó «${buscado.trim()}» en ${cuantos(n, "lugar", "lugares")}.` : `«${buscado.trim()}» ya estaba tapado.`, mal: !cajas.length });
        if (n) setBuscado("");
    };

    /** El punto de la foto (en sus píxeles) bajo el puntero. */
    const punto = (e: PointerEvent) => { const r = escena.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * foto!.ancho, y: ((e.clientY - r.top) / r.height) * foto!.alto }; };
    const alBajar = (e: PointerEvent<HTMLDivElement>) => {
        if (!foto || e.button !== 0 || gesto.current) return;
        const p = punto(e), t = e.target as HTMLElement, id = Number(t.closest<HTMLElement>("[data-zona]")?.dataset.zona ?? 0), z = zonas.find((o) => o.id === id), esquina = t.dataset.esquina;
        escena.current!.setPointerCapture(e.pointerId);
        if (z && esquina) gesto.current = { tipo: "estirar", id, fijoX: esquina.includes("o") ? z.x + z.w : z.x, fijoY: esquina.includes("n") ? z.y + z.h : z.y, antes: zonas, movio: false };
        else if (z) gesto.current = { tipo: "mover", id, dx: p.x - z.x, dy: p.y - z.y, antes: zonas, movio: false };
        else gesto.current = { tipo: "nueva", id: siguiente.current++, fijoX: p.x, fijoY: p.y, antes: zonas, movio: false };
        if (z) setElegida(id);
    };
    const alMover = (e: PointerEvent<HTMLDivElement>) => {
        const q = gesto.current; if (!q || !foto) return;
        const p = punto(e), px = foto.ancho / escena.current!.getBoundingClientRect().width, z = q.antes.find((o) => o.id === q.id);
        if (!q.movio) { const lejos = q.tipo === "mover" ? Math.hypot(p.x - q.dx - z!.x, p.y - q.dy - z!.y) : q.tipo === "nueva" ? Math.hypot(p.x - q.fijoX, p.y - q.fijoY) : Infinity; if (lejos < 5 * px) return; q.movio = true; if (q.tipo === "nueva") setElegida(q.id); }
        if (q.tipo === "mover") { const x = Math.min(Math.max(0, p.x - q.dx), foto.ancho - z!.w), y = Math.min(Math.max(0, p.y - q.dy), foto.alto - z!.h); setZonas(q.antes.map((o) => (o.id === q.id ? { ...o, x: Math.round(x), y: Math.round(y) } : o))); return; }
        const c = ajustar({ x: q.fijoX, y: q.fijoY, w: p.x - q.fijoX, h: p.y - q.fijoY }, foto.ancho, foto.alto); if (!c) return;
        setZonas(q.tipo === "nueva" ? [...q.antes, { ...c, id: q.id, modo, forma }] : q.antes.map((o) => (o.id === q.id ? { ...o, ...c } : o)));
    };
    const alSoltar = (e: PointerEvent<HTMLDivElement>) => {
        const q = gesto.current; if (!q || !foto) return; gesto.current = null;
        if (q.movio) { guardar(q.antes); return; }
        if (q.tipo !== "nueva" || e.type !== "pointerup") return;
        // Un toque sin arrastrar: si la foto ya se leyó, tapa la palabra que está debajo.
        const p = punto(e), w = lineas.current?.flat().find((o) => p.x >= o.x - 3 && p.x <= o.x + o.w + 3 && p.y >= o.y - 3 && p.y <= o.y + o.h + 3);
        if (w) { sumar([{ x: w.x - w.h * 0.22, y: w.y - w.h * 0.18, w: w.w + w.h * 0.44, h: w.h * 1.36, que: "Texto", modo, forma: "recuadro" }]); setDicho({ texto: "Se tapó esa palabra." }); } else setElegida(null);
    };
    /** Mueve (o agranda, con `tamano`) la zona elegida; vale para las flechas del teclado y para los botones del panel. */
    const empujar = (z: Zona, dx: number, dy: number, tamano: boolean) => {
        if (!foto) return; const paso = Math.max(1, Math.round(Math.max(foto.ancho, foto.alto) / 100));
        const c = tamano ? { ...z, w: Math.max(paso, z.w + dx * paso), h: Math.max(paso, z.h + dy * paso) } : { ...z, x: Math.min(Math.max(0, z.x + dx * paso), foto.ancho - z.w), y: Math.min(Math.max(0, z.y + dy * paso), foto.alto - z.h) };
        const a = ajustar(c, foto.ancho, foto.alto); if (a) poner(zonas.map((o) => (o.id === z.id ? { ...o, ...a } : o)));
    };
    const alTeclear = (e: KeyboardEvent, z: Zona) => {
        const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
        if (d) { e.preventDefault(); empujar(z, d[0], d[1], e.shiftKey); } else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); quitar(z.id); setDicho({ texto: "Zona quitada." }); escena.current?.focus(); }
    };
    const agregar = () => { if (!foto) return; const lado = Math.round(Math.min(foto.ancho, foto.alto) * 0.24), id = siguiente.current++, z: Zona = { id, x: Math.round((foto.ancho - lado * 1.6) / 2), y: Math.round((foto.alto - lado) / 2), w: Math.round(lado * 1.6), h: lado, modo, forma }; const a = ajustar(z, foto.ancho, foto.alto); if (a) { poner([...zonas, { ...z, ...a }]); setElegida(id); } };

    const formato = formatoSalida(foto?.tipo);
    const exportar = async (tipo = formato.tipo): Promise<Blob> => {
        const c = document.createElement("canvas"); c.width = foto!.ancho; c.height = foto!.alto;
        try { const g = c.getContext("2d"); if (!g) throw new Error("sin lienzo"); g.drawImage(foto!.imagen, 0, 0); const azar = azarSeguro(); pintarZonas(g, foto!.imagen, zonas, 1, foto!, () => azar); return await canvasToBlob(c, tipo, 0.92); } finally { c.width = c.height = 0; }
    };
    const nombreSalida = (b: Blob) => `${nombreArchivo(foto!.nombre, "imagen")}_censurada.${formatoSalida(b.type).extension}`;
    const entregar = async (como: "bajar" | "copiar" | "compartir") => {
        if (!foto || bajando) return; setBajando(true);
        try {
            if (como === "copiar") await navigator.clipboard.write([new ClipboardItem({ "image/png": exportar("image/png") })]);
            else { const b = await exportar(); if (como === "bajar") descargarBlob(b, nombreSalida(b)); else await navigator.share({ files: [new File([b], nombreSalida(b), { type: b.type })] }); }
            setDicho({ texto: como === "copiar" ? "Imagen copiada: pégala donde quieras." : como === "bajar" ? "Copia descargada. Tu foto original no cambió." : "" }); trackImmediate("use", { action: como });
        } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setDicho({ texto: como === "copiar" ? "El navegador no dejó copiar la imagen: descárgala." : "No se pudo armar la copia. Si la foto es muy grande, achícala primero en Redimensionar.", mal: true }); } finally { setBajando(false); }
    };

    if (!foto) return <div className="cz-inicio"><ImageDropzone onImageLoad={recibir} ejemplo="credencial" label="Arrastra o pega la foto que vas a compartir" sublabel="JPG, PNG, WebP o HEIC. Se trabaja en tu equipo: no se sube." /><p className="cl-estado cl-mal" role="status">{dicho.mal ? dicho.texto : ""}</p></div>;

    const pc = (n: number, de: number) => `${(n / de) * 100}%`, textoFlojo = zonas.some((z) => z.modo !== "negro" && z.forma === "recuadro");
    const entrada = (
        <>
            <LadoCabecera titulo={foto.nombre}>
                <Accion disabled={!atras.length} onClick={deshacer}>Deshacer</Accion>
                <Accion onClick={cambiarFoto}>Cambiar foto</Accion>
            </LadoCabecera>
            <div className="cz-marco" style={{ "--cz-ancho": foto.ancho, "--cz-alto": foto.alto } as CSSProperties} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); deshacer(); } }}>
                <div ref={escena} className="cz-escena" tabIndex={-1} onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar} onLostPointerCapture={alSoltar}>
                    <canvas ref={lienzo} role="img" aria-label={`La foto con ${cuantos(zonas.length, "zona tapada", "zonas tapadas")}`} />
                    {zonas.map((z) => (
                        <div key={z.id} className="cz-zona" role="group" aria-label={nombreDe(z)} data-zona={z.id} data-forma={z.forma} data-elegida={z.id === elegida || undefined} style={{ left: pc(z.x, foto.ancho), top: pc(z.y, foto.alto), width: pc(z.w, foto.ancho), height: pc(z.h, foto.alto) }}>
                            <button type="button" className="cz-tomar" aria-label={`${nombreDe(z)}. Flechas para mover, Mayús y flechas para cambiar el tamaño, Suprimir para quitar.`} aria-pressed={z.id === elegida} onFocus={() => setElegida(z.id)} onKeyDown={(e) => alTeclear(e, z)} />
                            {z.id === elegida ? ["no", "ne", "so", "se"].map((q) => <i key={q} data-esquina={q} aria-hidden="true" />) : null}
                        </div>
                    ))}
                </div>
            </div>
            <p className="cl-nota">{leida ? "Toca una palabra para taparla o arrastra para marcar una zona." : "Arrastra sobre la foto para marcar una zona. Con las esquinas cambias su tamaño."}</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Tu copia">
                {puedeCompartir ? <Accion disabled={!zonas.length || bajando} onClick={() => void entregar("compartir")}>Compartir</Accion> : puedeCopiar ? <Accion disabled={!zonas.length || bajando} onClick={() => void entregar("copiar")}>Copiar</Accion> : null}
                <Accion principal={zonas.length > 0} disabled={!zonas.length || bajando} onClick={() => void entregar("bajar")}>{bajando ? "Preparando…" : "Descargar"}</Accion>
            </LadoCabecera>
            <div className="cz-buscar">
                <Accion principal={!zonas.length} disabled={!!avance} onClick={() => void buscar()}>Buscar caras y datos</Accion>
                <Accion onClick={agregar}>Agregar una zona</Accion>
                <p className="cl-nota">Encuentra caras, RUT, teléfonos, correos, direcciones, tarjetas y patentes. La primera vez baja unos 20 MB.</p>
            </div>
            {avance ? <progress className="do-avance" value={avance.v} max={1} aria-label={avance.que} /> : null}
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance ? avance.que : dicho.texto}</p>
            <form className="cz-texto" onSubmit={(e) => { e.preventDefault(); void taparTexto(); }}>
                <Campo htmlFor="cz-texto" etiqueta="Tapar un texto" ayuda="un nombre, una dirección">
                    <input id="cz-texto" className="cl-entrada cl-chica" value={buscado} maxLength={80} autoComplete="off" spellCheck={false} onChange={(e) => setBuscado(e.target.value)} />
                </Campo>
                <button type="submit" className="md-accion" disabled={!buscado.trim() || !!avance}>Tapar</button>
            </form>
            <Selector etiqueta={actual ? `Cómo se tapa: ${nombreDe(actual)}` : "Cómo se tapa"} valor={actual?.modo ?? modo} alCambiar={(m) => cambiar({ modo: m })} opciones={MODOS} />
            <Selector etiqueta="Forma" valor={actual?.forma ?? forma} alCambiar={(f) => cambiar({ forma: f })} opciones={FORMAS} />
            {textoFlojo ? <p className="cl-nota">Para texto usa negro: hay programas que adivinan letras pixeladas o borrosas.</p> : null}
            {actual ? (
                <div className="cz-ajuste" role="group" aria-label={`Mover y cambiar el tamaño de ${nombreDe(actual)}`}>
                    {([["Izquierda", -1, 0], ["Derecha", 1, 0], ["Arriba", 0, -1], ["Abajo", 0, 1]] as const).map(([t, x, y]) => <Accion key={t} onClick={() => empujar(actual, x, y, false)}>{t}</Accion>)}
                    <Accion onClick={() => empujar(actual, 1, 1, true)}>Más grande</Accion><Accion onClick={() => empujar(actual, -1, -1, true)}>Más chica</Accion>
                </div>
            ) : null}
            {zonas.length ? (
                <div className="md-seccion">
                    <div className="cz-titulo"><h3>{cuantos(zonas.length, "zona tapada", "zonas tapadas")}</h3><Accion onClick={() => { poner([]); setElegida(null); setDicho({ texto: "Se quitaron todas las zonas." }); }}>Quitar todas</Accion></div>
                    <ul className="cz-lista">
                        {zonas.map((z) => (
                            <li key={z.id} data-elegida={z.id === elegida || undefined}>
                                <button type="button" aria-pressed={z.id === elegida} onClick={() => setElegida(z.id === elegida ? null : z.id)}>{nombreDe(z)}<small>{MODOS.find((m) => m.valor === z.modo)!.texto.toLowerCase()}</small></button>
                                <button type="button" className="cz-quitar" aria-label={`Quitar ${nombreDe(z)}`} onClick={() => quitar(z.id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            <Estado partes={[`Sale en ${formato.nombre}, de ${foto.ancho} × ${foto.alto} px, sin ubicación ni datos de la cámara`, dondeSeProcesa(SLUG)]} />
        </>
    );
    return <div className="do-ancha cz"><MesaDos etiqueta="Censurar una imagen" entrada={entrada} resultado={resultado} /></div>;
}
