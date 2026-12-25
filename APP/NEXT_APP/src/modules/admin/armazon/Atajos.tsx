"use client";

import { Keyboard, X } from "lucide-react";
import type { Destino } from "./navegacion";

const Teclas = ({ de }: { de: string[] }) => <span className="ad-teclas">{de.map((t, i) => <kbd key={i}>{t}</kbd>)}</span>;

/** La hoja de atajos (tecla ?). Los de una tecla se pueden apagar: a quien dicta o usa otro teclado le estorban. */
export function Atajos({ refDialogo, buscar, anotar, destinos, activos, alCambiar }: { refDialogo: React.RefObject<HTMLDialogElement | null>; buscar: string; anotar: boolean; destinos: Destino[]; activos: boolean; alCambiar: (v: boolean) => void }) {
    return (
        <dialog ref={refDialogo} className="ad-dialogo ad-atajos" aria-labelledby="ad-atajos-t" {...{ closedby: "any" }}>
            <header>
                <h2 id="ad-atajos-t"><Keyboard size={18} aria-hidden="true" />Atajos de teclado</h2>
                <button type="button" className="ad-icono" onClick={() => refDialogo.current?.close()} aria-label="Cerrar"><X size={18} aria-hidden="true" /></button>
            </header>
            <div className="ad-atajos-cuerpo">
                <dl>
                    <div><dt>Buscar o hacer algo</dt><dd><Teclas de={[buscar]} />{activos ? <> o <Teclas de={["/"]} /></> : null}</dd></div>
                    {activos && anotar ? <div><dt>Anotar algo</dt><dd><Teclas de={["N"]} /></dd></div> : null}
                    {activos ? <div><dt>Ver esta ayuda</dt><dd><Teclas de={["?"]} /></dd></div> : null}
                </dl>
                {activos ? <>
                    <h3>Ir a una sección: G y después su letra</h3>
                    <dl className="ad-atajos-ir">{destinos.filter((d) => d.tecla).map((d) => <div key={d.href}><dt>{d.nombre}</dt><dd><Teclas de={["G", d.tecla!.toUpperCase()]} /></dd></div>)}</dl>
                </> : null}
                <label className="ad-interruptor"><input type="checkbox" checked={activos} onChange={(e) => alCambiar(e.target.checked)} />Usar atajos de una sola tecla</label>
            </div>
        </dialog>
    );
}
