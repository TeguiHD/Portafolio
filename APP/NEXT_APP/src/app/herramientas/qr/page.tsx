"use client";

import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useSearchParams } from "next/navigation";
import { QrCode } from "lucide-react";
import { arValidation } from "@/components/qr/ArModelEditor";
import { QrColorField, QrShapePicker } from "@/components/qr/QrDesignControls";
import { QrFormularios } from "@/components/qr/QrFormularios";
import { QR_TYPE_ICONS } from "@/components/qr/QRIcons";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { ImageDropzone } from "@/components/tools/ImageDropzone";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { leerQrDeImagen, leerQrDeLienzo, leerWifi } from "@/lib/tools/qr-autorrelleno";
import { DATOS_INICIALES, contenidoQr, errorContenido, type DatosQr } from "@/lib/tools/qr-contenido";
import { MAX_VARIOS, describirQr, ladoParaImprimir, leerLista } from "@/lib/tools/qr-varios";
import { crearZip, nombresUnicos } from "@/lib/tools/zip";
import { QR_TYPES, type QRType } from "@/utils/qr-data-formats";
import { modulosDe, renderQRToCanvas, renderQRToSVG, type EyeStyle, type QRStyle, type RenderOptions } from "@/utils/qr-renderer";
import { getTypeIconDataURL } from "@/utils/qr-type-icons";
import "@/components/tools/chile/chile.css";

const SLUG = "qr";
/** La vista previa mide 300 px como mucho: 768 bastan aun con pantallas de densidad 2–3. La descarga usa la resolución elegida. */
const PREVIEW_PX = 768;
type Modo = "uno" | "varios" | "leer";
type Nivel = RenderOptions["level"];
type OpcionesQr = Omit<RenderOptions, "size">;
type Aviso = { texto: string; mal?: boolean } | null;

const MODOS: { valor: Modo; texto: string }[] = [{ valor: "uno", texto: "Crear uno" }, { valor: "varios", texto: "Crear varios" }, { valor: "leer", texto: "Leer uno" }];
const PRINCIPALES: QRType[] = ["url", "wifi", "whatsapp", "ar"];
const PLANTILLAS: { nombre: string; fg: string; bg: string; estilo: QRStyle }[] = [
    { nombre: "Esencial", fg: "#111827", bg: "#ffffff", estilo: "square" },
    { nombre: "Botánico", fg: "#14532d", bg: "#f0fdf4", estilo: "rounded" },
    { nombre: "Editorial", fg: "#312e81", bg: "#f5f3ff", estilo: "dots" },
    { nombre: "Terracota", fg: "#7c2d12", bg: "#fff7ed", estilo: "rounded" },
];
const DISTANCIAS: [string, number][] = [["En la mano (25 cm)", 0.25], ["En una pared (1 m)", 1], ["En un letrero (3 m)", 3]];
const LISTA_EJEMPLO = "Mesa 1; tulocal.cl/carta?mesa=1\nMesa 2; tulocal.cl/carta?mesa=2\nMesa 3; tulocal.cl/carta?mesa=3";
const centimetros = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });

