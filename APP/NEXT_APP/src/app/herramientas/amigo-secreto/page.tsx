"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Copy, X } from "lucide-react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { useCopiar } from "@/lib/tools/copiar";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Campo, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { enlaceDeFragmento, enlaceWhatsApp, mensajeDeInvitacion } from "@/lib/amigo-secreto/enlaces";
import { LIMITES, limpiarTexto, sumarDias, validarGrupo, type CampoGrupo } from "@/lib/amigo-secreto/validar";
import "@/components/tools/chile/chile.css";

/** Con lo que abre la página. No se guarda nada hasta apretar «Sortear». */
const EJEMPLO_AMIGO: { nombre: string; monto: number | null; nombres: string } = {
    nombre: "Amigo secreto de la oficina",
    monto: 10000,
    nombres: "Ana\nBenjamín\nCarla\nDiego\nElisa",
};

interface Creado { nombre: string; grupo: string; organizador: string; participantes: { nombre: string; fragmento: string }[] }
interface Fallo { campo: CampoGrupo | null; texto: string }

const hoyEnChile = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
/** El próximo 24 de diciembre: la fecha con que parte el formulario. */
function proximaNavidad(hoy: string): string {
    const anio = Number(hoy.slice(0, 4));
    return hoy <= `${anio}-12-24` ? `${anio}-12-24` : `${anio + 1}-12-24`;
}
const enPalabras = (lista: string[]) => new Intl.ListFormat("es", { style: "long", type: "conjunction" }).format(lista);
const sinSuscripcion = () => () => {};

