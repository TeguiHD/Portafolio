"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Accion } from "@/components/tools/mesa/MesaDos";
import { MesaImagen } from "@/components/tools/mesa/MesaImagen";
import { IconoDescargar } from "@/components/tools/mesa/MesaIcons";
import { exportarImagen, extensionDe, formatearPeso, medidasValidas, type AjustesImagen, type ImagenExportada } from "@/lib/tools/exportar-imagen";
import { descargarBlob, nombreArchivo } from "@/lib/tools/descargar";
import { crearZip } from "@/lib/tools/zip";

type Exito = { clave: string; ok: true; exportada: ImagenExportada; anchoOriginal: number; altoOriginal: number };
type ResultadoLote = Exito | { clave: string; ok: false; error: string };

interface LoteImagenesProps {
    archivos: readonly File[];
    ajustes: AjustesImagen;
    /** «convertida», «comprimida»…: va en el nombre de cada archivo. */
    sufijo: string;
    onCambiar: () => void;
    /** Panel de ajustes: el mismo que con una sola imagen. */
    children: ReactNode;
}

function ahorro(antes: number, despues: number): number {
    return antes > 0 ? Math.round((1 - despues / antes) * 100) : 0;
}

function textoAhorro(porcentaje: number): string {
    return porcentaje > 0 ? `${porcentaje} % menos` : porcentaje === 0 ? "Pesa lo mismo" : `${Math.abs(porcentaje)} % más`;
}

function medidas(ancho: number, alto: number): string {
    return `${ancho.toLocaleString("es-CL")}\u00a0×\u00a0${alto.toLocaleString("es-CL")}`;
}

