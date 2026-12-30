"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ZonaArchivos } from "@/components/tools/documentos/ZonaArchivos";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { descargarBlob } from "@/lib/tools/descargar";
import { fotoDeEjemplo } from "@/lib/tools/foto-ejemplo";
import { heicAJpg } from "@/lib/tools/heic";
import { leerArchivo, limpiarArchivo, porQueNo, type Leido } from "@/lib/tools/metadatos-archivo";
import type { GrupoDato } from "@/lib/tools/metadatos-foto";
import { crearZip } from "@/lib/tools/zip";
import "@/components/tools/chile/chile.css";
import "@/components/tools/documentos/documentos.css";

const SLUG = "metadatos", MAX = 20;
const GRUPOS: [GrupoDato, string][] = [["quien", "De quién es"], ["cuando", "Cuándo"], ["equipo", "Con qué se hizo"], ["toma", "Cómo se tomó"], ["archivo", "Del archivo"]];
type Hecho = { texto: string; mal?: boolean } | null;

const cuenta = (l: Leido) => (l.lectura ? l.lectura.datos.length + (l.lectura.lugar ? 1 : 0) : 0);
function resumen(l: Leido): string {
    if (!l.lectura) return "No se pudo leer";
    const n = cuenta(l), a = l.lectura.avisos.length;
    return n === 0 ? (a ? "Con avisos" : "Sin datos") : `${l.lectura.lugar ? "Con ubicación, " : ""}${n} ${n === 1 ? "dato" : "datos"}`;
}

/** Lo que no cabe se corta antes de la extensión: «informe-fi….docx». El nombre completo sigue en el texto. */
const corto = (n: string) => (n.length > 30 ? `${n.slice(0, 16)}…${n.slice(-11)}` : n);
function Nombre({ de }: { de: string }) {
    const p = de.lastIndexOf("."), corte = p > 0 && de.length - p <= 6 ? p : de.length;
    return <><span className="sr-only">{de}</span><span className="mt-nombre" aria-hidden="true"><span>{de.slice(0, corte)}</span>{de.slice(corte)}</span></>;
}