export default function AmigoSecretoPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("amigo-secreto");
    // La página se guarda en Cloudflare igual para todos: lo que depende del día o del sitio se calcula recién en el navegador.
    const montado = useSyncExternalStore(sinSuscripcion, () => true, () => false);
    const hoy = montado ? hoyEnChile() : "";
    const [nombre, setNombre] = useState(EJEMPLO_AMIGO.nombre);
    const [fechaElegida, setFechaElegida] = useState<string | null>(null);
    // Quien ya estaba escribiendo la fecha cuando la página despertó sigue tranquilo: ni el 24 de diciembre ni los topes entran hasta que salga del campo.
    const [aMedias, setAMedias] = useState(() => typeof document !== "undefined" && document.activeElement?.id === "amigo-fecha");
    const [monto, setMonto] = useState<number | null>(EJEMPLO_AMIGO.monto);
    const [texto, setTexto] = useState(EJEMPLO_AMIGO.nombres);
    const [parejas, setParejas] = useState<[string, string][]>([]);
    const [primera, setPrimera] = useState("");
    const [segunda, setSegunda] = useState("");
    const [fallo, setFallo] = useState<Fallo | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [creado, setCreado] = useState<Creado | null>(null);
    const { copiado, fallo: sinCopiar, copiar } = useCopiar(2000);
    // En el celular los enlaces quedan debajo del formulario: al sortear, el foco va a ellos (y con él la pantalla y el lector).
    const listo = useRef<HTMLParagraphElement>(null);
    const grupoCreado = creado?.grupo;
    useEffect(() => { if (grupoCreado) listo.current?.focus(); }, [grupoCreado]);

    const fecha = fechaElegida ?? (hoy && !aMedias ? proximaNavidad(hoy) : "");
    const nombres = texto.split("\n").map((n) => limpiarTexto(n, 1000)).filter(Boolean);
    // Las parejas se guardan por nombre: si alguien sale de la lista, su pareja deja de contar.
    const vigentes = parejas.filter(([a, b]) => nombres.includes(a) && nombres.includes(b));
    const puedeAgregar = primera !== "" && segunda !== "" && primera !== segunda
        && !vigentes.some(([a, b]) => (a === primera && b === segunda) || (a === segunda && b === primera));

    const alEditar = () => setFallo(null);
    const invalido = (campo: CampoGrupo) => (fallo?.campo === campo ? { "aria-invalid": true as const, "aria-describedby": "amigo-error" } : {});

    function borrar() {
        setNombre(""); setFechaElegida(""); setMonto(null); setTexto(""); setParejas([]); setPrimera(""); setSegunda(""); setFallo(null);
    }
    function volverAlEjemplo() {
        setNombre(EJEMPLO_AMIGO.nombre); setFechaElegida(null); setMonto(EJEMPLO_AMIGO.monto); setTexto(EJEMPLO_AMIGO.nombres);
        setParejas([]); setPrimera(""); setSegunda(""); setFallo(null);
    }
    function agregarPareja() {
        if (!puedeAgregar) return;
        setParejas([...vigentes, [primera, segunda]]);
        setPrimera(""); setSegunda(""); setFallo(null);
    }

    async function sortear() {
        const exclusiones = vigentes.map(([a, b]) => [nombres.indexOf(a), nombres.indexOf(b)]);
        const revisado = validarGrupo({ nombre, fecha, monto, nombres, exclusiones }, hoy);
        if (!revisado.ok) { setFallo({ campo: revisado.campo, texto: revisado.error }); return; }
        setFallo(null);
        setEnviando(true);
        try {
            const r = await fetch("/api/amigo-secreto/grupos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(revisado.grupo) });
            const cuerpo = (await r.json().catch(() => null)) as (Omit<Creado, "nombre"> & { error?: string; campo?: CampoGrupo }) | null;
            if (r.status === 201 && cuerpo) setCreado({ nombre: revisado.grupo.nombre, grupo: cuerpo.grupo, organizador: cuerpo.organizador, participantes: cuerpo.participantes });
            else setFallo({ campo: cuerpo?.campo ?? null, texto: cuerpo?.error ?? "No se pudo sortear. Prueba de nuevo en un momento." });
        } catch {
            setFallo({ campo: null, texto: "No se pudo sortear. Revisa tu conexión y prueba de nuevo." });
        } finally {
            setEnviando(false);
        }
    }

    if (isLoading) return <div role="status" className="p-8 text-sm text-slate-400">Cargando…</div>;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Amigo secreto"} />;

    const origen = montado ? window.location.origin : "";

    const entrada = (
        <>
            <LadoCabecera titulo="Tu grupo">
                <Accion icono={<X />} onClick={borrar}>Borrar</Accion>
                <Accion onClick={volverAlEjemplo}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <Campo etiqueta="Nombre del grupo" htmlFor="amigo-nombre">
                <input id="amigo-nombre" type="text" className="cl-entrada" maxLength={LIMITES.grupo} value={nombre}
                    onChange={(e) => { setNombre(e.target.value); alEditar(); }} {...invalido("nombre")} />
            </Campo>
            <div className="md-par">
                <Campo etiqueta="Fecha del intercambio" htmlFor="amigo-fecha">
                    <input id="amigo-fecha" type="date" className="cl-entrada" min={hoy && !aMedias ? hoy : undefined} max={hoy && !aMedias ? sumarDias(hoy, LIMITES.diasFecha) : undefined}
                        onBlur={(e) => { if (!e.target.validity.badInput) setAMedias(false); }} value={fecha} onChange={(e) => { setFechaElegida(e.target.value); alEditar(); }} {...invalido("fecha")} />
                </Campo>
                <Campo etiqueta="Monto sugerido" ayuda="opcional" htmlFor="amigo-monto">
                    <CampoNumero id="amigo-monto" className="cl-entrada" valor={monto} alCambiar={(n) => { setMonto(n); alEditar(); }} {...invalido("monto")} />
                </Campo>
            </div>
            <Campo etiqueta="Personas" ayuda={`una por línea, de ${LIMITES.minimo} a ${LIMITES.maximo}`} htmlFor="amigo-nombres">
                <textarea id="amigo-nombres" className="md-texto md-medio md-prosa" spellCheck={false} autoCapitalize="words" value={texto}
                    onChange={(e) => { setTexto(e.target.value); alEditar(); }} {...invalido("nombres")} />
            </Campo>
            <details className="md-desplegable">
                <summary>Personas que no se pueden tocar</summary>
                <p className="cl-nota">Por ejemplo, una pareja que ya se hace regalo. Ninguna de las dos le regalará a la otra.</p>
                <div className="md-no-tocan">
                    <label className="sr-solo" htmlFor="amigo-excl-a">Primera persona</label>
                    <select id="amigo-excl-a" className="cl-entrada" value={primera} onChange={(e) => setPrimera(e.target.value)} {...invalido("exclusiones")}>
                        <option value="">Elige a alguien</option>
                        {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <span>y</span>
                    <label className="sr-solo" htmlFor="amigo-excl-b">Segunda persona</label>
                    <select id="amigo-excl-b" className="cl-entrada" value={segunda} onChange={(e) => setSegunda(e.target.value)}>
                        <option value="">Elige a alguien</option>
                        {nombres.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <Accion disabled={!puedeAgregar} onClick={agregarPareja}>Agregar</Accion>
                </div>
                {vigentes.length > 0 ? (
                    <ul className="md-enlaces" aria-label="Parejas que no se tocan">
                        {vigentes.map(([a, b]) => (
                            <li key={`${a}\n${b}`}>
                                <span>{a} y {b}</span>
                                <Accion aria-label={`Quitar a ${a} y ${b}`} onClick={() => { setParejas(vigentes.filter(([x, y]) => x !== a || y !== b)); alEditar(); }}>Quitar</Accion>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </details>
            <div className="md-acciones">
                <Accion principal disabled={enviando} onClick={() => { void sortear(); }}>{enviando ? "Sorteando…" : "Sortear"}</Accion>
            </div>
            <p id="amigo-error" role="alert" className="cl-estado cl-mal">{fallo?.texto ?? ""}</p>
        </>
    );

    const resultado = (
        <>
            {creado ? (
                <>
                    <LadoCabecera titulo="Los enlaces">
                        <Accion icono={copiado === "todos" ? <Check /> : <Copy />}
                            onClick={() => { void copiar(creado.participantes.map((p) => `${p.nombre}: ${enlaceDeFragmento(origen, p.fragmento)}`).join("\n"), "todos"); }}>Copiar todos</Accion>
                    </LadoCabecera>
                    <p ref={listo} tabIndex={-1} className="cl-nota md-llegada">Manda a cada persona el suyo. Quien abre un enlace ve a quién le regala esa persona: no abras los ajenos.</p>
                    <ul className="md-enlaces" aria-label="Un enlace por persona">
                        {creado.participantes.map((p, i) => {
                            const url = enlaceDeFragmento(origen, p.fragmento);
                            return (
                                <li key={p.fragmento}>
                                    <span>{p.nombre}</span>
                                    <a className="md-accion" href={enlaceWhatsApp(mensajeDeInvitacion(p.nombre, creado.nombre, url))} target="_blank" rel="noopener noreferrer"
                                        aria-label={`Enviar por WhatsApp el enlace de ${p.nombre}`}>Enviar por WhatsApp</a>
                                    <Accion icono={copiado === `p${i}` ? <Check /> : <Copy />} aria-label={`Copiar el enlace de ${p.nombre}`} onClick={() => { void copiar(url, `p${i}`); }}>Copiar</Accion>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="md-seccion">
                        <h3>Tu enlace de organizador</h3>
                        <p className="cl-nota">Guárdalo: es la única forma de volver a esta lista. Con él ves quién ya abrió su enlace y puedes borrar el grupo. No muestra el sorteo.</p>
                        <div className="md-acciones">
                            <Accion icono={copiado === "organizador" ? <Check /> : <Copy />} onClick={() => { void copiar(enlaceDeFragmento(origen, creado.organizador), "organizador"); }}>Copiar mi enlace</Accion>
                            <Link className="md-accion" data-principal href={`/amigo-secreto/${creado.grupo}`}>Ir al grupo</Link>
                            <Accion onClick={() => setCreado(null)}>Crear otro grupo</Accion>
                        </div>
                    </div>
                    <p role="status" className="cl-estado">{copiado ? "Copiado al portapapeles." : sinCopiar ? "No se pudo copiar. Mantén presionado «Enviar por WhatsApp» y copia el enlace desde ahí." : ""}</p>
                </>
            ) : (
                <>
                    <LadoCabecera titulo="Lo que va a pasar" />
                    <ol className="md-avisos">
                        <li>El servidor sortea. Nadie se regala a sí mismo y nadie ve el resultado completo, tampoco tú.</li>
                        <li>Recibes un enlace por persona, listo para mandarlo por WhatsApp.</li>
                        <li>Cada persona abre el suyo, ve a quién le regala y deja sus deseos.</li>
                    </ol>
                    <p className="cl-nota">{nombres.length >= LIMITES.minimo ? `Entran al sorteo ${enPalabras(nombres)}.` : `Escribe al menos ${LIMITES.minimo} personas.`}</p>
                    <p className="cl-nota">El grupo y todo lo suyo se borran solos {LIMITES.diasBorrado} días después del intercambio.</p>
                </>
            )}
            <Estado partes={[
                dondeSeProcesa("amigo-secreto"),
                `${nombres.length} ${nombres.length === 1 ? "persona" : "personas"}`,
                vigentes.length > 0 ? `${vigentes.length} ${vigentes.length === 1 ? "pareja que no se toca" : "parejas que no se tocan"}` : null,
            ]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main">
                <ToolPageHeader slug="amigo-secreto" conDonde={false} />
                <MesaDos etiqueta="Amigo secreto" entrada={entrada} resultado={resultado} />
                <div className="md-debajo">
                    <h2>Cómo se cuida el secreto</h2>
                    <p>El sorteo se hace en el servidor y se guarda solo a quién le regala cada persona. Ni quien organiza ni el panel del sitio tienen una pantalla que lo muestre.</p>
                    <p>Si alguien abre un enlace que no es suyo, su dueño lo sabrá: al entrar verá que su enlace también se abrió desde otro navegador, y cuándo.</p>
                    <p>El grupo se borra solo {LIMITES.diasBorrado} días después de la fecha del intercambio. Quien organiza puede borrarlo antes.</p>
                </div>
            </main>
        </div>
    );
}
