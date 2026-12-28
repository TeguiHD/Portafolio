"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useHoy, useIndicadores } from "@/components/tools/chile/IndicadoresContext";
import { PedirClave } from "@/components/tools/documentos/abrir";
import { useLeerArchivos } from "@/components/tools/documentos/useLeerArchivos";
import { ZonaArchivos } from "@/components/tools/documentos/ZonaArchivos";
import { useToolTracking } from "@/hooks/useDebounce";
import { EMISORES, importaElMedio, queDia, quienLaManda, type Emisor, type Medio } from "@/lib/carta/avisar";
import { cartaDeEjemplo } from "@/lib/carta/ejemplo";
import { glosario } from "@/lib/carta/glosario";
import { leerCarta, type Leida, type Monto } from "@/lib/carta/leer";
import { comoSeCuenta, elQueManda, enTexto, limites, loPedido, paraCuando, type Limite } from "@/lib/carta/resumen";
import { diasEntre } from "@/lib/chile/feriados";
import { fechaLarga, pesos } from "@/lib/chile/indicadores";
import { calendarioIcs } from "@/lib/chile/vacaciones";
import { descargarTexto } from "@/lib/tools/descargar";
import type { Tramo } from "@/modules/ia/subraya/pasajes";
import "@/components/tools/chile/chile.css";
import "@/components/tools/documentos/documentos.css";
import "./carta.css";

const SLUG = "entender-carta", MAXIMO = 60_000;

/** La frase de la carta tal como viene, con el dato marcado: así se comprueba sin buscarla. */
function Frase({ texto, frase, dato }: { texto: string; frase: Tramo; dato?: Tramo }) {
    return <q className="ca-frase">{dato ? <>{texto.slice(frase.de, dato.de)}<mark>{texto.slice(dato.de, dato.a)}</mark>{texto.slice(dato.a, frase.a)}</> : texto.slice(frase.de, frase.a)}</q>;
}
const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="md-seccion ca-seccion"><h3>{titulo}</h3>{children}</section>;
const cuanto = (m: Monto) => (m.moneda === "$" ? pesos(m.valor) : `${m.valor.toLocaleString("es-CL", { maximumFractionDigits: 4 })} ${m.moneda}`);

const Leyes = ({ x }: { x: Limite }) => (x.leyes.length ? <> Regla: {x.leyes.map((y, i) => <span key={y.url}>{i ? " y " : ""}<a href={y.url} target="_blank" rel="noopener noreferrer">{y.nombre}</a></span>)}.</> : null);
function UnPlazo({ l, x, hoy }: { l: Leida; x: Limite; hoy: string }) {
    return (
        <li>
            <p className="ca-dato">{paraCuando(x, hoy)}</p>
            <p className="ca-cuenta">{comoSeCuenta(x)}<Leyes x={x} /></p>
            <Frase texto={l.texto} frase={x.plazo.frase} dato={x.plazo} />
        </li>
    );
}

