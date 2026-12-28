"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Accion, Campo, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { PedirClave } from "@/components/tools/documentos/abrir";
import { useLeerArchivos } from "@/components/tools/documentos/useLeerArchivos";
import { ZonaArchivos } from "@/components/tools/documentos/ZonaArchivos";
import { useToolTracking } from "@/hooks/useDebounce";
import { aTexto, deTexto, paraAnki } from "@/lib/repaso/archivo";
import { calendario, cola, diaLocal, type Tarjeta } from "@/lib/repaso/calendario";
import { APUNTES_DE_EJEMPLO } from "@/lib/repaso/ejemplo";
import { cuidar, type Mazo } from "@/lib/repaso/mazo";
import { deLoMarcado, preguntas, type Pregunta } from "@/lib/repaso/preguntas";
import { descargarTexto } from "@/lib/tools/descargar";
import { sinMovimiento } from "@/lib/movimiento";
import { Preguntas } from "./Preguntas";
import { Sesion } from "./Sesion";
import { useMazos } from "./useMazos";
import "@/components/tools/chile/chile.css";
import "@/components/tools/documentos/documentos.css";
import "./repaso.css";

const SLUG = "repasar-apuntes", MAXIMO = 200_000, CUANTAS = 40;
/** El nombre que se propone: el primer renglón corto de los apuntes, que casi siempre es el título. */
const titulo = (t: string) => { const l = t.trim().split("\n")[0]?.trim() ?? ""; return l && l.length <= 60 && !/[.:;]$/.test(l) ? l : ""; };
const nombreDeArchivo = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "apuntes";

