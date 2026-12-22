"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowLeftRight } from "lucide-react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { IconoCopiar, useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolAccess } from "@/hooks/useToolAccess";
import {
    MAGNITUDES, MAGNITUD_POR_ID, type MagnitudId, type Magnitud, type Unidad,
    unidadDe, esLineal, convertir, bajoCeroAbsoluto, leerFrase, leerNumero, formatoCL,
} from "@/lib/tools/unidades";
import "@/components/tools/chile/chile.css";

const SLUG = "unidades";
interface Conversion { magnitud: MagnitudId; de: string; a: string; valor: string }
/** Abre con 1 ya convertido; la URL compartida (?magnitud=…&de=…&a=…&valor=…) lo reemplaza al montar. */
const EJEMPLO: Conversion = { magnitud: MAGNITUDES[0].id, de: MAGNITUDES[0].porDefecto[0], a: MAGNITUDES[0].porDefecto[1], valor: "1" };

/** De dónde sale la equivalencia: el factor en los dos sentidos, o las fórmulas si no es lineal. */
function explicacion(m: Magnitud, de: Unidad, a: Unidad): string[] {
    const lineas: string[] = [];
    if (de.id === a.id) lineas.push("Es la misma unidad.");
    else if (esLineal(de) && esLineal(a)) {
        lineas.push(`1 ${de.simbolo} = ${formatoCL(de.factor / a.factor)} ${a.simbolo}`, `1 ${a.simbolo} = ${formatoCL(a.factor / de.factor)} ${de.simbolo}`);
    } else {
        for (const u of [de, a]) if (u.formula) lineas.push(u.formula);
    }
    if (m.nota) lineas.push(m.nota);
    for (const u of de.id === a.id ? [de] : [de, a]) if (u.nota) lineas.push(u.nota);
    return lineas;
}

