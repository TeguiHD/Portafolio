"use client";

import { useState } from "react";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { BOBINAS, conduce, senal, SENALES, TOPES, validarPrograma, type Contacto, type Entradas, type Memoria, type Peldano, type Programa, type Senal } from "./plc";

/** El programa del PLC como diagrama de contactos. Lo que conduce se ve más grueso; al elegir un contacto se puede cambiar. */
const NOMBRES: Record<Senal, string> = { Auto: "Automático", Bajo: "Nivel bajo", Alto: "Nivel alto", MuyBajo: "Casi vacío", Bomba: "Bomba", Valvula: "Válvula", M1: "Auxiliar 1", M2: "Auxiliar 2", M3: "Auxiliar 3" };
/** Dónde está un contacto: peldaño, rama (-1, los que van antes de las ramas) y lugar. */
interface Lugar { r: number; rama: number; c: number }
const lista = (p: Peldano, rama: number) => (rama < 0 ? (p.serie ??= []) : p.ramas[rama]);

export function Escalera({ programa, memoria, entradas, alCambiar }: { programa: Programa; memoria: Memoria; entradas: Entradas; alCambiar: (p: Programa) => void }) {
    const [elegido, setElegido] = useState<Lugar | null>(null);
    const [aviso, setAviso] = useState("");
    /** Un cambio solo se aplica si deja un programa válido: los topes y las ramas vacías se revisan en un solo lugar. */
    const cambiar = (f: (p: Programa) => void, despues: Lugar | null = elegido) => {
        const p = structuredClone(programa);
        f(p);
        if (!validarPrograma(p)) { setAviso(`No se puede: cada peldaño lleva entre 1 y ${TOPES.contactos} contactos en hasta ${TOPES.ramas} ramas, y el programa hasta ${TOPES.peldanos} peldaños.`); return; }
        setAviso(""); setElegido(despues); alCambiar(p);
    };
    const contacto = (c: Contacto, l: Lugar) => {
        const pasa = conduce(programa, entradas, memoria, c), es = elegido?.r === l.r && elegido.rama === l.rama && elegido.c === l.c;
        return (
            <button key={`${l.rama}-${l.c}`} type="button" className="hm-contacto" data-no={c.no || undefined} data-pasa={pasa || undefined} aria-pressed={es}
                aria-label={`${NOMBRES[c.de]}${c.no ? ", cerrado" : ""}: ${pasa ? "conduce" : "no conduce"}`} onClick={() => setElegido(es ? null : l)}>
                <span>{NOMBRES[c.de]}</span><i aria-hidden="true" />
            </button>
        );
    };
    const r = elegido && programa.peldanos[elegido.r], sel = r && (elegido.rama < 0 ? r.serie?.[elegido.c] : r.ramas[elegido.rama]?.[elegido.c]);
    return (
        <div className="hm-plc">
            <ol className="hm-escalera">
                {programa.peldanos.map((p, k) => (
                    <li key={k} className="hm-peldano" data-sale={memoria[p.bobina] || undefined}>
                        {p.serie?.map((c, i) => contacto(c, { r: k, rama: -1, c: i }))}
                        <div className="hm-ramas" data-varias={p.ramas.length > 1 || undefined}>{p.ramas.map((rama, j) => <div key={j}>{rama.map((c, i) => contacto(c, { r: k, rama: j, c: i }))}</div>)}</div>
                        {p.retardo ? <span className="hm-retardo">espera {p.retardo.toLocaleString("es-CL")} s</span> : null}
                        <span className="hm-bobina" data-pasa={senal(programa, entradas, memoria, p.bobina) || undefined}>{NOMBRES[p.bobina]}</span>
                    </li>
                ))}
            </ol>
            <p className="hm-aviso" role="status">{aviso}</p>
            {elegido && sel && r ? (
                <div className="hm-editor" role="group" aria-label={`Contacto ${NOMBRES[sel.de]} del peldaño ${elegido.r + 1}`}>
                    <label>Señal <select value={sel.de} onChange={(e) => cambiar((p) => { lista(p.peldanos[elegido.r], elegido.rama)[elegido.c].de = e.target.value as Senal; })}>{SENALES.map((s) => <option key={s} value={s}>{NOMBRES[s]}</option>)}</select></label>
                    <label><input type="checkbox" checked={!!sel.no} onChange={(e) => cambiar((p) => { lista(p.peldanos[elegido.r], elegido.rama)[elegido.c].no = e.target.checked; })} /> Normalmente cerrado: conduce cuando la señal está apagada</label>
                    <label>Sale por <select value={r.bobina} onChange={(e) => cambiar((p) => { p.peldanos[elegido.r].bobina = e.target.value as Peldano["bobina"]; })}>{BOBINAS.map((b) => <option key={b} value={b}>{NOMBRES[b]}</option>)}</select></label>
                    <label>Retardo <CampoNumero decimales={1} placeholder="0" valor={r.retardo ?? null} alCambiar={(n) => cambiar((p) => { p.peldanos[elegido.r].retardo = n === null ? undefined : Math.min(n, TOPES.retardo); })} /> segundos</label>
                    <div className="hm-botones">
                        <button type="button" className="boton linea chico" onClick={() => cambiar((p) => { lista(p.peldanos[elegido.r], elegido.rama).splice(elegido.c + 1, 0, { de: "M1" }); }, { ...elegido, c: elegido.c + 1 })}>Agregar en serie</button>
                        <button type="button" className="boton linea chico" onClick={() => cambiar((p) => { p.peldanos[elegido.r].ramas.push([{ de: "M1" }]); }, { r: elegido.r, rama: r.ramas.length, c: 0 })}>Agregar en paralelo</button>
                        <button type="button" className="boton linea chico" onClick={() => cambiar((p) => { const q = p.peldanos[elegido.r], l = lista(q, elegido.rama); l.splice(elegido.c, 1); if (!l.length && elegido.rama >= 0) q.ramas.splice(elegido.rama, 1); }, null)}>Quitar el contacto</button>
                        <button type="button" className="boton linea chico" disabled={!elegido.r} onClick={() => cambiar((p) => { p.peldanos.splice(elegido.r - 1, 0, p.peldanos.splice(elegido.r, 1)[0]); }, { ...elegido, r: elegido.r - 1 })}>Subir el peldaño</button>
                        <button type="button" className="boton linea chico" onClick={() => cambiar((p) => { p.peldanos.splice(elegido.r, 1); }, null)}>Quitar el peldaño</button>
                    </div>
                </div>
            ) : <p className="hm-nota">Toca un contacto para cambiarlo, agregar otro al lado o en paralelo, o ponerle un retardo a la salida.</p>}
            <button type="button" className="boton linea chico" onClick={() => cambiar((p) => { p.peldanos.push({ bobina: "M1", ramas: [[{ de: "Auto" }]] }); }, { r: programa.peldanos.length, rama: 0, c: 0 })}>Agregar un peldaño</button>
        </div>
    );
}