export function EntenderCarta() {
    const hoy = useHoy(), indicadores = useIndicadores();
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false }), { copiado, copiar } = useCopiarHerramienta(SLUG);
    const { leer, soltar, vista, texto, setTexto, avance, dicho, espera } = useLeerArchivos((type) => trackImmediate("process", { type }));
    const [dia, setDia] = useState(""), [medio, setMedio] = useState<Medio>("mano"), [elegido, setElegido] = useState<Emisor | null>(null), escrito = useDeferredValue(texto);
    const l = useMemo(() => (escrito.trim().length > 20 ? leerCarta(escrito.slice(0, MAXIMO), hoy) : null), [escrito, hoy]);
    const emisor = elegido ?? (l ? quienLaManda(l.texto) : "estado"), pregunta = queDia(emisor, medio);
    const lista = useMemo(() => (l ? limites(l, { dia: dia || null, emisor, medio }) : []), [l, dia, emisor, medio]);
    const manda = elQueManda(lista, hoy), primero = manda ?? lista.find((x) => x.plazo.quien === "tu") ?? null, otros = lista.filter((x) => x !== primero), mios = otros.filter((x) => x.plazo.quien === "tu"), suyos = otros.filter((x) => x.plazo.quien === "ellos");
    const pedidos = l ? loPedido(l) : [], palabras = useMemo(() => (l ? glosario(l.texto) : []), [l]);
    const pideFecha = primero?.falta === "aviso", porAviso = !!l?.plazos.some((x) => x.clase === "contado" && x.desde !== "otro"), limite = manda?.fechas[0]?.vence.fecha ?? null, quedan = limite ? diasEntre(hoy, limite) : 0;
    const enPesos = (m: Monto) => (!indicadores || m.moneda === "$" || m.moneda === "US$" ? null : pesos(Math.round(m.valor * (m.moneda === "UF" ? indicadores.uf.valor : indicadores.utm.valor))));

    const entrada = (
        <>
            <LadoCabecera titulo="Tu carta">{texto ? <Accion onClick={() => { soltar(); setDia(""); setElegido(null); setMedio("mano"); }}>Borrar</Accion> : <Accion onClick={() => { const e = cartaDeEjemplo(hoy); setTexto(e.texto); setDia(e.llego); setElegido(null); setMedio("mano"); }}>Ver un ejemplo</Accion>}</LadoCabecera>
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["imagen", "pdf"]} varios chica={!!texto || !!vista} titulo={texto || vista ? "Leer otra foto o PDF" : "Elegir una foto o un PDF"} alRecibir={(r) => void leer(r)} />}
            {avance ? <progress className="do-avance" value={avance.v || undefined} max={1} aria-label={avance.que} /> : null}
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance ? avance.que : dicho.texto}</p>
            <Campo htmlFor="ca-texto" etiqueta={vista ? "Lo que se leyó" : "O pega el texto"} ayuda={vista ? "corrige lo que haya quedado mal" : undefined}>
                <textarea id="ca-texto" className="md-texto ca-texto" value={texto} spellCheck={false} lang="es" maxLength={MAXIMO} onChange={(e) => setTexto(e.target.value)} />
            </Campo>
            {porAviso ? (
                <>
                    <Campo htmlFor="ca-quien" etiqueta="¿Quién la manda?">
                        <select id="ca-quien" className="cl-entrada cl-chica" value={emisor} onChange={(e) => setElegido(e.target.value as Emisor)}>{EMISORES.map((x) => <option key={x.valor} value={x.valor}>{x.texto}</option>)}</select>
                    </Campo>
                    {importaElMedio(emisor) ? <div className="ca-medio"><Selector etiqueta="¿Cómo te llegó?" valor={medio} alCambiar={setMedio} opciones={[{ valor: "mano", texto: "En mano" }, { valor: "carta", texto: "Carta certificada" }, { valor: "correo", texto: "Correo electrónico" }]} /></div> : null}
                    <Campo htmlFor="ca-dia" etiqueta={pregunta.etiqueta} ayuda={pregunta.ayuda}>
                        <input id="ca-dia" type="date" className="cl-entrada cl-chica" value={dia} max={hoy} onChange={(e) => setDia(e.target.value)} />
                    </Campo>
                </>
            ) : null}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Lo que dice">
                <Accion disabled={!l} onClick={() => l && void copiar(enTexto(l, lista, hoy), "resumen")}>{copiado === "resumen" ? "Copiado" : "Copiar"}</Accion>
                <Accion disabled={!limite} onClick={() => limite && descargarTexto(calendarioIcs([{ desde: limite, hasta: limite, titulo: "Vence el plazo de la carta" }], Number(limite.slice(0, 4))), "plazo-de-la-carta.ics")}>Al calendario</Accion>
            </LadoCabecera>
            {!l ? <p className="cl-nota">Aquí aparece hasta cuándo tienes, qué te piden, cuánto y qué pasa si no lo haces, con la frase de la carta donde lo dice.</p> : (
                <>
                    {manda ? (
                        <div className="md-cifra" role="status">
                            <p className="md-rotulo">{manda.plazo.clase === "fecha" && manda.plazo.cita ? "Tienes que ir el" : quedan < 0 ? "El plazo venció el" : "Tienes hasta el"}</p>
                            <p className="md-grande ca-fecha">{fechaLarga(limite!)}{manda.plazo.clase === "fecha" && manda.plazo.hora ? `, ${manda.plazo.hora}` : ""}</p>
                            <p className="md-ayuda">{quedan < 0 ? "" : quedan === 0 ? "Es hoy. " : quedan === 1 ? "Es mañana. " : `Quedan ${quedan.toLocaleString("es-CL")} días. `}{comoSeCuenta(manda)}<Leyes x={manda} /></p>
                            <Frase texto={l.texto} frase={manda.plazo.frase} dato={manda.plazo} />
                        </div>
                    ) : primero ? (
                        <div className="md-cifra" role="status">
                            <p className="md-rotulo">{pideFecha ? "Falta saber qué día te avisaron" : "La fecha depende de otro dato"}</p>
                            <p className="md-grande ca-fecha">{paraCuando(primero, hoy)}</p>
                            <Frase texto={l.texto} frase={primero.plazo.frase} dato={primero.plazo} />
                        </div>
                    ) : <p className="ca-sin" role="status"><b>{lista.length ? "No encontré un plazo para ti en este texto." : "No encontré un plazo en este texto."}</b> Puede haberlo igual: búscalo en la carta o pregúntale a quien la mandó.</p>}
                    {mios.length ? <Seccion titulo="Otros plazos"><ul className="ca-lista">{mios.map((x) => <UnPlazo key={x.plazo.de} l={l} x={x} hoy={hoy} />)}</ul></Seccion> : null}
                    {pedidos.length ? <Seccion titulo={primero ? "Qué más te piden" : "Qué te piden"}><ul className="ca-lista">{pedidos.map((f) => <li key={f.de}><Frase texto={l.texto} frase={f} /></li>)}</ul></Seccion> : null}
                    {l.montos.length ? <Seccion titulo="Cuánto"><dl className="cl-filas">{l.montos.map((m) => <div className="cl-fila" key={m.de}><dt>{m.de_que}</dt><dd>{cuanto(m)}{enPesos(m) ? <small>{enPesos(m)}</small> : null}</dd></div>)}</dl></Seccion> : null}
                    {l.siNo.length ? <Seccion titulo="Qué pasa si no"><ul className="ca-lista">{l.siNo.map((f) => <li key={f.de}><Frase texto={l.texto} frase={f} /></li>)}</ul></Seccion> : null}
                    {suyos.length ? <Seccion titulo="Plazos de quien la manda"><ul className="ca-lista">{suyos.map((x) => <UnPlazo key={x.plazo.de} l={l} x={x} hoy={hoy} />)}</ul></Seccion> : null}
                    {palabras.length ? <Seccion titulo="Palabras difíciles"><dl className="ca-palabras">{palabras.map((p) => <div key={p.termino}><dt>{p.termino}</dt><dd>{p.significa}</dd></div>)}</dl></Seccion> : null}
                    {l.contactos.length ? <Seccion titulo="Contacto que trae la carta"><ul className="ca-lista ca-contactos">{l.contactos.map((c) => <li key={c.de}>{c.valor}</li>)}</ul><p className="cl-nota">Antes de pagar o dar datos, compáralo con el del sitio oficial: hay cartas falsas.</p></Seccion> : null}
                </>
            )}
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Entender una carta" entrada={entrada} resultado={resultado} />;
}
