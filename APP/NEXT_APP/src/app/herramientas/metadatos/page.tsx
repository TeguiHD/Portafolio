"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ImageDropzone } from "@/components/tools/ImageDropzone";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { fotoDeEjemplo } from "@/lib/tools/foto-ejemplo";
import { heicAJpg } from "@/lib/tools/heic";
import { leerFoto, limpiarFoto, loQueDice, type GrupoDato, type LecturaFoto } from "@/lib/tools/metadatos-foto";
import { crearZip } from "@/lib/tools/zip";
import "@/components/tools/chile/chile.css";

const SLUG = "metadatos";
const HEIC = "image/heic", TIPOS = ["image/jpeg", "image/png", "image/webp", HEIC];
const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const GRUPOS: [GrupoDato, string][] = [["quien", "De quién es"], ["cuando", "Cuándo"], ["equipo", "Con qué se hizo"], ["toma", "Cómo se tomó"], ["archivo", "Del archivo"]];
interface Foto { archivo: File; url: string; lectura: LecturaFoto | null }
type Hecho = { texto: string; mal?: boolean } | null;

const cuenta = (l: LecturaFoto) => l.datos.length + (l.gps ? 1 : 0) + (l.credenciales ? 1 : 0) + (l.ia ? 1 : 0);
function resumen(l: LecturaFoto | null): string {
    if (!l) return "No se pudo leer";
    const n = cuenta(l);
    return n === 0 ? "Sin datos" : `${l.gps ? "Con ubicación, " : ""}${n} ${n === 1 ? "dato" : "datos"}`;
}
async function limpiar(foto: Foto): Promise<{ archivo: File; conservaOrientacion: boolean }> {
    if (foto.archivo.type === HEIC) {
        const jpg = await heicAJpg(foto.archivo), { limpia } = limpiarFoto(await jpg.arrayBuffer());
        return { archivo: new File([limpia], `${nombreArchivo(foto.archivo.name, "imagen")}_limpia.jpg`, { type: "image/jpeg" }), conservaOrientacion: false };
    }
    const { limpia, conservaOrientacion } = limpiarFoto(await foto.archivo.arrayBuffer());
    const nombre = `${nombreArchivo(foto.archivo.name, "imagen")}_limpia.${EXTENSION[foto.archivo.type] ?? "jpg"}`;
    return { archivo: new File([limpia], nombre, { type: foto.archivo.type }), conservaOrientacion };
}

