"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone } from "@/components/tools/ImageDropzone";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import {
    asciiAAnsi, asciiAHtml, enfocar, escalaExportacion, estirarLuces, medidasAscii, pintarAscii, pixelesAAscii, pixelesABraille, type ResultadoAscii,
} from "@/lib/tools/ascii";
import { descargarBlob, descargarTexto, nombreArchivo } from "@/lib/tools/descargar";
import { imagenDeEjemplo } from "@/lib/tools/foto-ejemplo";
import { canvasToBlob } from "@/lib/tools/image-processing";
import "@/components/tools/chile/chile.css";

const SLUG = "ascii";
/** De oscuro a claro. «propio» usa los que escriba la persona; «braille» no usa rampa. */
const RAMPAS = {
    estandar: " .:-=+*#%@",
    detallado: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    braille: "",
    bloques: " ░▒▓█",
    simple: " .oO@",
    binario: "01",
    propio: "",
};
type Estilo = keyof typeof RAMPAS;
const ESTILOS: [Estilo, string][] = [["estandar", "Estándar"], ["detallado", "Detallado"], ["braille", "Braille"], ["bloques", "Bloques"], ["simple", "Simple"], ["binario", "Binario"], ["propio", "Mis letras"]];
type Color = "uno" | "foto" | "verde" | "ambar";
const COLORES: { valor: Color; texto: string }[] = [{ valor: "uno", texto: "Un color" }, { valor: "foto", texto: "Los de la foto" }, { valor: "verde", texto: "Verde" }, { valor: "ambar", texto: "Ámbar" }];
type Fondo = "oscuro" | "claro" | "transparente";
const FONDOS: { valor: Fondo; texto: string }[] = [{ valor: "oscuro", texto: "Oscuro" }, { valor: "claro", texto: "Claro" }, { valor: "transparente", texto: "Transparente" }];
interface Ajustes { ancho: number; estilo: Estilo; propias: string; color: Color; fondo: Fondo; invertir: boolean; espaciado: boolean; luces: boolean; enfocar: boolean; brillo: number; contraste: number; saturacion: number }
const INICIO: Ajustes = { ancho: 90, estilo: "estandar", propias: "", color: "uno", fondo: "oscuro", invertir: false, espaciado: false, luces: true, enfocar: false, brillo: 0, contraste: 0, saturacion: 0 };
/** Tope de la imagen: 10 MB, 8000 px por lado y 25 megapíxeles, para no agotar la memoria al abrirla. */
const MAXIMO = { bytes: 10 * 1024 * 1024, lado: 8000, pixeles: 25_000_000 };
const TINTAS = { oscuro: { fondo: "#0f1724", texto: "#d4d4d4" }, claro: { fondo: "#ffffff", texto: "#1b1f27" } };
const tintaDe = (a: Ajustes) => (a.color === "verde" ? "#4ade80" : a.color === "ambar" ? "#fbbf24" : TINTAS[a.fondo === "claro" ? "claro" : "oscuro"].texto);
const fondoDe = (a: Ajustes) => (a.fondo === "transparente" ? null : TINTAS[a.fondo].fondo);
/** Milisegundos entre cuadros de la cámara: 15 por segundo se ven vivos y no calientan el teléfono. */
const CUADRO = 66;