export function RepasarApuntes() {
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false }), { mazos, tarjetas, mal, poner, sacar, borrar } = useMazos();
    const { leer, soltar, vista, texto, setTexto, avance, dicho, espera } = useLeerArchivos((type) => trackImmediate("process", { type }));
    const [agregando, setAgregando] = useState(false), [elegido, setElegido] = useState<string | null>(null), [seguro, setSeguro] = useState(false), [aviso, setAviso] = useState(""), [falta, setFalta] = useState(false);
    const [nombre, setNombre] = useState<string | null>(null), [prueba, setPrueba] = useState(""), [cambios, setCambios] = useState<Record<string, { de: number; a: number } | null>>({}), [mias, setMias] = useState<Pregunta[]>([]);
    const area = useRef<HTMLTextAreaElement>(null), abrir = useRef<HTMLInputElement>(null), mesa = useRef<HTMLDivElement>(null), [guardando, setGuardando] = useState(false);

    const escrito = useDeferredValue(texto), halladas = useMemo(() => (escrito.trim().length > 60 ? preguntas(escrito.slice(0, MAXIMO), CUANTAS) : []), [escrito]);
    const lista = useMemo(() => { const propias = new Set(mias.map((p) => p.frase)); return [...mias, ...halladas.filter((p) => !propias.has(p.frase))].flatMap((p) => (cambios[p.frase] === null ? [] : [{ ...p, ...cambios[p.frase] }])); }, [halladas, mias, cambios]);
    const porMazo = useMemo(() => { const m = new Map<string, Tarjeta[]>(); for (const t of tarjetas) (m.get(t.mazo) ?? m.set(t.mazo, []).get(t.mazo)!).push(t); return m; }, [tarjetas]);
    const [entro] = useState(() => new Date()), tocan = (m: Mazo) => cola(porMazo.get(m.id) ?? [], entro).length;
    const nuevo = agregando || !mazos?.length, mazo = mazos?.find((m) => m.id === elegido) ?? mazos?.toSorted((x, y) => tocan(y) - tocan(x))[0] ?? null, suyas = mazo ? porMazo.get(mazo.id) ?? [] : [];

    const limpiar = () => { soltar(); setNombre(null); setPrueba(""); setCambios({}); setMias([]); };
    const guardarMazo = async () => {
        if (!lista.length || guardando) return; setGuardando(true);
        try {
            const c = await calendario(), now = new Date(), m: Mazo = { id: crypto.randomUUID(), nombre: (nombre ?? titulo(texto)).trim().slice(0, 80) || "Mis apuntes", creado: now.getTime(), ...(prueba ? { prueba } : {}) };
            poner([m], lista.map((p, orden) => ({ id: crypto.randomUUID(), mazo: m.id, orden, frase: p.frase, de: p.de, a: p.a, cuando: c.newCard({ now }) })));
            cuidar(); limpiar(); setAgregando(false); setElegido(m.id); setAviso(""); requestAnimationFrame(() => mesa.current?.scrollIntoView({ block: "start", behavior: sinMovimiento() ? "auto" : "smooth" })); trackImmediate("process", { type: "mazo" });
        } catch { setAviso("No se pudo bajar el calendario. Revisa tu conexión y prueba de nuevo."); } finally { setGuardando(false); }
    };
    const marcar = () => {
        const e = area.current; if (!e) return; const p = deLoMarcado(texto, e.selectionStart, e.selectionEnd);
        if (!p) { setFalta(true); return; }
        setMias((l) => [p, ...l.filter((x) => x.frase !== p.frase)]); setCambios((x) => { const y = { ...x }; delete y[p.frase]; return y; }); setFalta(false);
    };
    const abrirCopia = async (f: File | undefined) => {
        if (!f) return; const d = f.size < 30_000_000 ? deTexto(await f.text()) : null;
        if (!d) { setAviso("Ese archivo no es una copia de tus mazos."); return; }
        poner(d.mazos, d.tarjetas); setAgregando(false); setAviso(d.mazos.length === 1 ? "Se abrió 1 mazo." : `Se abrieron ${d.mazos.length} mazos.`);
    };

    const entrada = nuevo ? (
        <>
            <LadoCabecera titulo="Tus apuntes">
                {mazos?.length ? <Accion onClick={() => { limpiar(); setAgregando(false); }}>Volver</Accion> : null}
                {texto ? <Accion onClick={limpiar}>Borrar</Accion> : <Accion onClick={() => setTexto(APUNTES_DE_EJEMPLO)}>Probar con un ejemplo</Accion>}
            </LadoCabecera>
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["imagen", "pdf"]} varios chica={!!texto || !!vista} titulo={texto || vista ? "Leer otra foto o PDF" : "Elegir fotos o un PDF"} alRecibir={(r) => void leer(r)} />}
            {avance ? <progress className="do-avance" value={avance.v || undefined} max={1} aria-label={avance.que} /> : null}
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance ? avance.que : dicho.texto}</p>
            <Campo htmlFor="re-texto" etiqueta={vista ? "Lo que se leyó" : "O pega el texto"} ayuda={vista ? "corrige lo que haya quedado mal" : undefined}>
                <textarea ref={area} id="re-texto" className="md-texto re-texto" value={texto} lang="es" spellCheck={false} maxLength={MAXIMO} onChange={(e) => setTexto(e.target.value)} />
            </Campo>
            {texto ? <button type="button" className="cl-boton" onClick={marcar}>Preguntar por lo que marqué</button> : null}
            {falta ? <p className="cl-estado cl-mal" role="alert">Primero marca una o más palabras de una frase, y después toca el botón.</p> : null}
        </>
    ) : (
        <>
            <LadoCabecera titulo="Tus mazos"><Accion principal onClick={() => { setAgregando(true); setSeguro(false); setAviso(""); }}>Agregar apuntes</Accion></LadoCabecera>
            <ul className="re-mazos">
                {mazos!.map((m) => { const n = tocan(m); return <li key={m.id}><button type="button" aria-pressed={m.id === mazo?.id} onClick={() => { setElegido(m.id); setSeguro(false); }}><span>{m.nombre}</span><small>{n ? `${n} para hoy` : "Al día"}</small></button></li>; })}
            </ul>
            <div className="re-botones">
                <button type="button" className="cl-boton" onClick={() => descargarTexto(aTexto({ mazos: mazos!, tarjetas }), `mis-mazos-${diaLocal(new Date())}.json`)}>Guardar una copia</button>
                <button type="button" className="cl-boton" onClick={() => abrir.current?.click()}>Abrir una copia</button>
            </div>
            <p className="cl-nota">Los mazos quedan solo en este navegador. Si borras sus datos se pierden: guarda una copia de vez en cuando.</p>
        </>
    );
    const resultado = nuevo ? (
        <>
            <LadoCabecera titulo={lista.length ? (lista.length === 1 ? "1 pregunta" : `${lista.length} preguntas`) : "Las preguntas"}><Accion principal disabled={!lista.length || guardando} onClick={() => void guardarMazo()}>Guardar y repasar</Accion></LadoCabecera>
            {lista.length ? (
                <>
                    <div className="re-datos">
                        <Campo htmlFor="re-nombre" etiqueta="Nombre"><input id="re-nombre" className="cl-entrada cl-chica" value={nombre ?? titulo(texto)} placeholder="Mis apuntes" maxLength={80} autoComplete="off" onChange={(e) => setNombre(e.target.value)} /></Campo>
                        <Campo htmlFor="re-prueba" etiqueta="Día de la prueba" ayuda="si tienes"><input id="re-prueba" type="date" className="cl-entrada cl-chica" value={prueba} min={diaLocal(entro)} onChange={(e) => setPrueba(e.target.value)} /></Campo>
                    </div>
                    <Preguntas lista={lista} alCambiar={(p, h) => setCambios((x) => ({ ...x, [p.frase]: h }))} alQuitar={(p) => setCambios((x) => ({ ...x, [p.frase]: null }))} />
                </>
            ) : <p className="cl-nota">{escrito.trim().length > 60 ? "No encontré frases que sirvan solas. Marca en tus apuntes lo que quieras que te pregunte." : "Aquí salen frases de tus apuntes con lo importante tapado. Botas las que no sirvan y repasas las demás cuando estés a punto de olvidarlas."}</p>}
            <p className="cl-estado" role="status">{aviso}</p>
            <Estado partes={[dondeSeProcesa(SLUG)]} />
        </>
    ) : (
        <>
            <LadoCabecera titulo={mazo!.nombre}>
                <Accion onClick={() => descargarTexto(paraAnki(mazo!, suyas), `${nombreDeArchivo(mazo!.nombre)}-anki.txt`)} disabled={!suyas.length}>Llevar a Anki</Accion>
                <Accion onClick={() => { if (seguro) { borrar(mazo!.id); setElegido(null); } setSeguro(!seguro); }} onBlur={() => setSeguro(false)}>{seguro ? "Sí, borrar el mazo" : "Borrar"}</Accion>
            </LadoCabecera>
            <Sesion key={mazo!.id} mazo={mazo!} tarjetas={suyas} alResponder={(t) => poner([], [t])} alQuitar={sacar} />
            <p className="cl-estado" role="status">{mal ? "Este navegador no dejó guardar: guarda una copia antes de cerrar." : aviso}</p>
            <Estado partes={[suyas.length === 1 ? "1 tarjeta" : `${suyas.length} tarjetas`, dondeSeProcesa(SLUG)]} />
        </>
    );
    return (
        <>
            <input ref={abrir} type="file" accept="application/json,.json" hidden aria-label="Abrir una copia de tus mazos" onChange={(e) => { void abrirCopia(e.target.files?.[0]); e.target.value = ""; }} />
            <div ref={mesa} className="re-mesa"><MesaDos etiqueta="Repasar apuntes" entrada={entrada} resultado={resultado} resultadoPrimero={!nuevo} /></div>
        </>
    );
}