export function DatosOcultos() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [leidos, setLeidos] = useState<Leido[]>([]), [cual, setCual] = useState(0), [ocupado, setOcupado] = useState(""), [hecho, setHecho] = useState<Hecho>(null), [foto, setFoto] = useState("");
    const version = useRef(0);
    useEffect(() => () => { version.current++; }, []);

    /** Uno por uno: veinte archivos a la vez llenarían la memoria del teléfono. */
    const cargar = useCallback(async (archivos: File[]) => {
        const mia = ++version.current, nuevos: Leido[] = [], lista = archivos.slice(0, MAX);
        setHecho(archivos.length > MAX ? { texto: `Se revisan ${MAX} archivos por vez: quedaron ${archivos.length - MAX} fuera.`, mal: true } : null); setOcupado("Leyendo…");
        for (const [i, archivo] of lista.entries()) {
            if (lista.length > 1) setOcupado(`Leyendo ${i + 1} de ${lista.length}…`);
            const l = await leerArchivo(archivo, (t) => { if (mia === version.current) setOcupado(t); });
            if (mia !== version.current) return;
            nuevos.push(l);
        }
        // Primero el que más cuenta: el que trae ubicación o, si no hay, el que trae más datos.
        const peso = (l: Leido) => (l.lectura ? (l.lectura.lugar ? 1000 : 0) + cuenta(l) + l.lectura.avisos.length : -1);
        setCual(nuevos.reduce((mejor, l, i) => (peso(l) > peso(nuevos[mejor]!) ? i : mejor), 0));
        setLeidos(nuevos); setOcupado("");
        trackImmediate("process", { type: "leer" });
    }, [trackImmediate]);
    const quitar = () => { version.current++; setLeidos([]); setCual(0); setHecho(null); setOcupado(""); };

    const leido = leidos[cual], lectura = leido?.lectura ?? null, esFoto = leido?.clase === "foto", archivoFoto = esFoto ? leido.archivo : null;
    useEffect(() => {
        if (!archivoFoto) { setFoto(""); return; }
        let url = "", vigente = true;
        void (async () => {
            // Casi ningún navegador muestra un HEIC: la vista previa es su JPG. Si no se puede, igual se leen sus datos.
            let ver: Blob = archivoFoto; if (archivoFoto.type === "image/heic") try { ver = await heicAJpg(archivoFoto, .8); } catch { return; }
            if (vigente) { url = URL.createObjectURL(ver); setFoto(url); }
        })();
        return () => { vigente = false; if (url) URL.revokeObjectURL(url); };
    }, [archivoFoto]);
    const [puedeCompartir, setPuedeCompartir] = useState(false);
    useEffect(() => { setPuedeCompartir(matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [new File(["a"], "a.jpg", { type: "image/jpeg" })] })); }, []);

    const sacar = async (modo: "una" | "todas" | "compartir") => {
        if (!leido || ocupado) return;
        setOcupado("Trabajando…"); setHecho(null);
        const lista = modo === "una" ? [leido] : leidos, limpias: File[] = [], falladas: string[] = [];
        let conserva = false, queda = false;
        for (const l of lista) if (!l.copia) falladas.push(`${l.archivo.name}: ${porQueNo(l, null)}`); else try { const r = await limpiarArchivo(l); limpias.push(r.limpia); conserva ||= r.conservaOrientacion; queda ||= !!l.lectura?.avisos.length; } catch (e) { falladas.push(`${l.archivo.name}: ${porQueNo(l, e)}`); }
        const faltan = falladas.length ? `No se ${falladas.length === 1 ? "entregó" : "entregaron"} ${falladas.slice(0, 3).join("; ")}${falladas.length > 3 ? ` y ${falladas.length - 3} más` : ""}.` : "";
        try {
            if (limpias.length === 0) throw new Error("ninguna");
            if (modo === "compartir") { if (!navigator.canShare?.({ files: limpias })) { setHecho({ texto: "Este teléfono no deja compartir ese tipo de archivo. Descarga la copia.", mal: true }); return; } await navigator.share({ files: limpias }); }
            else if (limpias.length === 1) descargarBlob(limpias[0]!, limpias[0]!.name);
            else descargarBlob(await crearZip(limpias.map((a) => ({ nombre: a.name, blob: a }))), "copias_limpias.zip");
            setHecho({
                texto: `${limpias.length === 1 ? "Volvimos a leer la copia y ya no trae estos datos." : `Volvimos a leer las ${limpias.length} copias y ya no traen estos datos.`}`
                    + `${queda ? ` Los avisos siguen en ${limpias.length === 1 ? "ella" : "ellas"}: son parte del contenido.` : ""}`
                    + `${conserva ? " Solo se conserva la orientación, para que la foto no se vea girada." : ""}${faltan && ` ${faltan}`}`,
                mal: falladas.length > 0,
            });
            trackImmediate("download", { type: limpias.length > 1 ? "zip" : "limpia" });
        } catch (e) {
            // Cerrar el menú de compartir no es una falla.
            if (!(e instanceof DOMException && e.name === "AbortError")) setHecho({ texto: faltan || "No se pudo entregar la copia. Prueba de nuevo.", mal: true });
        } finally { setOcupado(""); }
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Datos ocultos de un archivo"} />;

    const lugar = lectura?.lugar ? { lat: lectura.lugar.lat.toFixed(6), lon: lectura.lugar.lon.toFixed(6) } : null, varios = leidos.length > 1, copias = leidos.filter((l) => l.copia).length, soloVer = !!lectura && !leido?.copia;
    const entrada = (
        <>
            <LadoCabecera titulo={varios ? `Tus ${leidos.length} archivos` : "Tu archivo"}>{leidos.length ? <Accion onClick={quitar}>{varios ? "Quitar todos" : "Quitar"}</Accion> : null}</LadoCabecera>
            <ZonaArchivos clases={[]} varios chica={leidos.length > 0} titulo={leidos.length ? "Elegir otros" : "Elegir fotos, documentos, videos o audios"} alRecibir={() => { }} todo={(a) => void cargar(a)} />
            {leidos.length ? (
                <ul className="mt-fotos">
                    {leidos.map((l, i) => (
                        <li key={i}><button type="button" aria-pressed={i === cual} onClick={() => { setCual(i); setHecho(null); }}><Nombre de={l.archivo.name} /><small data-lugar={l.lectura?.lugar ? "" : undefined}>{resumen(l)}</small></button></li>
                    ))}
                </ul>
            ) : null}
            {foto ? <img className="mt-vista" src={foto} alt={`Vista previa de ${leido?.archivo.name ?? "la foto"}`} /> : null}
            {leidos.length === 0 ? <div className="md-fila-acciones"><Accion onClick={() => void fotoDeEjemplo().then((f) => cargar([f])).catch(() => setHecho({ texto: "No se pudo armar el ejemplo.", mal: true }))}>Probar con una foto de ejemplo</Accion></div> : null}
        </>
    );
    const resultado = !leido ? (
        <>
            <LadoCabecera titulo="Lo que un archivo puede decir de ti" />
            <ul className="dn-lectura">
                <li>Una foto o un video: dónde se tomó, con precisión de metros.</li>
                <li>Un Word o un Excel: tu nombre, tu empresa y la carpeta donde lo guardaste.</li>
                <li>Un PDF: quién lo hizo, su versión anterior y el texto que alguien creyó tachar.</li>
            </ul>
            <p className="cl-nota">Una foto mandada como foto por WhatsApp se recomprime y pierde estos datos. Mandada como documento, por correo o por Drive, llega tal cual.</p>
            <p className={`cl-estado ${hecho?.mal ? "cl-mal" : ""}`} role="status">{ocupado || (hecho?.texto ?? "")}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo={varios ? `Lo que dice ${leido.archivo.name}` : esFoto ? "Lo que dice la foto" : "Lo que dice el archivo"}>
                {lectura && lectura.datos.length > 0 ? <Accion onClick={() => void copiar([...(lugar ? [`Ubicación: ${lugar.lat}, ${lugar.lon}`] : []), ...lectura.datos.map((d) => `${d.nombre}: ${d.valor}`)].join("\n"), "datos")}>{copiado === "datos" ? "Copiado" : "Copiar datos"}</Accion> : null}
            </LadoCabecera>
            <ul className="dn-lectura" aria-live="polite">
                {!lectura ? <li>{leido.falla}</li> : leido.dichos.length ? leido.dichos.map((d) => <li key={d}>{d}</li>) : <li>No encontré datos de lugar, fecha, equipo ni autor.</li>}
            </ul>
            {lugar ? (
                <p className="mt-lugar">
                    <span>{lugar.lat}, {lugar.lon}</span>
                    <a href={`https://www.openstreetmap.org/?mlat=${lugar.lat}&mlon=${lugar.lon}#map=16/${lugar.lat}/${lugar.lon}`} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
                </p>
            ) : null}
            {lectura?.avisos.length ? (
                <div className="md-seccion">
                    <h3>{soloVer ? "Y además" : "Esto sigue en la copia limpia"}</h3>
                    <ul className="mt-avisos">{lectura.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
                </div>
            ) : null}
            {soloVer ? <p className="cl-nota">De este tipo de archivo no entrego copia limpia: en las pruebas, a veces quedaba algún dato.{leido.consejo ? ` ${leido.consejo}` : ""}</p> : null}
            <div className="md-fila-acciones">
                {soloVer ? null : <Accion principal disabled={!lectura} aria-disabled={!!ocupado || undefined} onClick={() => void sacar("una")}>Descargar copia limpia</Accion>}
                {copias > 1 || (copias > 0 && soloVer) ? <Accion aria-disabled={!!ocupado || undefined} onClick={() => void sacar("todas")}>{copias > 1 ? `Descargar las ${copias} limpias (ZIP)` : `Descargar limpio ${corto(leidos.find((l) => l.copia)!.archivo.name)}`}</Accion> : null}
                {puedeCompartir && !soloVer ? <Accion disabled={!lectura} aria-disabled={!!ocupado || undefined} onClick={() => void sacar("compartir")}>{copias > 1 ? "Compartirlas limpias" : "Compartir limpia"}</Accion> : null}
            </div>
            <p className={`cl-estado ${hecho?.mal ? "cl-mal" : "md-ok"}`} role="status">{ocupado || (hecho?.texto ?? "")}</p>
            {lectura ? GRUPOS.map(([grupo, titulo]) => {
                const datos = lectura.datos.filter((d) => d.grupo === grupo);
                return datos.length === 0 ? null : (
                    <div className="md-seccion" key={grupo}>
                        <h3>{titulo}</h3>
                        <dl className="cl-filas" data-cortas="">{datos.map((d, i) => <div className="cl-fila" key={i}><dt>{d.nombre}</dt><dd className="mt-valor">{d.valor}</dd></div>)}</dl>
                    </div>
                );
            }) : null}
            <Estado partes={soloVer ? [dondeSeProcesa(SLUG)] : [dondeSeProcesa(SLUG), leido.archivo.type === "image/heic" ? "La copia sale en JPG" : esFoto ? "La copia no se recomprime: la imagen queda igual" : "Lo que se ve y se oye queda igual"]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Datos ocultos de un archivo" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