/** Muestrea la imagen o el video al tamaño de la grilla y la pasa a caracteres. */
function convertir(lienzo: HTMLCanvasElement, fuente: CanvasImageSource, w: number, h: number, a: Ajustes, espejo: boolean): ResultadoAscii | null {
    const c = lienzo.getContext("2d", { willReadFrequently: true });
    if (!c || !w || !h) return null;
    const braille = a.estilo === "braille", columnas = a.ancho, filas = Math.max(1, Math.round(columnas * (h / w) * .5));
    const ancho = braille ? columnas * 2 : columnas, alto = braille ? filas * 4 : filas;
    lienzo.width = ancho; lienzo.height = alto;
    // Lo transparente cuenta como fondo: sin esto, un logo PNG salía sobre negro también con fondo claro.
    c.fillStyle = a.fondo === "claro" ? "#fff" : "#000"; c.fillRect(0, 0, ancho, alto);
    if (espejo) { c.translate(ancho, 0); c.scale(-1, 1); }
    c.filter = `brightness(${1 + a.brillo / 100}) contrast(${1 + a.contraste / 100}) saturate(${1 + a.saturacion / 100})`;
    c.drawImage(fuente, 0, 0, ancho, alto);
    let pixeles: Uint8ClampedArray = c.getImageData(0, 0, ancho, alto).data;
    if (a.luces) pixeles = estirarLuces(pixeles);
    if (a.enfocar) pixeles = enfocar(pixeles, ancho, alto);
    // Sobre fondo claro los caracteres oscurecen en vez de iluminar: la rampa va al revés.
    const alReves = (a.fondo === "claro") !== a.invertir;
    if (braille) return pixelesABraille(pixeles, columnas, filas, alReves);
    const rampa = Array.from(a.estilo === "propio" && a.propias ? a.propias : RAMPAS[a.estilo] || RAMPAS.estandar);
    return pixelesAAscii(pixeles, ancho, alto, alReves ? rampa.reverse() : rampa, a.espaciado);
}

