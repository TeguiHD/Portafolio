"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useRuleta } from "@/components/tools/sorteo/useRuleta";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import { MAX_PARTICIPANTES, actaDeSorteo, contarRepetidos, gruposDe, leerNombres, numerosAlAzar, repartirEnGrupos } from "@/lib/tools/sorteo";
import { descargarTexto } from "@/lib/tools/descargar";
import "@/components/tools/chile/chile.css";

const SLUG = "aleatorio", EJEMPLO = "Ana\nBenjamín\nCamila\nDiego\nElena\nFelipe", MAX_NUMEROS = 1000;
type Modo = "ruleta" | "grupos" | "numeros";
const formato = new Intl.NumberFormat("es-CL");
const acotar = (n: number | null, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(n ?? min)));

export default function Sorteos() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false });
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    const [modo, setModo] = useState<Modo>("ruleta");
    const [texto, setTexto] = useState(EJEMPLO), [sinRepetidos, setSinRepetidos] = useState(false);
    const [cantidad, setCantidad] = useState<number | null>(1);
    const [por, setPor] = useState<"cantidad" | "tamano">("cantidad"), [cuantosGrupos, setCuantosGrupos] = useState<number | null>(2), [porGrupo, setPorGrupo] = useState<number | null>(3);
    const [grupos, setGrupos] = useState<string[][] | null>(null);
    const [desde, setDesde] = useState<number | null>(1), [hasta, setHasta] = useState<number | null>(100), [cuantosNumeros, setCuantosNumeros] = useState<number | null>(1);
    const [numeros, setNumeros] = useState<number[] | null>(null);
    const [anteriores, setAnteriores] = useState<{ hora: string; texto: string }[]>([]);
    const [acta, setActa] = useState<string | null>(null);
    const escena = useRef<HTMLDivElement>(null), [puedeAmpliar, setPuedeAmpliar] = useState(false), [ampliada, setAmpliada] = useState(false);

    const nombres = useMemo(() => leerNombres(texto, sinRepetidos), [texto, sinRepetidos]);
    const repetidos = useMemo(() => contarRepetidos(nombres), [nombres]);
    const pedidos = Math.max(1, Math.floor(cantidad ?? 1)), salen = Math.min(pedidos, Math.max(1, nombres.length));
    const anotar = (linea: string) => setAnteriores((a) => [{ hora: new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }), texto: linea }, ...a].slice(0, 10));
    const { dibujar, girando, ganadores, vuelta, sortear, terminarYa, limpiar } = useRuleta(nombres, (elegidos) => {
        anotar(elegidos.join(", "));
        setActa(actaDeSorteo({ cuando: new Date(), participantes: nombres, ganadores: elegidos }));
    });

    useEffect(() => {
        setPuedeAmpliar(document.fullscreenEnabled === true);
        const cambio = () => setAmpliada(document.fullscreenElement !== null && document.fullscreenElement === escena.current);
        document.addEventListener("fullscreenchange", cambio);
        return () => document.removeEventListener("fullscreenchange", cambio);
    }, []);

    const totalGrupos = por === "cantidad" ? acotar(cuantosGrupos, 2, MAX_PARTICIPANTES) : gruposDe(nombres.length, acotar(porGrupo, 1, MAX_PARTICIPANTES));
    const alcanza = nombres.length >= 2 && nombres.length >= totalGrupos;
    const rango = desde !== null && hasta !== null ? Math.abs(hasta - desde) + 1 : 0, piden = Math.min(acotar(cuantosNumeros, 1, MAX_NUMEROS), Math.max(1, rango));

    const girar = (animar: boolean) => {
        if (girando || nombres.length < (animar ? 2 : 1)) return;
        trackImmediate("use", { action: animar ? "spin" : "quickpick", participants: nombres.length, winners: salen });
        sortear(salen, animar);
    };
    const repartir = () => { trackImmediate("use", { action: "groups", participants: nombres.length, groupCount: totalGrupos }); setGrupos(repartirEnGrupos(nombres, totalGrupos)); };
    const sacarNumeros = () => {
        if (desde === null || hasta === null) return;
        trackImmediate("use", { action: "numbers", winners: piden });
        const n = numerosAlAzar(desde, hasta, piden); setNumeros(n); anotar(n.map((x) => formato.format(x)).join(", "));
    };
    const quitarDeLaLista = () => {
        const fuera = [...ganadores];
        setTexto(nombres.filter((n) => { const i = fuera.indexOf(n); if (i < 0) return true; fuera.splice(i, 1); return false; }).join("\n"));
        limpiar();
    };
    const cambiarModo = (m: Modo) => { limpiar(); setGrupos(null); setNumeros(null); setModo(m); };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Sorteos y ruleta"} />;

    const enOrden = ganadores.length > 1 || (vuelta?.total ?? 1) > 1;
    const anuncio = girando
        ? ganadores.length ? `${ganadores.length}.º ganador: ${ganadores.at(-1)}. Gira por el siguiente…` : "Girando la ruleta…"
        : ganadores.length ? `${ganadores.length === 1 ? "Ganador" : "Ganadores"}: ${ganadores.join(", ")}` : "";
    const lista = (
        <div className="md-campo">
            <label className="md-etiqueta" htmlFor="aleatorio-lista">Lista de participantes ({nombres.length})<small>uno por línea o separados por comas</small></label>
            <textarea id="aleatorio-lista" className="cl-entrada md-texto md-prosa so-lista" rows={8} value={texto} readOnly={girando} spellCheck={false} placeholder="Un nombre por línea" onChange={(e) => { setTexto(e.target.value); setGrupos(null); }} />
            {nombres.length >= MAX_PARTICIPANTES ? <p className="cl-nota">Se toman los primeros {formato.format(MAX_PARTICIPANTES)}.</p> : null}
            {repetidos > 0 ? <p className="cl-nota">{repetidos === 1 ? "Hay 1 nombre repetido" : `Hay ${repetidos} nombres repetidos`}: cada línea cuenta como una entrada distinta.</p> : null}
        </div>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Qué sorteas">
                {modo !== "numeros" && texto !== EJEMPLO ? <Accion disabled={girando} onClick={() => { setTexto(EJEMPLO); limpiar(); setGrupos(null); }}>Volver al ejemplo</Accion> : null}
            </LadoCabecera>
            <fieldset className="so-modo" disabled={girando}>
                <Selector etiqueta="Modo" valor={modo} alCambiar={cambiarModo} opciones={[{ valor: "ruleta", texto: "Ruleta" }, { valor: "grupos", texto: "Grupos" }, { valor: "numeros", texto: "Números" }]} />
            </fieldset>
            {modo !== "numeros" ? <>{lista}<Interruptor activo={sinRepetidos} alCambiar={setSinRepetidos}>Contar una sola vez los nombres repetidos</Interruptor></> : null}
            {modo === "ruleta" ? (
                <div className="md-campo">
                    <label className="md-etiqueta" htmlFor="aleatorio-ganadores">Cantidad de ganadores</label>
                    <CampoNumero id="aleatorio-ganadores" className="cl-entrada cl-chica" valor={cantidad} disabled={girando} alCambiar={setCantidad} onBlur={() => { if (cantidad !== pedidos) setCantidad(pedidos); }} aria-describedby="aleatorio-ganadores-ayuda" />
                    <p id="aleatorio-ganadores-ayuda" className="cl-nota">
                        Nadie sale dos veces.
                        {salen > 1 ? ` La ruleta gira ${salen} veces, una por ganador; el que sale queda apagado.` : ""}
                        {nombres.length > 0 && pedidos > nombres.length ? (nombres.length === 1 ? " Hay 1 participante: sale ese." : ` Hay ${nombres.length} participantes: salen todos.`) : ""}
                    </p>
                </div>
            ) : modo === "grupos" ? (
                <>
                    <Selector etiqueta="Repartir por" valor={por} alCambiar={(v) => { setPor(v); setGrupos(null); }} opciones={[{ valor: "cantidad", texto: "Cantidad de grupos" }, { valor: "tamano", texto: "Personas por grupo" }]} />
                    <Campo htmlFor="aleatorio-grupos" etiqueta={por === "cantidad" ? "Cuántos grupos" : "Cuántas personas en cada uno"}>
                        {por === "cantidad"
                            ? <CampoNumero key="c" id="aleatorio-grupos" className="cl-entrada cl-chica" valor={cuantosGrupos} alCambiar={(n) => { setCuantosGrupos(n); setGrupos(null); }} />
                            : <CampoNumero key="t" id="aleatorio-grupos" className="cl-entrada cl-chica" valor={porGrupo} alCambiar={(n) => { setPorGrupo(n); setGrupos(null); }} />}
                    </Campo>
                    <p className="cl-nota">{alcanza ? `Salen ${totalGrupos} grupos de ${Math.floor(nombres.length / totalGrupos) === Math.ceil(nombres.length / totalGrupos) ? nombres.length / totalGrupos : `${Math.floor(nombres.length / totalGrupos)} o ${Math.ceil(nombres.length / totalGrupos)}`} ${nombres.length / totalGrupos === 1 ? "persona" : "personas"}.` : `Necesitas al menos ${Math.max(2, totalGrupos)} participantes.`}</p>
                </>
            ) : (
                <>
                    <div className="md-pareja">
                        <Campo htmlFor="aleatorio-desde" etiqueta="Desde"><CampoNumero id="aleatorio-desde" className="cl-entrada" negativos valor={desde} alCambiar={setDesde} /></Campo>
                        <Campo htmlFor="aleatorio-hasta" etiqueta="Hasta"><CampoNumero id="aleatorio-hasta" className="cl-entrada" negativos valor={hasta} alCambiar={setHasta} /></Campo>
                    </div>
                    <Campo htmlFor="aleatorio-cuantos" etiqueta="Cuántos números"><CampoNumero id="aleatorio-cuantos" className="cl-entrada cl-chica" valor={cuantosNumeros} alCambiar={setCuantosNumeros} /></Campo>
                    <p className="cl-nota">{rango ? `Entran los dos extremos: hay ${formato.format(rango)} ${rango === 1 ? "número posible" : "números posibles"} y ninguno se repite.${acotar(cuantosNumeros, 1, MAX_NUMEROS) > rango ? " Salen todos." : ""}` : "Escribe desde y hasta qué número."}</p>
                </>
            )}
        </>
    );
    const resultado = modo === "ruleta" ? (
        <div ref={escena} className="so-escena">
            <LadoCabecera titulo="La ruleta">{puedeAmpliar ? <Accion onClick={() => { void (ampliada ? document.exitFullscreen() : escena.current?.requestFullscreen())?.catch(() => undefined); }}>{ampliada ? "Salir de pantalla completa" : "Pantalla completa"}</Accion> : null}</LadoCabecera>
            <div className="so-ruleta">
                <span className="so-puntero" aria-hidden="true" />
                <canvas ref={dibujar} role="img" aria-label={`Ruleta con ${nombres.length} participantes`} />
                {nombres.length < 2 ? <p className="so-vacia">Ingresa al menos 2 participantes</p> : null}
            </div>
            <div className="md-fila-acciones so-botones">
                {/* Mientras gira queda aria-disabled y no disabled: un botón deshabilitado suelta el foco del teclado. */}
                <Accion principal disabled={nombres.length < 2} aria-disabled={girando || undefined} onClick={() => girar(true)}>{girando ? (vuelta && vuelta.total > 1 ? `Girando ${vuelta.actual} de ${vuelta.total}…` : "Girando…") : "Girar ruleta"}</Accion>
                {girando ? <Accion onClick={terminarYa}>Terminar ya</Accion> : <Accion disabled={nombres.length < 1} onClick={() => girar(false)}>Sortear sin animación</Accion>}
            </div>
            <p className="sr-solo" aria-live="polite">{anuncio}</p>
            {ganadores.length ? (
                <div className="so-ganadores">
                    <p className="md-etiqueta">{girando && vuelta ? `Ganadores, en orden: ${ganadores.length} de ${vuelta.total}` : enOrden ? `${ganadores.length} ganadores, en orden` : "Ganador"}</p>
                    {enOrden ? <ol>{ganadores.map((g, i) => <li key={i}>{g}</li>)}</ol> : <p className="so-nombre">{ganadores[0]}</p>}
                    {!girando ? (
                        <div className="md-fila-acciones">
                            <Accion onClick={() => void copiar(ganadores.length === 1 ? ganadores[0]! : ganadores.map((g, i) => `${i + 1}. ${g}`).join("\n"), "ganadores")}>{copiado === "ganadores" ? "Copiado" : "Copiar"}</Accion>
                            {acta ? <Accion onClick={() => descargarTexto(acta, "acta-sorteo.txt")}>Descargar acta</Accion> : null}
                            {nombres.length > ganadores.length ? <Accion onClick={quitarDeLaLista}>{ganadores.length === 1 ? "Quitar de la lista" : "Quitarlos de la lista"}</Accion> : null}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    ) : modo === "grupos" ? (
        <>
            <LadoCabecera titulo="Los grupos">{grupos ? <Accion onClick={() => void copiar(grupos.map((g, i) => `Grupo ${i + 1}: ${g.join(", ")}`).join("\n"), "grupos")}>{copiado === "grupos" ? "Copiados" : "Copiar grupos"}</Accion> : null}</LadoCabecera>
            <div className="md-fila-acciones"><Accion principal disabled={!alcanza} onClick={repartir}>{grupos ? "Repartir de nuevo" : "Repartir en grupos"}</Accion></div>
            <p className="sr-solo" role="status">{grupos ? `${grupos.length} grupos listos` : ""}</p>
            {grupos ? <ol className="so-grupos">{grupos.map((g, i) => <li key={i}><h3>Grupo {i + 1}</h3><p>{g.join(", ")}</p></li>)}</ol>
                : <p className="cl-nota">Se barajan todos los nombres y se reparten por turnos: a lo más, un grupo tiene una persona más que otro.</p>}
        </>
    ) : (
        <>
            <LadoCabecera titulo="Los números">{numeros ? <Accion onClick={() => void copiar(numeros.join(", "), "numeros")}>{copiado === "numeros" ? "Copiado" : "Copiar"}</Accion> : null}</LadoCabecera>
            <div className="md-fila-acciones"><Accion principal disabled={!rango} onClick={sacarNumeros}>{numeros ? "Sacar de nuevo" : piden === 1 ? "Sacar un número" : `Sacar ${formato.format(piden)} números`}</Accion></div>
            <div role="status" className="so-numeros" data-uno={numeros?.length === 1 || undefined}>{numeros?.map((n) => <span key={n}>{formato.format(n)}</span>)}</div>
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Sorteos y ruleta" entrada={entrada} resultado={
                    <>
                        {resultado}
                        <p className="cl-estado" role="status">{fallo ? "No se pudo copiar: selecciona el texto y cópialo a mano." : ""}</p>
                        {anteriores.length > 1 && modo !== "grupos" ? (
                            <div className="md-seccion"><h3>Sorteos de esta visita</h3><dl className="cl-filas">{anteriores.map((a, i) => <div className="cl-fila" key={`${a.hora}-${anteriores.length - i}`}><dt>{a.texto}</dt><dd>{a.hora}</dd></div>)}</dl></div>
                        ) : null}
                        <Estado partes={[dondeSeProcesa(SLUG), "Todas las entradas tienen la misma probabilidad"]} />
                    </>
                } />
            </main>
        </div>
    );
}