export default function MetadatosDeFoto() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [fotos, setFotos] = useState<Foto[]>([]), [cual, setCual] = useState(0), [ocupado, setOcupado] = useState(false), [hecho, setHecho] = useState<Hecho>(null);
    const version = useRef(0), urls = useRef<string[]>([]);
    const soltar = useCallback(() => { for (const u of urls.current) URL.revokeObjectURL(u); urls.current = []; }, []);
    useEffect(() => () => { version.current++; soltar(); }, [soltar]);

    /** Lee las fotos una por una: veinte fotos de celular a la vez llenarían la memoria. */
    const cargar = useCallback(async (archivos: File[]) => {
        const mia = ++version.current, nuevas: Foto[] = [];
        soltar(); setHecho(null); setOcupado(true);
        for (const archivo of archivos) {
            let lectura: LecturaFoto | null = null;
            try { lectura = leerFoto(await archivo.arrayBuffer()); } catch { /* se avisa en su fila */ }
            if (mia !== version.current) return;
            nuevas.push({ archivo, url: "", lectura });
        }
        // Casi ningún navegador muestra un HEIC: la vista previa es su JPG. Si no se puede, igual se leen sus datos.
        for (const f of nuevas) {
            let ver: Blob = f.archivo;
            if (nuevas.length === 1 && f.archivo.type === HEIC) try { ver = await heicAJpg(f.archivo, .8); } catch { /* sin vista previa */ }
            if (mia !== version.current) return;
            f.url = URL.createObjectURL(ver); urls.current.push(f.url);
        }
        // Primero la que más cuenta: la que trae ubicación o, si no hay, la que trae más datos.
        const peso = (f: Foto) => (f.lectura ? (f.lectura.gps ? 1000 : 0) + cuenta(f.lectura) : -1);
        setCual(nuevas.reduce((mejor, f, i) => (peso(f) > peso(nuevas[mejor]!) ? i : mejor), 0));
        setFotos(nuevas); setOcupado(false);
        trackImmediate("process", { type: "leer" });
    }, [soltar, trackImmediate]);
    const quitar = () => { version.current++; soltar(); setFotos([]); setCual(0); setHecho(null); setOcupado(false); };

    const foto = fotos[cual], lectura = foto?.lectura ?? null, dichos = useMemo(() => (lectura ? loQueDice(lectura) : []), [lectura]);
    const [puedeCompartir, setPuedeCompartir] = useState(false);
    useEffect(() => { setPuedeCompartir(matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [new File(["a"], "a.jpg", { type: "image/jpeg" })] })); }, []);

    const sacar = async (modo: "una" | "todas" | "compartir") => {
        if (!foto || ocupado) return;
        setOcupado(true); setHecho(null);
        const lista = modo === "una" ? [foto] : fotos.length > 1 ? fotos : [foto], listas: File[] = [];
        let falladas = 0, conserva = false;
        for (const f of lista) try { const r = await limpiar(f); listas.push(r.archivo); conserva ||= r.conservaOrientacion; } catch { falladas++; }
        try {
            if (listas.length === 0) throw new Error("ninguna");
            if (modo === "compartir") await navigator.share({ files: listas });
            else if (listas.length === 1) descargarBlob(listas[0]!, listas[0]!.name);
            else descargarBlob(await crearZip(listas.map((a) => ({ nombre: a.name, blob: a }))), "fotos_limpias.zip");
            setHecho({
                texto: `${listas.length === 1 ? "La copia está limpia: la volvimos a leer y no trae datos." : `${listas.length} copias limpias: las volvimos a leer y no traen datos.`}`
                    + `${conserva ? " Solo se conserva la orientación, para que la foto no se vea girada." : ""}${falladas ? ` No se pudo con ${falladas}: el archivo viene cortado o dañado.` : ""}`,
                mal: falladas > 0,
            });
            trackImmediate("download", { type: listas.length > 1 ? "zip" : "limpia" });
        } catch (e) {
            // Cerrar el menú de compartir no es una falla.
            if (!(e instanceof DOMException && e.name === "AbortError")) setHecho({ texto: "No se pudo limpiar la foto: el archivo viene cortado o dañado. No se entregó ninguna copia.", mal: true });
        } finally { setOcupado(false); }
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Extractor de metadatos EXIF"} />;

    const lugar = lectura?.gps ? { lat: lectura.gps.latitude.toFixed(6), lon: lectura.gps.longitude.toFixed(6) } : null;
    const entrada = (
        <>
            <LadoCabecera titulo={fotos.length > 1 ? `Tus ${fotos.length} fotos` : "Tu foto"}>{fotos.length > 1 ? <Accion onClick={quitar}>Quitar todas</Accion> : null}</LadoCabecera>
            <ImageDropzone
                onImageLoad={(archivo) => void cargar([archivo])} multiple onMultipleLoad={(archivos) => void cargar(archivos)} accept={TIPOS}
                label="Arrastra tus fotos aquí" ejemplo={false} sublabel="JPG, PNG, WebP o HEIC. No se suben a ninguna parte." currentImage={fotos.length === 1 ? foto!.url : null} onClear={quitar}
            />
            {fotos.length > 1 ? (
                <ul className="mt-fotos">
                    {fotos.map((f, i) => (
                        <li key={f.url}><button type="button" aria-pressed={i === cual} onClick={() => { setCual(i); setHecho(null); }}><span>{f.archivo.name}</span><small data-lugar={f.lectura?.gps ? "" : undefined}>{resumen(f.lectura)}</small></button></li>
                    ))}
                </ul>
            ) : null}
            {fotos.length === 0 ? <div className="md-fila-acciones"><Accion onClick={() => void fotoDeEjemplo().then((f) => cargar([f])).catch(() => setHecho({ texto: "No se pudo armar el ejemplo.", mal: true }))}>Probar con una foto de ejemplo</Accion></div> : null}
        </>
    );
    const resultado = !foto ? (
        <>
            <LadoCabecera titulo="Lo que puede decir una foto" />
            <ul className="dn-lectura">
                <li>Dónde se tomó, con precisión de metros: tu casa, por ejemplo.</li>
                <li>Cuándo, con qué teléfono y a veces el nombre de su dueño.</li>
                <li>Si se hizo o se retocó con IA, cuando el programa lo deja anotado.</li>
            </ul>
            <p className="cl-nota">Al mandarla como foto, WhatsApp la recomprime y quita estos datos. Como documento, por correo o por Drive llega tal cual.</p>
            <p className="cl-estado" role="status">{ocupado ? "Leyendo…" : hecho?.texto ?? ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo={fotos.length > 1 ? `Lo que dice ${foto.archivo.name}` : "Lo que dice la foto"}>
                {lectura && lectura.datos.length > 0 ? <Accion onClick={() => void copiar([...(lugar ? [`Ubicación: ${lugar.lat}, ${lugar.lon}`] : []), ...lectura.datos.map((d) => `${d.nombre}: ${d.valor}`)].join("\n"), "datos")}>{copiado === "datos" ? "Copiado" : "Copiar datos"}</Accion> : null}
            </LadoCabecera>
            <ul className="dn-lectura" aria-live="polite">
                {!lectura ? <li>No se pudo leer: el archivo viene cortado o dañado.</li> : dichos.length ? dichos.map((d) => <li key={d}>{d}</li>) : <li>Nada: no trae datos de lugar, fecha, equipo ni autor.</li>}
            </ul>
            {lugar ? (
                <p className="mt-lugar">
                    <span>{lugar.lat}, {lugar.lon}</span>
                    <a href={`https://www.openstreetmap.org/?mlat=${lugar.lat}&mlon=${lugar.lon}#map=16/${lugar.lat}/${lugar.lon}`} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
                </p>
            ) : null}
            <div className="md-fila-acciones">
                <Accion principal disabled={ocupado || !lectura} onClick={() => void sacar("una")}>Descargar copia limpia</Accion>
                {fotos.length > 1 ? <Accion disabled={ocupado} onClick={() => void sacar("todas")}>Descargar las {fotos.length} limpias (ZIP)</Accion> : null}
                {puedeCompartir ? <Accion disabled={ocupado} onClick={() => void sacar("compartir")}>{fotos.length > 1 ? "Compartirlas limpias" : "Compartir limpia"}</Accion> : null}
            </div>
            <p className={`cl-estado ${hecho?.mal ? "cl-mal" : "md-ok"}`} role="status">{ocupado ? "Trabajando…" : hecho?.texto ?? ""}</p>
            {lectura ? GRUPOS.map(([grupo, titulo]) => {
                const datos = lectura.datos.filter((d) => d.grupo === grupo);
                return datos.length === 0 ? null : (
                    <div className="md-seccion" key={grupo}>
                        <h3>{titulo}</h3>
                        <dl className="cl-filas" data-cortas="">{datos.map((d, i) => <div className="cl-fila" key={i}><dt>{d.nombre}</dt><dd className="mt-valor">{d.valor}</dd></div>)}</dl>
                    </div>
                );
            }) : null}
            <Estado partes={[dondeSeProcesa(SLUG), foto.archivo.type === HEIC ? "La copia sale en JPG" : "La copia no se recomprime: la imagen queda igual"]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Metadatos de una foto" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