export default function ArteAscii() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    const [a, setA] = useState(INICIO), [arte, setArte] = useState<{ r: ResultadoAscii; a: Ajustes } | null>(null);
    const [nombre, setNombre] = useState(""), [vista, setVista] = useState<string | null>(null), [error, setError] = useState(""), [creando, setCreando] = useState(false);
    const [camara, setCamara] = useState<"no" | "pidiendo" | "viva" | "quieta">("no"), [hayCamara, setHayCamara] = useState(false);
    const poner = (p: Partial<Ajustes>) => setA((x) => ({ ...x, ...p }));

    const muestreo = useRef<HTMLCanvasElement | null>(null), mapa = useRef<ImageBitmap | null>(null), video = useRef<HTMLVideoElement>(null), flujo = useRef<MediaStream | null>(null);
    const ajustes = useRef(a), version = useRef(0), marco = useRef<HTMLDivElement>(null), texto = useRef<HTMLPreElement>(null), color = useRef<HTMLCanvasElement>(null);
    useEffect(() => { ajustes.current = a; }, [a]);

    const rehacer = useCallback((x: Ajustes) => {
        const lienzo = muestreo.current ??= document.createElement("canvas"), v = video.current;
        try {
            const r = flujo.current && v ? convertir(lienzo, v, v.videoWidth, v.videoHeight, x, true) : mapa.current ? convertir(lienzo, mapa.current, mapa.current.width, mapa.current.height, x, false) : null;
            if (r) setArte({ r, a: x });
        } catch { setError("No se pudo convertir la imagen."); }
    }, []);
    // Una espera corta tras el último cambio: arrastrar un deslizador no convierte en cada paso.
    useEffect(() => { const t = setTimeout(() => rehacer(a), 60); return () => clearTimeout(t); }, [a, rehacer]);

    const apagar = useCallback(() => {
        flujo.current?.getTracks().forEach((t) => t.stop());
        flujo.current = null;
        setCamara("no");
    }, []);
    const abrir = useCallback(async (archivo: File, deEjemplo = false) => {
        const mia = ++version.current;
        setError("");
        let bmp: ImageBitmap;
        try { bmp = await createImageBitmap(archivo); } catch { setError("No se pudo abrir la imagen. El archivo puede estar dañado."); return; }
        if (mia !== version.current) { bmp.close(); return; }
        if (bmp.width > MAXIMO.lado || bmp.height > MAXIMO.lado || bmp.width * bmp.height > MAXIMO.pixeles) {
            bmp.close(); setError(`La imagen es demasiado grande: máximo ${MAXIMO.lado} px por lado y ${MAXIMO.pixeles / 1_000_000} megapíxeles.`); return;
        }
        apagar();
        mapa.current?.close(); mapa.current = bmp;
        setNombre(deEjemplo ? "" : archivo.name);
        setVista((vieja) => { if (vieja) URL.revokeObjectURL(vieja); return deEjemplo ? null : URL.createObjectURL(archivo); });
        rehacer(ajustes.current);
    }, [apagar, rehacer]);
    const ponerEjemplo = useCallback(() => void imagenDeEjemplo().then((f) => abrir(f, true)).catch(() => {}), [abrir]);

    const encender = useCallback(async () => {
        // Al llegar desde otra página del sitio sigue mandando el permiso de la primera, que no deja usar la cámara: se vuelve a cargar aquí.
        const carga = performance.getEntriesByType("navigation")[0];
        if (carga && new URL(carga.name).pathname !== location.pathname) { location.hash = "camara"; location.reload(); return; }
        const mia = ++version.current;
        setError(""); setCamara("pidiendo");
        try {
            const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
            if (mia !== version.current || !video.current) { s.getTracks().forEach((t) => t.stop()); return; }
            flujo.current = s; video.current.srcObject = s;
            await video.current.play();
            mapa.current?.close(); mapa.current = null;
            setNombre("camara"); setVista((vieja) => { if (vieja) URL.revokeObjectURL(vieja); return null; });
            setCamara("viva");
            trackImmediate("process", { type: "camara" });
        } catch (e) {
            const cual = (e as DOMException)?.name;
            apagar();
            setError(cual === "NotAllowedError" ? "El navegador no dio permiso para usar la cámara." : cual === "NotFoundError" ? "No se encontró una cámara." : "No se pudo encender la cámara.");
        }
    }, [apagar, trackImmediate]);
    useEffect(() => {
        if (camara !== "viva") return;
        const t = setInterval(() => { if (!document.hidden) rehacer(ajustes.current); }, CUADRO);
        return () => clearInterval(t);
    }, [camara, rehacer]);
    const listo = !isLoading && isAuthorized;
    useEffect(() => {
        if (!listo) return;
        // En la ventana del modo escritorio la página que enmarca no permite la cámara.
        setHayCamara(!!navigator.mediaDevices?.getUserMedia && window.top === window && !location.pathname.startsWith("/escritorio"));
        if (location.hash === "#camara") { history.replaceState(history.state, "", location.pathname + location.search); void encender(); } else ponerEjemplo();
    }, [listo, encender, ponerEjemplo]);
    useEffect(() => () => { version.current++; flujo.current?.getTracks().forEach((t) => t.stop()); flujo.current = null; mapa.current?.close(); mapa.current = null; }, []);

    // El arte llena el ancho: se mide con una letra conocida y se ajusta, sea cual sea la fuente (la de braille suele ser otra).
    const enLienzo = arte?.a.color === "foto", columnas = arte?.r.columnas ?? 0, filas = arte?.r.filas ?? 0, estilo = arte?.a.estilo;
    useLayoutEffect(() => {
        const caja = marco.current, pre = texto.current;
        if (!caja || !pre || enLienzo) return;
        const ajustar = () => {
            pre.style.fontSize = "10px";
            const lleno = pre.getBoundingClientRect(), cabeAlto = document.fullscreenElement === caja ? (caja.clientHeight / lleno.height) * 10 : Infinity;
            pre.style.fontSize = `${Math.max(1, Math.min((caja.clientWidth / Math.max(1, lleno.width)) * 10, cabeAlto) - .01)}px`;
        };
        ajustar();
        const ro = new ResizeObserver(ajustar);
        ro.observe(caja);
        return () => ro.disconnect();
    }, [enLienzo, columnas, filas, estilo]);
    // Con los colores de la foto se pinta en un lienzo: una etiqueta por carácter eran hasta 27.000 nodos.
    useEffect(() => {
        const c = color.current?.getContext("2d");
        if (!arte || !enLienzo || !c || !color.current) return;
        const { ancho, alto } = medidasAscii(c, arte.r, 10);
        pintarAscii(color.current, arte.r, { tamFuente: 10, conColor: true, colorTexto: tintaDe(arte.a), fondo: null, escala: escalaExportacion(ancho, alto, 1.6) });
    }, [arte, enLienzo]);

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Generador de arte ASCII"} />;

    const base = `${nombreArchivo(nombre, "arte")}-ascii`, letras = arte ? arte.r.texto.length : 0;
    const bajar = async (tipo: "txt" | "png" | "html" | "ans") => {
        if (!arte || creando) return;
        const { r, a: x } = arte, fondo = fondoDe(x), tinta = tintaDe(x), conColor = x.color === "foto";
        setError("");
        if (tipo === "txt") descargarTexto(r.texto, `${base}.txt`);
        else if (tipo === "html") descargarTexto(asciiAHtml(r, nombre || "imagen", fondo, conColor, tinta), `${base}.html`, "text/html");
        else if (tipo === "ans") descargarTexto(asciiAAnsi(r), `${base}.ans`);
        else {
            setCreando(true);
            try {
                const lienzo = document.createElement("canvas"), c = lienzo.getContext("2d");
                if (!c) throw new Error("Sin lienzo");
                const { ancho, alto } = medidasAscii(c, r, 14);
                pintarAscii(lienzo, r, { tamFuente: 14, conColor, colorTexto: tinta, fondo, escala: escalaExportacion(ancho, alto) });
                descargarBlob(await canvasToBlob(lienzo, "image/png"), `${base}.png`);
            } catch { setError("No se pudo crear el PNG. Prueba con menos columnas."); } finally { setCreando(false); }
        }
        trackImmediate("download", { type: tipo });
    };
    const barra = (id: "brillo" | "contraste" | "saturacion", etiqueta: string) => (
        <Campo htmlFor={`ascii-${id}`} etiqueta={etiqueta} ayuda={a[id] > 0 ? `+${a[id]}` : String(a[id])}><input id={`ascii-${id}`} className="as-barra" type="range" min={-100} max={100} value={a[id]} onChange={(e) => poner({ [id]: Number(e.target.value) })} /></Campo>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Tu imagen">
                {camara === "viva" || camara === "quieta" ? <Accion onClick={() => { apagar(); ponerEjemplo(); }}>Apagar la cámara</Accion> : hayCamara ? <Accion disabled={camara === "pidiendo"} onClick={() => void encender()}>{camara === "pidiendo" ? "Esperando el permiso…" : "Usar la cámara"}</Accion> : null}
            </LadoCabecera>
            <div className="as-camara" hidden={camara !== "viva" && camara !== "quieta"}>
                <video ref={video} muted playsInline aria-label="Tu cámara" />
                <Accion principal={camara === "quieta"} onClick={() => setCamara((c) => (c === "viva" ? "quieta" : "viva"))}>{camara === "viva" ? "Congelar" : "Seguir en vivo"}</Accion>
            </div>
            {camara === "viva" || camara === "quieta" ? null : <ImageDropzone onImageLoad={(f) => void abrir(f)} maxSize={MAXIMO.bytes} label="Arrastra una imagen" ejemplo={false} sublabel="JPG, PNG, GIF, WebP, BMP o HEIC" currentImage={vista} onClear={ponerEjemplo} />}
            <div className="md-campo">
                <p className="md-etiqueta" id="ascii-estilo">Con qué se dibuja</p>
                <div className="md-selector md-fichas as-estilos" role="group" aria-labelledby="ascii-estilo">
                    {ESTILOS.map(([valor, nombreEstilo]) => <button key={valor} type="button" aria-pressed={a.estilo === valor} onClick={() => poner({ estilo: valor })}>{nombreEstilo}</button>)}
                </div>
            </div>
            {a.estilo === "propio" ? <Campo htmlFor="ascii-propias" etiqueta="Tus letras" ayuda="de la más clara a la más tupida"><input id="ascii-propias" className="cl-entrada" value={a.propias} maxLength={80} placeholder={RAMPAS.estandar} spellCheck={false} autoComplete="off" onChange={(e) => poner({ propias: e.target.value })} /></Campo> : null}
            <Campo htmlFor="ascii-ancho" etiqueta="Columnas" ayuda={`${a.ancho}`}><input id="ascii-ancho" className="as-barra" type="range" min={20} max={200} value={a.ancho} onChange={(e) => poner({ ancho: Number(e.target.value) })} /></Campo>
            <Selector etiqueta="Color" valor={a.color} alCambiar={(v) => poner({ color: v })} opciones={COLORES} />
            <Selector etiqueta="Fondo" valor={a.fondo} alCambiar={(v) => poner({ fondo: v })} opciones={FONDOS} />
            <Interruptor activo={a.invertir} alCambiar={(v) => poner({ invertir: v })}>Invertir luces y sombras</Interruptor>
            <details className="md-desplegable">
                <summary>Ajustar la imagen</summary>
                <div className="as-ajustes">
                    <Interruptor activo={a.luces} alCambiar={(v) => poner({ luces: v })}>Aprovechar todo el contraste</Interruptor>
                    <Interruptor activo={a.enfocar} alCambiar={(v) => poner({ enfocar: v })}>Enfocar los bordes</Interruptor>
                    {a.estilo !== "braille" ? <Interruptor activo={a.espaciado} alCambiar={(v) => poner({ espaciado: v })}>Un espacio entre letras</Interruptor> : null}
                    {barra("brillo", "Brillo")}{barra("contraste", "Contraste")}{a.color === "foto" ? barra("saturacion", "Saturación") : null}
                </div>
            </details>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Resultado en ASCII">
                <Accion onClick={() => void marco.current?.requestFullscreen?.().catch(() => {})}>Pantalla completa</Accion>
                <Accion disabled={!arte} onClick={() => { if (arte) void copiar(arte.r.texto, "arte"); }}>{copiado === "arte" ? "Copiado" : "Copiar"}</Accion>
            </LadoCabecera>
            {error ? <p className="cl-estado cl-mal" role="alert">{error}</p> : null}
            <div ref={marco} className="as-marco" role="region" aria-label="Resultado en ASCII" data-fondo={arte?.a.fondo ?? "oscuro"} style={{ "--tinta": tintaDe(arte?.a ?? INICIO) } as CSSProperties}>
                {enLienzo ? <canvas ref={color} role="img" aria-label="La imagen dibujada con caracteres de color" /> : <pre ref={texto}>{arte?.r.texto ?? ""}</pre>}
            </div>
            <p className="cl-nota" aria-live="off">
                {camara === "viva" ? "En vivo. Lo que ve la cámara no sale de tu equipo ni se guarda." : !nombre && arte ? "Este es un dibujo de ejemplo: sube tu imagen o usa la cámara." : ""} {arte ? `${arte.r.columnas} columnas por ${arte.r.filas} filas, ${letras.toLocaleString("es-CL")} caracteres${letras > 2000 ? ": para pegarlo en Discord (máximo 2.000), baja las columnas" : ", cabe en un mensaje de Discord"}.` : ""}
            </p>
            <div className="md-fila-acciones">
                <Accion principal disabled={!arte || creando} onClick={() => void bajar("png")}>{creando ? "Creando…" : "Descargar PNG"}</Accion>
                <Accion disabled={!arte} onClick={() => void bajar("txt")}>TXT</Accion>
                <Accion disabled={!arte} onClick={() => void bajar("html")}>HTML</Accion>
                <Accion disabled={!arte} onClick={() => void bajar("ans")}>Terminal (ANSI)</Accion>
            </div>
            <p className="cl-estado" role="status">{fallo === "arte" ? "No se pudo copiar. Usa TXT para descargarlo." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), <>El de terminal se ve con <code key="c">cat {base}.ans</code></>]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Arte ASCII" entrada={entrada} resultado={resultado} resultadoPrimero />
            </main>
        </div>
    );
}
