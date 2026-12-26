"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone } from "@/components/tools/ImageDropzone";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { runStego } from "@/lib/stego-client";
import { MAX_MESSAGE_LENGTH, calculateCapacityBytes, type PlanoBits } from "@/lib/stego-lsb";
import { bytesCifrado, cifrar, descifrar, estaCifrado } from "@/lib/tools/cifrado";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { imagenDeEjemplo } from "@/lib/tools/foto-ejemplo";
import "@/components/tools/chile/chile.css";

const SLUG = "esteganografia-imagen";
/** Tope de la imagen: 20 MB. */
const MAXIMO = 20 * 1024 * 1024;
const TIPOS = ["image/png", "image/jpeg", "image/webp"];
type Modo = "esconder" | "leer";
const MODOS: { valor: Modo; texto: string }[] = [{ valor: "esconder", texto: "Esconder" }, { valor: "leer", texto: "Leer" }];
interface Imagen { archivo: File; url: string; ancho: number; alto: number }
interface Escondido { blob: Blob; url: string; bytes: number; cambiados: number; antes: PlanoBits; despues: PlanoBits; cifrado: boolean }
interface Leido { mensaje: string; bytes: number; bloqueado: string | null; plano: PlanoBits | null; error: string | null }
const cl = (n: number) => n.toLocaleString("es-CL");
const porciento = (a: number, b: number) => { const p = b > 0 ? (a / b) * 100 : 0; return p > 0 && p < 0.1 ? "menos de 0,1 %" : `${p.toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`; };

/** Los primeros píxeles con el último bit de cada color agrandado: el mensaje se ve como una franja revuelta arriba. */
function Plano({ plano, nombre }: { plano: PlanoBits; nombre: string }) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    useEffect(() => { lienzo.current?.getContext("2d")?.putImageData(new ImageData(plano.data, plano.width, plano.height), 0, 0); }, [plano]);
    return <figure className="es-plano"><canvas ref={lienzo} width={plano.width} height={plano.height} role="img" aria-label={`Último bit de cada color, ${nombre.toLowerCase()}`} /><figcaption>{nombre}</figcaption></figure>;
}

