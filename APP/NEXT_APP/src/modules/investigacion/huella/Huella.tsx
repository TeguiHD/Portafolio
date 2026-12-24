"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { leerSenas } from "./leer";
import { codigoDe, comparar, corto, delEnlace, dibujo, type Comparacion, type Sena } from "./senas";

/** El experimento de /investigacion/huella: lo que esta página ya sabe de quien la abre, y si lo reconoce en otra ventana. */
export function Yema({ codigo, viva = false }: { codigo: string; viva?: boolean }) {
    const trazos = useMemo(() => dibujo(codigo), [codigo]);
    return <svg className="hu-yema" data-viva={viva || undefined} viewBox="0 0 200 250" aria-hidden="true">{trazos.map((d, i) => <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 45}ms` }} />)}</svg>;
}

export function Huella() {
    const [senas, setSenas] = useState<Sena[] | null>(null), [vuelta, setVuelta] = useState<Comparacion | null>(null), [copiado, setCopiado] = useState<"" | "si" | "no">(""), enlace = useRef<HTMLInputElement>(null);
    useEffect(() => {
        // Después de pintar: el servidor no puede saber nada de esto.
        const id = requestAnimationFrame(() => { const s = leerSenas(), antes = delEnlace(location.hash, s.length); setSenas(s); if (antes) setVuelta(comparar(antes, s)); }); return () => cancelAnimationFrame(id);
    }, []);
    const codigo = senas ? codigoDe(senas) : "", url = senas ? `${location.origin}/investigacion/huella#vuelve=${codigo}` : "";
    async function copiar() { try { await navigator.clipboard.writeText(url); setCopiado("si"); } catch { enlace.current?.select(); setCopiado("no"); } }
    if (!senas) return <div className="hm-experimento hu" aria-busy="true"><p className="hm-nota">Leyendo lo que muestra tu navegador. Si esto no cambia, tienes JavaScript apagado, y así se ve mucho menos.</p></div>;
    return (
        <div className="hm-experimento hu" data-codigo={codigo}>
            {vuelta && <div className="hu-vuelta" role="status">
                <h2>{vuelta.iguales === vuelta.total ? "Eres la misma persona de la otra ventana" : vuelta.iguales >= vuelta.total - 2 ? "Casi seguro eres la misma persona de la otra ventana" : "Esta ventana no se parece tanto a la otra"}</h2>
                <p>{vuelta.iguales} de {vuelta.total} señas son iguales, sin cookies y sin que entraras a ninguna cuenta.{vuelta.cambian.length > 0 && ` Cambiaron: ${vuelta.cambian.join(", ").toLowerCase()}.`}</p>
            </div>}
            <div className="hu-cuerpo">
                <figure><Yema codigo={codigo} viva /><figcaption><b>{corto(codigo)}</b>Este dibujo sale de las {senas.length} señas de la lista. Si cambia una, cambia entero.</figcaption></figure>
                <div>
                    <h2>Esto ya lo sabe la página</h2>
                    <dl className="hu-senas">{senas.map((s) => <div key={s.id} data-sena={s.id}><dt>{s.nombre}</dt><dd><b>{s.valor}</b><span>{s.dice}</span></dd></div>)}</dl>
                </div>
            </div>
            <div className="hu-prueba">
                <h2>Compruébalo en una ventana de incógnito</h2>
                <p className="hm-nota">Copia este enlace y ábrelo en una ventana privada de este mismo navegador. Ahí no hay cookies ni historial, pero la página va a comparar tus señas con las de ahora. El enlace lleva un resumen de cada una, no su valor, y esa parte de la dirección nunca llega al servidor.</p>
                <div className="hu-enlace"><input ref={enlace} readOnly value={url} aria-label="Enlace para la otra ventana" onFocus={(e) => e.target.select()} /><button type="button" className="boton lleno" onClick={() => void copiar()}>{copiado === "si" ? "Copiado" : "Copiar el enlace"}</button></div>
                {copiado === "no" && <p className="hm-nota" role="status">No se pudo copiar solo: quedó seleccionado para que lo copies tú.</p>}
            </div>
        </div>
    );
}