function luminancia(hex: string) {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string) { const x = luminancia(a), y = luminancia(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

async function dibujar(opciones: RenderOptions, formato: "png" | "svg"): Promise<Blob> {
    if (formato === "svg") return new Blob([await renderQRToSVG(opciones)], { type: "image/svg+xml;charset=utf-8" });
    const lienzo = document.createElement("canvas");
    await renderQRToCanvas(lienzo, opciones);
    return new Promise<Blob>((si, no) => lienzo.toBlob((b) => b ? si(b) : no(new Error("PNG")), "image/png"));
}

/** El logo se pinta en un cuadrado: se centra en uno transparente para que uno ancho o alto conserve su proporción. */
async function prepararLogo(archivo: File): Promise<string> {
    const mapa = await createImageBitmap(archivo), escala = Math.min(1, 512 / Math.max(mapa.width, mapa.height));
    const ancho = Math.max(1, Math.round(mapa.width * escala)), alto = Math.max(1, Math.round(mapa.height * escala)), lado = Math.max(ancho, alto);
    const lienzo = document.createElement("canvas"), cx = lienzo.getContext("2d");
    lienzo.width = lado; lienzo.height = lado;
    if (!cx) throw new Error("Canvas no disponible");
    cx.drawImage(mapa, Math.round((lado - ancho) / 2), Math.round((lado - alto) / 2), ancho, alto);
    mapa.close();
    return lienzo.toDataURL("image/png");
}

export default function QRGeneratorPage() {
    return <Suspense fallback={null}><EstudioQr /></Suspense>;
}

function EstudioQr() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const parametros = useSearchParams();
    const [modo, setModo] = useState<Modo>("uno"), [tipo, setTipo] = useState<QRType>("url"), [datos, setDatos] = useState<DatosQr>(DATOS_INICIALES), [todosLosTipos, setTodosLosTipos] = useState(false);
    const [lista, setLista] = useState(""), [cual, setCual] = useState(0), [nombreDebajo, setNombreDebajo] = useState(true);

    const [fg, setFg] = useState("#000000"), [bg, setBg] = useState("#ffffff"), [ojos, setOjos] = useState("#000000");
    const [estilo, setEstilo] = useState<QRStyle>("rounded"), [estiloOjos, setEstiloOjos] = useState<EyeStyle>("rounded"), [diseno, setDiseno] = useState<"listos" | "propio">("listos");
    const [degradado, setDegradado] = useState(false), [segundo, setSegundo] = useState("#00B8A9"), [angulo, setAngulo] = useState(135);
    const [logo, setLogo] = useState<string | null>(null), [icono, setIcono] = useState(false), [errorLogo, setErrorLogo] = useState<string | null>(null);
    const [pie, setPie] = useState(""), [nivelElegido, setNivelElegido] = useState<Nivel>("H"), [px, setPx] = useState(1024), [archivo, setArchivo] = useState("mi-codigo-qr");

    const [dibujado, setDibujado] = useState<OpcionesQr | null>(null), [errorDibujo, setErrorDibujo] = useState<string | null>(null);
    const [lectura, setLectura] = useState<{ de: OpcionesQr; bien: boolean } | null>(null), [ocupado, setOcupado] = useState(false), [hecho, setHecho] = useState<Aviso>(null);
    const lienzo = useRef<HTMLCanvasElement>(null), pedidoLogo = useRef(0), avisado = useRef(false), primeras = useRef<OpcionesQr | null>(null);

    useEffect(() => {
        const pedido = parametros.get("tipo");
        if (QR_TYPES.some((t) => t.id === pedido)) setTipo(pedido as QRType);
    }, [parametros]);
    const elegirTipo = (t: QRType) => {
        setTipo(t);
        const url = new URL(window.location.href);
        url.searchParams.set("tipo", t);
        window.history.replaceState(null, "", url);
    };

    // ─── Qué va dentro ───
    const listaTranquila = useDeferredValue(lista), { codigos, sobran } = useMemo(() => leerLista(listaTranquila), [listaTranquila]);
    const elegido = codigos[Math.min(cual, codigos.length - 1)];
    const varios = modo === "varios";
    const contenido = useMemo(() => varios ? elegido?.contenido ?? "" : modo === "uno" ? contenidoQr(tipo, datos) : "", [varios, modo, elegido, tipo, datos]);
    const errorDatos = varios ? null : tipo === "ar" ? arValidation(datos.ar) : errorContenido(tipo, datos);
    const textoDebajo = varios ? (nombreDebajo ? elegido?.nombre ?? "" : "") : pie;

    // ─── Cómo se ve ───
    const logoActivo = useMemo(() => logo ?? (icono && !varios ? getTypeIconDataURL(tipo, fg, bg) : null), [logo, icono, varios, tipo, fg, bg]);
    // Con logo va siempre H: el logo tapa módulos del centro y H es la única corrección que tolera cerca de un 30 % de daño.
    const nivel: Nivel = logoActivo ? "H" : nivelElegido;
    const aspecto = useMemo(() => ({ bg, fg, eyeColor: ojos, style: estilo, eyeStyle: estiloOjos, logo: logoActivo, level: nivel, gradient: degradado ? { from: fg, to: segundo, angle: angulo } : null, margin: 4 }), [bg, fg, ojos, estilo, estiloOjos, logoActivo, nivel, degradado, segundo, angulo]);
    const opciones = useMemo<OpcionesQr>(() => ({ ...aspecto, text: contenido, pie: textoDebajo }), [aspecto, contenido, textoDebajo]);
    const pocoContraste = Math.min(contraste(fg, bg), contraste(ojos, bg), ...(degradado ? [contraste(segundo, bg)] : [])) < 4.5 || luminancia(fg) > luminancia(bg);
    const listo = !!contenido && !errorDatos && !errorDibujo && dibujado === opciones;
    const actualizando = !!contenido && !errorDatos && !errorDibujo && dibujado !== opciones;
    const modulos = useMemo(() => { try { return contenido && !errorDatos ? modulosDe(contenido, nivel) : 0; } catch { return 0; } }, [contenido, errorDatos, nivel]);

    useEffect(() => {
        setErrorDibujo(null); setHecho(null);
        if (!contenido || errorDatos || isLoading || !isAuthorized) return;
        primeras.current ??= opciones;
        let vigente = true, revisar = 0;
        // Espera a que se deje de escribir y dibuja aparte: un logo lento nunca tapa un código más nuevo.
        const espera = window.setTimeout(async () => {
            try {
                const borrador = document.createElement("canvas");
                await renderQRToCanvas(borrador, { ...opciones, size: PREVIEW_PX });
                const destino = lienzo.current, cx = destino?.getContext("2d");
                if (!vigente || !destino) return;
                if (!cx) throw new Error("Canvas no disponible");
                destino.width = borrador.width; destino.height = borrador.height;
                cx.drawImage(borrador, 0, 0);
                setDibujado(opciones);
                // El lector (unos 45 KB) se descarga recién cuando la persona cambió algo, no al abrir la página.
                if (opciones !== primeras.current) revisar = window.setTimeout(() => {
                    leerQrDeLienzo(borrador).then((leido) => { if (vigente) setLectura({ de: opciones, bien: leido === opciones.text }); }, () => { /* sin lector no se afirma nada */ });
                }, 350);
                // El código con que parte la página no es un uso, y cada letra que se escribe tampoco es otro: uno por visita.
                if (opciones !== primeras.current && !avisado.current) { avisado.current = true; trackImmediate("generate", { type: varios ? "varios" : tipo }); }
            } catch {
                if (vigente) setErrorDibujo(opciones.logo ? "Con logo se usa corrección H y este contenido no cabe. Acórtalo o quita el logo." : "No se pudo generar este QR. Acorta el contenido o baja la corrección de errores.");
            }
        }, 300);
        return () => { vigente = false; window.clearTimeout(espera); window.clearTimeout(revisar); };
    }, [opciones, contenido, errorDatos, varios, tipo, isLoading, isAuthorized, trackImmediate]);

    const subirLogo = async (e: ChangeEvent<HTMLInputElement>) => {
        const imagen = e.target.files?.[0], pedido = ++pedidoLogo.current;
        e.target.value = "";
        if (!imagen) return;
        setErrorLogo(null);
        if (!["image/png", "image/jpeg", "image/webp"].includes(imagen.type) || imagen.size > 2 * 1024 * 1024) { setErrorLogo("Elige una imagen PNG, JPG o WebP de hasta 2 MB."); return; }
        try { const nuevo = await prepararLogo(imagen); if (pedido === pedidoLogo.current) { setLogo(nuevo); setIcono(false); } }
        catch { if (pedido === pedidoLogo.current) setErrorLogo("No pudimos leer esa imagen. Prueba con otro archivo."); }
    };

    // ─── Llevárselo ───
    const [puede, setPuede] = useState({ copiar: false, compartir: false });
    useEffect(() => { setPuede({
        copiar: typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write,
        compartir: matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [new File(["a"], "a.png", { type: "image/png" })] }),
    }); }, []);
    const sacar = async (que: "png" | "svg" | "copiar" | "compartir") => {
        if (!listo || ocupado) return;
        setOcupado(true); setHecho(null);
        const base = nombreArchivo(archivo, "mi-codigo-qr"), completas: RenderOptions = { ...opciones, size: px };
        try {
            if (varios && (que === "png" || que === "svg")) {
                const nombres = nombresUnicos(codigos.map((c) => `${nombreArchivo(c.nombre, "codigo")}.${que}`)), hechos: { nombre: string; blob: Blob }[] = [], largos: string[] = [];
                for (const [i, c] of codigos.entries()) {
                    try { hechos.push({ nombre: nombres[i]!, blob: await dibujar({ ...completas, text: c.contenido, pie: nombreDebajo ? c.nombre : "" }, que) }); } catch { largos.push(c.nombre); }
                    if (i % 10 === 9) { setHecho({ texto: `Van ${i + 1} de ${codigos.length}…` }); await new Promise((r) => setTimeout(r)); }
                }
                if (hechos.length === 0) throw new Error("ninguno");
                descargarBlob(await crearZip(hechos), `${base}.zip`);
                setHecho({ texto: `${hechos.length} códigos en un ZIP.${largos.length ? ` No cupieron por largo: ${largos.slice(0, 5).join(", ")}${largos.length > 5 ? "…" : ""}.` : ""}`, mal: largos.length > 0 });
            } else if (que === "copiar") {
                // Safari exige que el trabajo vaya como promesa dentro del ClipboardItem, creado en el mismo clic.
                await navigator.clipboard.write([new ClipboardItem({ "image/png": dibujar(completas, "png") })]);
                setHecho({ texto: "Imagen copiada: pégala donde quieras." });
            } else if (que === "compartir") {
                await navigator.share({ files: [new File([await dibujar(completas, "png")], `${base}.png`, { type: "image/png" })] });
            } else {
                descargarBlob(await dibujar(completas, que), `${base}.${que}`);
                setHecho({ texto: `Descarga ${que.toUpperCase()} preparada.` });
            }
            trackImmediate("download", { type: varios ? "varios" : tipo, format: que });
        } catch (e) {
            if (!(e instanceof DOMException && e.name === "AbortError")) setHecho({ texto: que === "copiar" ? "El navegador no dejó copiar la imagen. Descárgala en PNG." : "No pudimos preparar la descarga. Inténtalo de nuevo.", mal: true });
        } finally { setOcupado(false); }
    };

    // ─── Leer uno ajeno ───
    const [foto, setFoto] = useState<string | null>(null), [leido, setLeido] = useState<string | null>(null), [errorLeer, setErrorLeer] = useState<string | null>(null), [leyendo, setLeyendo] = useState(false);
    const urlFoto = useRef<string | null>(null), pedidoFoto = useRef(0);
    const soltarFoto = useCallback(() => { pedidoFoto.current++; if (urlFoto.current) URL.revokeObjectURL(urlFoto.current); urlFoto.current = null; setFoto(null); setLeido(null); setErrorLeer(null); setLeyendo(false); }, []);
    useEffect(() => () => { if (urlFoto.current) URL.revokeObjectURL(urlFoto.current); }, []);
    const leerFoto = async (imagen: File) => {
        soltarFoto();
        const pedido = pedidoFoto.current;
        urlFoto.current = URL.createObjectURL(imagen); setFoto(urlFoto.current); setLeyendo(true);
        try {
            const texto = await leerQrDeImagen(imagen);
            if (pedido !== pedidoFoto.current) return;
            if (texto) { setLeido(texto); trackImmediate("process", { type: "leer" }); } else setErrorLeer("No encontramos un QR en la imagen. Recórtala para que el código ocupe casi todo, o prueba con una más nítida.");
        } catch { if (pedido === pedidoFoto.current) setErrorLeer("No se pudo abrir la imagen."); } finally { if (pedido === pedidoFoto.current) setLeyendo(false); }
    };
    const quien = useMemo(() => (leido ? describirQr(leido) : null), [leido]);
    const rehacer = () => {
        if (!leido) return;
        const red = leerWifi(leido);
        if (red) { setDatos((d) => ({ ...d, wifi: red })); elegirTipo("wifi"); }
        else if (quien?.destino) { setDatos((d) => ({ ...d, url: leido })); elegirTipo("url"); }
        else { setDatos((d) => ({ ...d, text: leido })); elegirTipo("text"); }
        setModo("uno");
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Generador de QR"} />;

    const panelDiseno = (
        <div className="md-seccion">
            <Selector etiqueta="Diseño" valor={diseno} alCambiar={setDiseno} opciones={[{ valor: "listos", texto: "Estilos listos" }, { valor: "propio", texto: "Personalizar" }]} />
            {diseno === "listos" ? (
                <div className="qr-plantillas">{PLANTILLAS.map((p) => (
                    <button key={p.nombre} type="button" aria-pressed={fg === p.fg && bg === p.bg && estilo === p.estilo && !degradado} onClick={() => { setFg(p.fg); setBg(p.bg); setOjos(p.fg); setEstilo(p.estilo); setEstiloOjos("rounded"); setDegradado(false); }}>
                        <span style={{ background: p.bg, color: p.fg }}><QrCode strokeWidth={1.5} aria-hidden="true" /></span>{p.nombre}
                    </button>
                ))}</div>
            ) : (<>
                <div className="qr-colores"><QrColorField label="Fondo" color={bg} onChange={setBg} /><QrColorField label="Cuerpo" color={fg} onChange={setFg} /><QrColorField label="Ojos" color={ojos} onChange={setOjos} /></div>
                <Interruptor activo={degradado} alCambiar={setDegradado}>Degradado</Interruptor>
                {degradado ? <div className="md-par"><QrColorField label="Segundo color" color={segundo} onChange={setSegundo} /><Campo etiqueta="Ángulo" ayuda={`${angulo}°`} htmlFor="qr-angulo"><input id="qr-angulo" className="as-barra" type="range" min="0" max="360" step="15" value={angulo} onChange={(e) => setAngulo(Number(e.target.value))} /></Campo></div> : null}
                <QrShapePicker<QRStyle> label="Forma del cuerpo" value={estilo} options={["square", "rounded", "dots", "classy", "diamond"]} onChange={setEstilo} />
                <QrShapePicker<EyeStyle> label="Forma de los ojos" value={estiloOjos} options={["square", "rounded", "circle", "leaf", "diamond"]} onChange={setEstiloOjos} eye />
            </>)}
            {pocoContraste ? <p role="status" className="cl-nota md-mal">Contraste bajo. Elige un cuerpo oscuro sobre un fondo claro para facilitar la lectura.</p> : null}
            <div className="md-campo">
                <p className="md-etiqueta">Logo al centro<small>PNG, JPG o WebP de hasta 2&nbsp;MB</small></p>
                <div className="md-fila-acciones">
                    <label className="md-accion qr-archivo">{logo ? "Cambiar logo" : "Subir logo"}<input type="file" aria-label="Subir logo" accept="image/png,image/jpeg,image/webp" onChange={subirLogo} className="sr-only" /></label>
                    {varios ? null : <Accion aria-pressed={icono && !logo} onClick={() => { pedidoLogo.current++; setIcono(!icono); setLogo(null); }}>Ícono del contenido</Accion>}
                    {logo || (icono && !varios) ? <Accion aria-label="Quitar logo" onClick={() => { pedidoLogo.current++; setLogo(null); setIcono(false); }}>Quitar</Accion> : null}
                </div>
                {errorLogo ? <p role="alert" className="cl-nota md-mal">{errorLogo}</p> : null}
            </div>
            {varios ? <Interruptor activo={nombreDebajo} alCambiar={setNombreDebajo}>Escribir el nombre debajo de cada código</Interruptor>
                : <Campo etiqueta="Una línea debajo" ayuda="opcional" htmlFor="qr-pie"><input id="qr-pie" className="cl-entrada cl-chica" value={pie} maxLength={48} placeholder="Escanea para ver la carta" onChange={(e) => setPie(e.target.value)} /></Campo>}
            <details className="md-desplegable">
                <summary>Opciones de exportación</summary>
                <Campo etiqueta="Nombre del archivo" htmlFor="qr-archivo"><input id="qr-archivo" className="cl-entrada cl-chica" value={archivo} maxLength={80} onChange={(e) => setArchivo(e.target.value)} /></Campo>
                <div className="md-par">
                    <Campo etiqueta="Resolución PNG" htmlFor="qr-size"><select id="qr-size" className="cl-entrada cl-chica" value={px} onChange={(e) => setPx(Number(e.target.value))}>{[256, 512, 1024, 2048].map((r) => <option key={r} value={r}>{r}&nbsp;px</option>)}</select></Campo>
                    <Campo etiqueta="Corrección de errores" htmlFor="qr-level"><select id="qr-level" className="cl-entrada cl-chica" value={nivel} disabled={!!logoActivo} aria-describedby={logoActivo ? "qr-level-logo" : undefined} onChange={(e) => setNivelElegido(e.target.value as Nivel)}><option value="L">L (7&nbsp;%)</option><option value="M">M (15&nbsp;%)</option><option value="Q">Q (25&nbsp;%)</option><option value="H">H (30&nbsp;%)</option></select></Campo>
                </div>
                {logoActivo ? <p id="qr-level-logo" className="cl-nota">Con logo se usa siempre H: el logo tapa parte del código y H es la que más daño tolera.</p> : null}
            </details>
        </div>
    );

    const visibles = QR_TYPES.filter((t) => todosLosTipos || PRINCIPALES.includes(t.id) || t.id === tipo);
    const entrada = (
        <>
            <LadoCabecera titulo={modo === "leer" ? "La imagen con el código" : varios ? "Tu lista" : "Qué guarda el código"} />
            <Selector etiqueta="Qué necesitas" opciones={MODOS} valor={modo} alCambiar={(m) => { setModo(m); setHecho(null); }} />
            {modo === "leer" ? (
                <ImageDropzone onImageLoad={(imagen) => void leerFoto(imagen)} accept={["image/png", "image/jpeg", "image/webp"]} ejemplo={false} label="Elegir la imagen" sublabel="Una captura de pantalla, una foto del afiche o el QR que te llegó por correo." currentImage={foto} onClear={soltarFoto} />
            ) : (<>
                {varios ? (
                    <div className="md-campo">
                        <label className="md-etiqueta" htmlFor="qr-lista">Uno por línea: nombre; contenido</label>
                        <textarea id="qr-lista" className="md-texto md-medio" value={lista} spellCheck={false} aria-describedby="qr-lista-ayuda" placeholder={LISTA_EJEMPLO} onChange={(e) => { setLista(e.target.value); setCual(0); }} />
                        <p id="qr-lista-ayuda" className="cl-nota">También puedes pegar dos columnas de una planilla. Hasta {MAX_VARIOS} códigos por tanda, con el mismo diseño.</p>
                        {lista ? null : <div className="md-fila-acciones"><Accion onClick={() => setLista(LISTA_EJEMPLO)}>Probar con tres mesas</Accion></div>}
                    </div>
                ) : (<>
                    <div role="group" aria-label="Tipo de código QR" className="qr-tipos">
                        {visibles.map((t) => { const Icono = QR_TYPE_ICONS[t.id]!; return <button key={t.id} type="button" onClick={() => elegirTipo(t.id)} aria-pressed={tipo === t.id}><Icono aria-hidden="true" />{t.label}</button>; })}
                        <button type="button" onClick={() => setTodosLosTipos(!todosLosTipos)} aria-expanded={todosLosTipos}>{todosLosTipos ? "Menos tipos" : "Más tipos"}</button>
                    </div>
                    <QrFormularios tipo={tipo} datos={datos} alCambiar={setDatos} />
                    {errorDatos && tipo !== "ar" ? <p role="alert" className="cl-nota md-mal">{errorDatos}</p> : null}
                </>)}
                {errorDibujo ? <p role="alert" className="cl-nota md-mal">{errorDibujo}</p> : null}
                {panelDiseno}
            </>)}
        </>
    );

    const revisado = listo && lectura?.de === opciones ? lectura.bien : null;
    const resultado = modo === "leer" ? (
        <>
            <LadoCabecera titulo="Lo que trae">{leido ? <Accion onClick={() => void copiar(leido, "leido")}>{copiado === "leido" ? "Copiado" : "Copiar"}</Accion> : null}</LadoCabecera>
            {quien ? (<>
                <p className="qr-clase" role="status">{quien.clase}</p>
                <dl className="cl-filas" data-cortas="">{quien.datos.map(([nombre, valor]) => <div className="cl-fila" key={nombre}><dt>{nombre}</dt><dd className="mt-valor">{valor}</dd></div>)}</dl>
                {quien.avisos.length ? <ul className="md-avisos">{quien.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
                <div className="md-fila-acciones">
                    {quien.destino ? <a className="md-accion" href={quien.destino} target="_blank" rel="noopener noreferrer nofollow">Abrir el enlace<span className="sr-only"> (otra pestaña)</span></a> : null}
                    <Accion onClick={rehacer}>Rehacerlo con mi diseño</Accion>
                </div>
            </>) : <p className={errorLeer ? "cl-estado cl-mal" : "cl-nota"} role="status">{leyendo ? "Leyendo…" : errorLeer ?? "Aquí verás a dónde lleva el código antes de abrirlo: el sitio de verdad, si va cifrado y si es un enlace acortado."}</p>}
            <Estado partes={[dondeSeProcesa(SLUG), "No visitamos el enlace"]} />
        </>
    ) : (
        <>
            <div className="qr-vista">
                <LadoCabecera titulo={varios && elegido ? elegido.nombre : "Tu código QR"} />
                <p role="status" className="cl-nota qr-situacion">{actualizando ? "Actualizando…" : listo ? "Listo para descargar" : errorDatos || errorDibujo ? "Revisa el contenido" : varios ? "Pega tu lista" : "Añade contenido"}</p>
                <div className="qr-imagen" data-vacia={(!listo && !actualizando) || undefined}>
                    <canvas ref={lienzo} role="img" aria-label="Vista previa del código QR" hidden={!listo && !actualizando} data-espera={!listo || undefined} />
                    {!listo && !actualizando ? <QrCode strokeWidth={1} aria-hidden="true" /> : null}
                </div>
                <div className="qr-bajar">
                    <Accion principal disabled={!listo || ocupado} aria-label={varios ? undefined : "Descargar PNG"} onClick={() => void sacar("png")}>{varios ? `Los ${codigos.length || ""} en PNG` : "Descargar PNG"}</Accion>
                    <Accion disabled={!listo || ocupado} aria-label={varios ? undefined : "Descargar SVG"} onClick={() => void sacar("svg")}>{varios ? "En SVG" : "SVG"}</Accion>
                </div>
            </div>
            <div className="qr-mas">
                {puede.copiar || puede.compartir ? <div className="md-fila-acciones">
                    {puede.compartir ? <Accion disabled={!listo || ocupado} onClick={() => void sacar("compartir")}>Compartir</Accion> : null}
                    {puede.copiar ? <Accion disabled={!listo || ocupado} onClick={() => void sacar("copiar")}>Copiar la imagen</Accion> : null}
                </div> : null}
                <p className={`cl-estado ${hecho?.mal ? "cl-mal" : "md-ok"}`} role="status">{hecho?.texto ?? ""}</p>
                {varios && codigos.length > 1 ? (
                    <ul className="mt-fotos" aria-label="Códigos de la lista">{codigos.map((c, i) => <li key={i}><button type="button" aria-pressed={c === elegido} onClick={() => setCual(i)}><span>{c.nombre}</span><small>{c.contenido.replace(/^https?:\/\//, "")}</small></button></li>)}</ul>
                ) : null}
                {sobran > 0 && varios ? <p className="cl-nota md-mal">Quedaron {sobran} fuera: hazlos en otra tanda.</p> : null}
                {revisado !== null ? <p className={`cl-nota ${revisado ? "md-ok" : "md-mal"}`} role="status">{revisado ? "Lo escaneamos aquí mismo y se lee bien." : "Lo escaneamos y no se pudo leer. Sube el contraste, elige una forma más simple o achica el contenido, y pruébalo con tu celular antes de imprimir."}</p> : null}
                <Estado partes={[dondeSeProcesa(SLUG), "Sin marca de agua ni fecha de vencimiento"]} />
            </div>
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <div className={modo === "leer" ? undefined : "qr-mesa"}><MesaDos etiqueta="Códigos QR" entrada={entrada} resultado={resultado} resultadoPrimero={modo !== "leer"} /></div>
                {modulos > 0 ? (
                    <div className="qr-imprimir">
                        <h2>De qué tamaño imprimirlo</h2>
                        <dl>{DISTANCIAS.map(([donde, metros]) => <div key={donde}><dt>{donde}</dt><dd>{centimetros.format(ladoParaImprimir(modulos, metros))}&nbsp;cm</dd></div>)}</dl>
                        <p className="cl-nota">Lado mínimo para tus {modulos} × {modulos} cuadritos. Con menos contenido, el código puede ser más chico. Para imprimir usa SVG: no se pixela.</p>
                    </div>
                ) : null}
            </main>
        </div>
    );
}