export default function EsteganografiaEnImagenes() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [modo, setModo] = useState<Modo>("esconder");
    const [imagen, setImagen] = useState<Imagen | null>(null), [mensaje, setMensaje] = useState(""), [clave, setClave] = useState("");
    const [escondido, setEscondido] = useState<Escondido | null>(null), [leido, setLeido] = useState<Leido | null>(null);
    const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
    const version = useRef(0), urls = useRef<Record<"imagen" | "resultado", string | null>>({ imagen: null, resultado: null });
    const url = useCallback((cual: "imagen" | "resultado", nueva: string | null) => {
        const vieja = urls.current[cual];
        if (vieja && vieja !== nueva) URL.revokeObjectURL(vieja);
        urls.current[cual] = nueva;
    }, []);
    useEffect(() => () => { version.current++; url("imagen", null); url("resultado", null); }, [url]);

    const soltarResultado = useCallback(() => { url("resultado", null); setEscondido(null); setLeido(null); setError(""); }, [url]);
    const cargar = useCallback(async (archivo: File, propia: string, enModo: Modo) => {
        const mia = ++version.current;
        soltarResultado(); url("imagen", propia); setImagen(null); setOcupado(true);
        try {
            const bmp = await createImageBitmap(archivo), ancho = bmp.width, alto = bmp.height;
            bmp.close();
            if (mia !== version.current) return;
            setImagen({ archivo, url: propia, ancho, alto });
            if (enModo === "leer") {
                const r = await runStego({ op: "decode", blob: archivo });
                if (mia !== version.current) return;
                if (r.ok) setLeido({ mensaje: estaCifrado(r.message) ? "" : r.message, bytes: r.messageBytes, bloqueado: estaCifrado(r.message) ? r.message : null, plano: r.plano, error: null });
                else setLeido({ mensaje: "", bytes: 0, bloqueado: null, plano: r.plano ?? null, error: archivo.type === "image/png" ? r.error : `${r.error} Un JPG o un WebP con pérdida borra el mensaje: pide el PNG original, mandado como documento.` });
                trackImmediate("process", { type: "leer" });
            }
        } catch { if (mia === version.current) setError("No se pudo leer la imagen."); } finally { if (mia === version.current) setOcupado(false); }
    }, [soltarResultado, trackImmediate, url]);
    const quitar = () => { version.current++; soltarResultado(); url("imagen", null); setImagen(null); setOcupado(false); };
    const cambiarModo = (m: Modo) => { quitar(); setClave(""); setModo(m); };
    /** El PNG listo lleva el mensaje anterior: se descarta para no descargar algo distinto de lo que se ve. */
    const cambiar = (poner: () => void) => { poner(); if (escondido) soltarResultado(); setError(""); };

    const cabe = imagen ? calculateCapacityBytes(imagen.ancho, imagen.alto) : 0, claros = new TextEncoder().encode(mensaje).length, ocupa = clave ? bytesCifrado(claros) : claros, noCabe = cabe > 0 && ocupa > cabe;
    const esconder = async () => {
        if (!imagen || !mensaje.trim() || noCabe || ocupado) return;
        const mia = ++version.current;
        setOcupado(true); setError("");
        try {
            const texto = clave ? await cifrar(mensaje, clave) : mensaje, r = await runStego({ op: "encode", blob: imagen.archivo, message: texto });
            // Se vuelve a leer del PNG terminado: si el navegador alteró un solo píxel, no se entrega.
            const vuelta = r.ok ? await runStego({ op: "decode", blob: r.blob }) : null;
            if (mia !== version.current) return;
            if (!r.ok) setError(r.error);
            else if (!vuelta?.ok || vuelta.message !== texto) setError("Tu navegador alteró los píxeles al guardar el PNG y el mensaje no se puede leer. Suele ser una protección contra el rastreo: prueba en otro navegador.");
            else {
                const nueva = URL.createObjectURL(r.blob);
                url("resultado", nueva);
                setEscondido({ blob: r.blob, url: nueva, bytes: ocupa, cambiados: r.cambiados, antes: r.antes, despues: r.despues, cifrado: !!clave });
                trackImmediate("process", { type: clave ? "esconder-cifrado" : "esconder" });
            }
        } catch { if (mia === version.current) setError("No se pudo procesar la imagen."); } finally { if (mia === version.current) setOcupado(false); }
    };
    const abrir = async () => {
        if (!leido?.bloqueado || !clave || ocupado) return;
        setOcupado(true); setError("");
        const claro = await descifrar(leido.bloqueado, clave);
        setOcupado(false);
        if (claro === null) setError("Esa contraseña no abre el mensaje.");
        else setLeido({ ...leido, mensaje: claro, bloqueado: null });
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Esteganografía en imágenes"} />;

    const campoClave = (etiqueta: string, ayuda?: string) => (
        <Campo htmlFor="estego-clave" etiqueta={etiqueta} ayuda={ayuda}>
            <input id="estego-clave" className="cl-entrada" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} value={clave} onChange={(e) => (modo === "leer" ? (setClave(e.target.value), setError("")) : cambiar(() => setClave(e.target.value)))} />
        </Campo>
    );
    const entrada = (
        <>
            <LadoCabecera titulo={modo === "esconder" ? "Tu imagen y tu mensaje" : "La imagen que recibiste"} />
            <Selector etiqueta="Qué quieres hacer" valor={modo} alCambiar={cambiarModo} opciones={MODOS} />
            <ImageDropzone
                key={modo} onImageLoad={(archivo, propia) => void cargar(archivo, propia, modo)} accept={TIPOS} ejemplo={false} maxSize={MAXIMO} currentImage={imagen?.url ?? null} onClear={quitar}
                camara={modo === "esconder"} label={modo === "esconder" ? "Elegir una imagen" : "Elegir el PNG con el mensaje"} sublabel={modo === "esconder" ? "El resultado sale en PNG." : "Tiene que ser el original: si lo recomprimieron, el mensaje se perdió."}
            />
            {modo === "esconder" ? (
                <>
                    {!imagen ? <div className="md-fila-acciones"><Accion onClick={() => void imagenDeEjemplo().then((f) => { if (!mensaje) setMensaje("Nos vemos a las 8 donde siempre."); return cargar(f, URL.createObjectURL(f), "esconder"); }).catch(() => setError("No se pudo dibujar el ejemplo."))}>Probar con una imagen de ejemplo</Accion></div> : null}
                    <Campo htmlFor="estego-mensaje" etiqueta="Mensaje">
                        <textarea id="estego-mensaje" className="md-texto md-corto" value={mensaje} maxLength={MAX_MESSAGE_LENGTH} spellCheck={false} placeholder="Escribe lo que quieres esconder" aria-invalid={noCabe || undefined} aria-describedby="estego-cabe" onChange={(e) => cambiar(() => setMensaje(e.target.value))} />
                    </Campo>
                    {campoClave("Contraseña", "opcional: cifra el mensaje")}
                    <p id="estego-cabe" className={`cl-estado ${noCabe ? "cl-mal" : ""}`} role={noCabe ? "alert" : undefined}>
                        {noCabe ? `El mensaje no cabe: ocupa ${cl(ocupa)} bytes y esta imagen guarda hasta ${cl(cabe)}. Acórtalo o usa una imagen más grande.` : imagen ? `Ocupa ${cl(ocupa)} de los ${cl(cabe)} bytes que caben: ${porciento(ocupa, cabe)}.` : ""}
                    </p>
                    <div className="md-fila-acciones"><Accion principal disabled={!imagen || !mensaje.trim() || noCabe || ocupado} onClick={() => void esconder()}>{ocupado && imagen ? "Escondiendo…" : "Esconder el mensaje"}</Accion></div>
                </>
            ) : null}
        </>
    );
    const aviso = error ? <p className="cl-estado cl-mal" role="alert">{error}</p> : null;
    const resultado = (
        <>
            <LadoCabecera titulo={modo === "esconder" ? "La imagen con el mensaje" : "El mensaje"}>
                {leido?.mensaje ? <Accion onClick={() => void copiar(leido.mensaje, "mensaje")}>{copiado === "mensaje" ? "Copiado" : "Copiar"}</Accion> : null}
            </LadoCabecera>
            {aviso}
            {modo === "esconder" ? (escondido && imagen ? (
                <>
                    <img className="es-imagen" src={escondido.url} alt="La imagen con el mensaje escondido" width={imagen.ancho} height={imagen.alto} />
                    <p className="cl-estado md-ok" role="status">Listo: la volvimos a leer y el mensaje está completo{escondido.cifrado ? " y cifrado" : ""}.</p>
                    <div className="md-fila-acciones"><Accion principal onClick={() => { descargarBlob(escondido.blob, `${nombreArchivo(imagen.archivo.name, "imagen")}_stego.png`); trackImmediate("download", { type: "png" }); }}>Descargar PNG</Accion></div>
                    <p className="cl-nota">Mándala como documento o archivo. Si la mandas como foto por WhatsApp o Instagram, la recomprimen y el mensaje se borra.</p>
                    <div className="md-seccion">
                        <h3>Dónde quedó</h3>
                        <p className="cl-nota">Cambiaron {cl(escondido.cambiados)} de {cl(imagen.ancho * imagen.alto)} píxeles, un tono cada uno. A la vista es igual; en el último bit de cada color se nota arriba:</p>
                        <div className="es-planos"><Plano plano={escondido.antes} nombre="Antes" /><Plano plano={escondido.despues} nombre="Después" /></div>
                    </div>
                </>
            ) : (
                <>
                    <ul className="dn-lectura">
                        <li>La imagen se ve igual: cada letra ocupa el último bit de unos tres píxeles.</li>
                        <li>Con contraseña, quien encuentre el mensaje no lo puede leer.</li>
                        <li>Vas a ver qué píxeles cambiaron, para entender cómo funciona.</li>
                    </ul>
                    <p className="cl-nota">Sirve para aprender, armar retos o marcar una imagen propia. A un análisis forense no lo engaña: el patrón se detecta.</p>
                </>
            )) : ocupado && !leido ? <p className="cl-nota" role="status">Leyendo los píxeles…</p> : leido ? (
                <>
                    {leido.mensaje ? <pre className="md-codigo es-mensaje" tabIndex={0} aria-label="Mensaje encontrado">{leido.mensaje}</pre> : null}
                    {leido.error ? <p className="cl-estado" role="status">{leido.error}</p> : null}
                    {leido.bloqueado ? (
                        <form className="dn-form" onSubmit={(e) => { e.preventDefault(); void abrir(); }}>
                            <p className="cl-estado" role="status">Hay un mensaje, cifrado con contraseña.</p>
                            {campoClave("Contraseña")}
                            <div className="md-fila-acciones"><button type="submit" className="md-accion" data-principal="" disabled={!clave || ocupado}>{ocupado ? "Abriendo…" : "Abrir el mensaje"}</button></div>
                        </form>
                    ) : null}
                    {leido.plano && imagen ? (
                        <div className="md-seccion">
                            <h3>El último bit de cada color</h3>
                            <p className="cl-nota">{leido.error ? "Los primeros píxeles de la imagen. Si ves una franja de puntos revueltos arriba y el resto parejo, puede haber datos de otro programa." : `El mensaje ocupa ${cl(leido.bytes)} bytes, desde la primera fila: es la franja revuelta de arriba.`}</p>
                            <div className="es-planos"><Plano plano={leido.plano} nombre="Primeros píxeles" /></div>
                        </div>
                    ) : null}
                </>
            ) : <p className="cl-nota">Carga la imagen y el mensaje aparece aquí. Lee los que se escondieron con esta herramienta.</p>}
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Esteganografía en imágenes" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