export default function ConversorDeUnidades() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const [elegido, setElegido] = useState<Conversion>(EJEMPLO);
    const [urlLeida, setUrlLeida] = useState(false);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);

    // «180 cm a pies» en la cantidad elige las unidades por ti. Mientras se escribe, el texto queda tal cual; al salir del
    // campo queda solo el número y las listas marcan lo que se entendió.
    const c = useMemo<Conversion>(() => leerFrase(elegido.valor, elegido) ?? elegido, [elegido]);
    const fijar = (cambio: Partial<Conversion>) => setElegido({ ...c, ...cambio });
    const magnitud = MAGNITUD_POR_ID.get(c.magnitud) ?? MAGNITUDES[0];
    const de = unidadDe(magnitud, c.de) ?? magnitud.unidades[0], a = unidadDe(magnitud, c.a) ?? magnitud.unidades[1];

    useEffect(() => {
        const q = new URLSearchParams(window.location.search), m = MAGNITUD_POR_ID.get(q.get("magnitud") as MagnitudId), v = q.get("valor");
        if (m || v) {
            setElegido((x) => ({
                ...(m ? { magnitud: m.id, de: unidadDe(m, q.get("de") ?? "")?.id ?? m.porDefecto[0], a: unidadDe(m, q.get("a") ?? "")?.id ?? m.porDefecto[1] } : x),
                valor: v ? v.slice(0, 40) : x.valor,
            }));
        }
        setUrlLeida(true);
    }, []);
    useEffect(() => {
        if (!urlLeida) return;
        const reloj = window.setTimeout(() => {
            try {
                const url = new URL(window.location.href), igual = c.magnitud === EJEMPLO.magnitud && c.de === EJEMPLO.de && c.a === EJEMPLO.a && c.valor === EJEMPLO.valor;
                for (const [k, v] of Object.entries({ magnitud: c.magnitud, de: c.de, a: c.a, valor: c.valor.trim() })) if (igual || !v) url.searchParams.delete(k); else url.searchParams.set(k, v);
                if (url.search !== window.location.search) window.history.replaceState(null, "", url);
            } catch { /* Algunos navegadores limitan replaceState: la dirección compartible es un extra. */ }
        }, 400);
        return () => window.clearTimeout(reloj);
    }, [urlLeida, c]);

    const numero = leerNumero(c.valor), invalida = c.valor.trim() !== "" && numero === null;
    const resultado = numero === null ? null : convertir(magnitud, numero, de.id, a.id);
    const bajoCero = numero !== null && bajoCeroAbsoluto(magnitud, numero, de.id);
    const base = numero ?? 1;
    const tabla = useMemo(() => magnitud.unidades.map((u) => ({ unidad: u, valor: convertir(magnitud, base, de.id, u.id) })), [magnitud, base, de.id]);

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Conversor de unidades"} />;

    const lista = (id: string, valor: string, clave: "de" | "a") => (
        <select id={id} className="cl-entrada" value={valor} onChange={(e) => fijar({ [clave]: e.target.value })}>
            {magnitud.unidades.map((u) => <option key={u.id} value={u.id}>{u.nombre} ({u.simbolo})</option>)}
        </select>
    );
    const ladoEntrada = (
        <>
            <LadoCabecera titulo="Qué conviertes"><Accion onClick={() => setElegido(EJEMPLO)}>Volver al ejemplo</Accion></LadoCabecera>
            <Campo htmlFor="unidades-valor" etiqueta="Cantidad" ayuda="o escribe «180 cm a pies»">
                <input id="unidades-valor" className="cl-entrada" type="text" autoComplete="off" spellCheck={false} value={elegido.valor} placeholder="0" maxLength={60}
                    onChange={(e) => setElegido({ ...c, valor: e.target.value })} onBlur={() => { if (c !== elegido) setElegido(c); }}
                    onKeyDown={(e) => { if (e.key === "Enter" && c !== elegido) setElegido(c); }}
                    aria-invalid={invalida} aria-describedby={invalida || bajoCero ? "unidades-error" : undefined} />
            </Campo>
            <div className="un-pareja">
                <Campo htmlFor="unidades-de" etiqueta="De">{lista("unidades-de", de.id, "de")}</Campo>
                <Accion icono={<ArrowLeftRight />} aria-label="Intercambiar unidades" onClick={() => fijar({ de: a.id, a: de.id })} />
                <Campo htmlFor="unidades-a" etiqueta="A">{lista("unidades-a", a.id, "a")}</Campo>
            </div>
            <div className="un-magnitudes">
                <Selector etiqueta="Magnitud" valor={magnitud.id} opciones={MAGNITUDES.map((m) => ({ valor: m.id, texto: m.corto.endsWith(".") ? m.nombre : m.corto }))}
                    alCambiar={(id) => { const m = MAGNITUD_POR_ID.get(id)!; fijar({ magnitud: id, de: m.porDefecto[0], a: m.porDefecto[1] }); }} />
            </div>
        </>
    );
    const ladoResultado = (
        <>
            <LadoCabecera titulo="Resultado">
                <Accion disabled={resultado === null} onClick={() => void copiar(`${formatoCL(resultado!)} ${a.simbolo}`, "resultado")}>{copiado === "resultado" ? "Copiado" : "Copiar"}</Accion>
            </LadoCabecera>
            <div className="md-cifra">
                <p className="md-rotulo">{formatoCL(base)} {de.simbolo} en {a.nombre.toLowerCase()}</p>
                <p className="md-grande un-cifra" style={{ "--n": resultado !== null ? formatoCL(resultado).length + a.simbolo.length / 2 : 1 } as CSSProperties}><output htmlFor="unidades-valor" aria-live="polite">{resultado !== null ? <>{formatoCL(resultado)} <small>{a.simbolo}</small></> : "—"}</output></p>
            </div>
            <p id="unidades-error" className="cl-estado cl-mal" role="status">
                {invalida ? "No es un número. Escribe, por ejemplo, 1,5 o 1.200, con la unidad si quieres." : bajoCero ? "Esa temperatura está bajo el cero absoluto (0 K = −273,15 °C): no existe." : fallo ? "No se pudo copiar: selecciona el texto y cópialo a mano." : ""}
            </p>
            <div className="md-seccion">
                <h3>Cómo se calcula</h3>
                {explicacion(magnitud, de, a).map((l) => <p key={l} className="cl-nota">{l}</p>)}
            </div>
            <div className="md-seccion">
                <div className="un-titulo">
                    <h3>Equivalencias de {formatoCL(base)} {de.simbolo}</h3>
                    <Accion onClick={() => void copiar(tabla.map((t) => `${t.valor === null ? "—" : formatoCL(t.valor)}\t${t.unidad.simbolo}\t${t.unidad.nombre}`).join("\n"), "tabla")}>{copiado === "tabla" ? "Tabla copiada" : "Copiar tabla"}</Accion>
                </div>
                <dl className="cl-filas" data-cortas="">
                    {tabla.map(({ unidad, valor }) => (
                        <div key={unidad.id} className="cl-fila" data-elegida={unidad.id === a.id || undefined}>
                            <dt>{unidad.nombre}</dt>
                            <dd>{valor === null ? "—" : `${formatoCL(valor)} ${unidad.simbolo}`}
                                <button type="button" className="cl-copiar" disabled={valor === null} aria-label={`Copiar en ${unidad.nombre.toLowerCase()}`} onClick={() => void copiar(formatoCL(valor!), unidad.id)}><IconoCopiar hecho={copiado === unidad.id} /></button></dd>
                        </div>
                    ))}
                </dl>
            </div>
            <Estado partes={[dondeSeProcesa(SLUG), "Hasta 12 cifras significativas, con los factores de las definiciones oficiales", "La dirección de esta página guarda la conversión: puedes compartirla"]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Conversor de unidades" entrada={ladoEntrada} resultado={ladoResultado} />
            </main>
        </div>
    );
}
