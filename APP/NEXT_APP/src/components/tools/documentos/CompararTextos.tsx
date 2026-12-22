"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Accion, Estado, LadoCabecera } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { comparar, resumirIguales } from "@/lib/tools/comparar";
import { cuantas } from "./abrir";

const SLUG = "comparar-textos", TOPE = 1_000_000;
const EJEMPLO = [
    "Contrato de arriendo\n\nLa renta mensual es de $480.000.\nSe paga los primeros cinco días de cada mes.\nEl plazo es de un año.\n\nLos gastos comunes los paga el arrendatario.\nNo se permiten mascotas.",
    "Contrato de arriendo\n\nLa renta mensual es de $520.000, reajustable cada seis meses.\nSe paga los primeros cinco días de cada mes.\nEl plazo es de un año, renovable.\n\nLos gastos comunes los paga el arrendatario.\nSe permite una mascota.\nEl mes de garantía se devuelve en 30 días.",
] as const;

export function CompararTextos() {
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [a, setA] = useState<string>(EJEMPLO[0]), [b, setB] = useState<string>(EJEMPLO[1]), [espacios, setEspacios] = useState(false), [mayus, setMayus] = useState(false), [todo, setTodo] = useState(false), [aviso, setAviso] = useState("");
    const da = useDeferredValue(a), db = useDeferredValue(b), archivo = useRef<HTMLInputElement>(null), lado = useRef<"a" | "b">("a");
    const r = useMemo(() => comparar(da, db, { ignorarEspacios: espacios, ignorarMayusculas: mayus }), [da, db, espacios, mayus]);
    const filas = useMemo(() => (r ? (todo ? r.lineas : resumirIguales(r.lineas)) : []), [r, todo]);
    const abrir = async (f: File | undefined) => {
        if (!f) return;
        const t = f.size > TOPE ? null : await f.text();
        if (t === null || t.includes("\0")) return setAviso(t === null ? "Ese archivo es muy grande: hasta 1 MB." : "Ese archivo no es de texto. Para un PDF, saca primero su texto con «Imagen a texto».");
        setAviso(""); (lado.current === "a" ? setA : setB)(t);
    };
    const copiarParche = async () => { const { createTwoFilesPatch } = await import("diff"); await copiar(createTwoFilesPatch("antes", "despues", a, b), "parche"); };
    const campo = (cual: "a" | "b", titulo: string, v: string, poner: (t: string) => void) => (
        <div>
            <LadoCabecera titulo={titulo}><Accion onClick={() => { lado.current = cual; archivo.current?.click(); }}>Abrir archivo</Accion><Accion disabled={!v} onClick={() => poner("")}>Borrar</Accion></LadoCabecera>
            <textarea className="md-texto" aria-label={titulo} value={v} spellCheck={false} maxLength={TOPE} onChange={(e) => poner(e.target.value)} />
        </div>
    );
    return (
        <section className="md do-textos-mesa" aria-label="Comparar textos">
            <div className="md-lado">
                <input ref={archivo} type="file" name="texto" className="sr-only" tabIndex={-1} aria-label="Elegir un archivo de texto" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ""; }} />
                <div className="do-textos">{campo("a", "Antes", a, setA)}{campo("b", "Después", b, setB)}</div>
                <p className="cl-estado cl-mal" role="status">{aviso}</p>
                <div className="md-fila-acciones"><Interruptor activo={espacios} alCambiar={setEspacios}>Ignorar espacios</Interruptor><Interruptor activo={mayus} alCambiar={setMayus}>Ignorar mayúsculas</Interruptor><Accion onClick={() => { setA(b); setB(a); }}>Dar vuelta</Accion></div>
            </div>
            <div className="md-lado">
                <LadoCabecera titulo={!r ? "Son demasiado distintos para compararlos aquí" : !r.mas && !r.menos ? "Son iguales" : `${cuantas(r.mas, "línea nueva", "líneas nuevas")} y ${cuantas(r.menos, "quitada", "quitadas")}`}>
                    <Accion aria-pressed={todo} onClick={() => setTodo(!todo)}>{todo ? "Solo los cambios" : "Ver todo"}</Accion>
                    <Accion disabled={!r || (!r.mas && !r.menos)} onClick={() => void copiarParche()}>{copiado === "parche" ? "Copiado" : "Copiar como parche"}</Accion>
                </LadoCabecera>
                {r && (r.mas || r.menos || todo) ? (
                    <ol className="do-dif" tabIndex={0} aria-label="Diferencias">
                        {filas.map((f, i) => "salto" in f ? <li key={i} data-tipo="salto">{cuantas(f.salto, "línea igual", "líneas iguales")}</li> : (
                            <li key={i} data-tipo={f.tipo}>
                                <i aria-hidden="true">{f.b ?? f.a}</i><b><span className="sr-only">{f.tipo === "mas" ? "Nueva: " : f.tipo === "menos" ? "Quitada: " : ""}</span><span aria-hidden="true">{f.tipo === "mas" ? "+" : f.tipo === "menos" ? "−" : ""}</span></b>
                                <span>{f.trozos.map((t, k) => !t.cambia ? t.texto : f.tipo === "mas" ? <ins key={k}>{t.texto}</ins> : <del key={k}>{t.texto}</del>)}</span>
                            </li>
                        ))}
                    </ol>
                ) : null}
                <Estado partes={[dondeSeProcesa(SLUG)]} />
            </div>
        </section>
    );
}