/** Aplica los mismos ajustes a varias imágenes, una por una, y las entrega sueltas o en un ZIP. */
export function LoteImagenes({ archivos, ajustes, sufijo, onCambiar, children }: LoteImagenesProps) {
    const clave = useMemo(() => JSON.stringify(ajustes), [ajustes]);
    const [resultados, setResultados] = useState<(ResultadoLote | undefined)[]>([]);
    const [actual, setActual] = useState<number | null>(null);
    const [empaquetando, setEmpaquetando] = useState<number | null>(null);
    const [zipDescargado, setZipDescargado] = useState<string | null>(null);
    const [zipError, setZipError] = useState<string | null>(null);
    const medidasInvalidas = ajustes.modo === "redimensionar" && !medidasValidas(ajustes.ancho, ajustes.alto);

    useEffect(() => {
        if (medidasInvalidas) return;
        const controlador = new AbortController();
        const { signal } = controlador;
        const temporizador = window.setTimeout(async () => {
            // Se sueltan los resultados anteriores antes de empezar: con 20 imágenes pueden sumar muchos MB.
            setResultados([]);
            // Una a la vez: decodificar 20 fotos juntas puede agotar la memoria del celular.
            for (let i = 0; i < archivos.length; i++) {
                if (signal.aborted) return;
                setActual(i);
                let resultado: ResultadoLote;
                let bitmap: ImageBitmap | null = null;
                try {
                    bitmap = await createImageBitmap(archivos[i]);
                    const exportada = await exportarImagen(bitmap, ajustes, { enLote: true, signal });
                    resultado = { clave, ok: true, exportada, anchoOriginal: bitmap.width, altoOriginal: bitmap.height };
                } catch (causa) {
                    if (signal.aborted) return;
                    resultado = { clave, ok: false, error: !bitmap ? "No se pudo abrir esta imagen." : causa instanceof Error ? causa.message : "No se pudo exportar." };
                } finally {
                    bitmap?.close();
                }
                if (signal.aborted) return;
                const listo: ResultadoLote = resultado;
                setResultados((previos) => {
                    const siguientes = previos.slice();
                    siguientes[i] = listo;
                    return siguientes;
                });
            }
            setActual(null);
        }, 450);
        return () => {
            controlador.abort();
            window.clearTimeout(temporizador);
        };
    }, [archivos, ajustes, clave, medidasInvalidas]);

    const vigentes = archivos.map((_, i) => (resultados[i]?.clave === clave ? resultados[i] : undefined));
    const total = archivos.length;
    const hechos = vigentes.filter(Boolean).length;
    const terminado = !medidasInvalidas && hechos === total;
    const exitosos = vigentes.filter((resultado): resultado is Exito => !!resultado?.ok);
    const fallidos = hechos - exitosos.length;
    const pesoAntes = archivos.reduce((suma, archivo) => suma + archivo.size, 0);
    const pesoAntesExitosos = archivos.reduce((suma, archivo, i) => suma + (vigentes[i]?.ok ? archivo.size : 0), 0);
    const pesoDespues = exitosos.reduce((suma, resultado) => suma + resultado.exportada.blob.size, 0);
    const nombreSalida = (archivo: File, resultado: Exito) => `${nombreArchivo(archivo.name, "imagen")}_${sufijo}.${extensionDe(resultado.exportada.blob.type)}`;

    const descargarZip = async () => {
        if (!terminado || !exitosos.length || empaquetando !== null) return;
        setZipError(null);
        setEmpaquetando(0);
        try {
            const entradas = vigentes.flatMap((resultado, i) => (resultado?.ok ? [{ nombre: nombreSalida(archivos[i], resultado), blob: resultado.exportada.blob }] : []));
            const zip = await crearZip(entradas, (porcentaje) => setEmpaquetando(Math.round(porcentaje)));
            descargarBlob(zip, `imagenes_${sufijo}s.zip`);
            setZipDescargado(clave);
        } catch {
            setZipError("No se pudo armar el ZIP. Descarga las imágenes una por una.");
        } finally {
            setEmpaquetando(null);
        }
    };

    const estado = medidasInvalidas
        ? "Escribe un ancho y un alto entre 1 y 16.000 px."
        : terminado
            ? fallidos ? `Listo, ${fallidos} con error` : "Listo"
            : actual !== null ? `Procesando ${actual + 1} de ${total}…` : "Preparando…";

    return (
        <MesaImagen etiqueta="Lote de imágenes" nombre={`${total} imágenes`} etiquetaAjustes="Ajustes del lote"
            acciones={<Accion onClick={onCambiar}>Cambiar imágenes</Accion>}
            descarga={<Accion principal onClick={() => { void descargarZip(); }} disabled={!terminado || !exitosos.length || empaquetando !== null} icono={empaquetando !== null ? <LoaderCircle className="mi-gira" /> : <IconoDescargar listo={zipDescargado === clave} />}>Descargar todo (ZIP)</Accion>}
            obra={<>
                <div className="mi-avance">
                    <div><span role="status">{estado}</span><span>{hechos} de {total}</span></div>
                    <progress max={total} value={hechos} aria-label="Avance del lote" />
                </div>
                <ul aria-label="Imágenes del lote" className="mi-lista">
                    {archivos.map((archivo, i) => {
                        const resultado = vigentes[i];
                        const exportada = resultado?.ok ? resultado.exportada : null;
                        const detalle: string[] = [];
                        if (resultado?.ok && exportada) {
                            detalle.push(`De ${formatearPeso(archivo.size)} a ${formatearPeso(exportada.blob.size)}`);
                            const cambio = resultado.anchoOriginal !== exportada.ancho || resultado.altoOriginal !== exportada.alto;
                            detalle.push(cambio ? `de ${medidas(resultado.anchoOriginal, resultado.altoOriginal)} a ${medidas(exportada.ancho, exportada.alto)}\u00a0px` : `${medidas(exportada.ancho, exportada.alto)}\u00a0px`);
                            if (exportada.objetivo) detalle.push(exportada.objetivo.logrado ? `calidad ${exportada.calidad} %` : `no llegó a ${Math.round(exportada.objetivo.bytes / 1024)} KB`);
                        } else if (resultado && !resultado.ok) {
                            detalle.push(`No se pudo: ${resultado.error}`);
                        } else {
                            // Con medidas inválidas el lote está detenido: ninguna imagen se está procesando.
                            detalle.push(formatearPeso(archivo.size), medidasInvalidas ? "en espera" : i === actual ? "procesando…" : "en cola");
                        }
                        return (
                            <li key={`${i}-${archivo.name}`}>
                                <p><b>{archivo.name}</b><small className={resultado && !resultado.ok ? "mi-mal" : undefined}>{detalle.join(", ")}</small></p>
                                <span>{exportada ? textoAhorro(ahorro(archivo.size, exportada.blob.size)) : null}</span>
                                <button type="button" aria-label={`Descargar ${archivo.name}`} disabled={!resultado?.ok} onClick={() => { if (resultado?.ok) descargarBlob(resultado.exportada.blob, nombreSalida(archivo, resultado)); }}><IconoDescargar width={20} height={20} /></button>
                            </li>
                        );
                    })}
                </ul>
            </>}
            ajustes={<>
                <div className="md-cifra" aria-live="polite">
                    <p className="md-rotulo">{terminado && exitosos.length ? `De ${formatearPeso(pesoAntesExitosos)} a ${formatearPeso(pesoDespues)}` : `Pesan ${formatearPeso(pesoAntes)} en total`}</p>
                    <p className="md-grande">{terminado && exitosos.length ? textoAhorro(ahorro(pesoAntesExitosos, pesoDespues)) : "…"}</p>
                    {terminado && fallidos > 0 && <p className="md-ayuda">{fallidos === 1 ? "1 imagen no se pudo procesar y no va en el ZIP." : `${fallidos} imágenes no se pudieron procesar y no van en el ZIP.`}</p>}
                    {empaquetando !== null && <p className="md-ayuda">Armando el ZIP… {empaquetando}&nbsp;%</p>}
                </div>
                {zipError && <p role="alert" className="mi-aviso mi-mal">{zipError}</p>}
                {children}
            </>} />
    );
}
