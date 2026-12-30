"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Motivo, Otra, Punto } from "../fotos/paquete";
import type { Par } from "./Comparador";

type Modulo = typeof import("./Comparador");
type Cual = Otra["cual"];
type Estado = { que: "espera" | "busca" | "falla" | "lleno" } | { que: "nada"; motivo: Motivo } | { que: "listas"; par: Par; con: Modulo; /** Buscando otra fecha para esa. */ otra?: Cual; dice?: string };
const NADA: Record<Motivo, string> = {
    nubes: "No hay dos fotos despejadas de este lugar.",
    "sin-fotos": "El satélite no tiene fotos de este punto. Prueba con otro cercano.",
    blanco: "Aquí la nieve o la sal salen tan blancas que no se ve nada más. Prueba con otro punto cercano.",
};
const LLENO = "Hay muchas personas pidiendo fotos. Prueba en un minuto.", FALLA = "No se pudieron traer las fotos.", OTRA = { antes: "Otra foto de antes", despues: "Otra foto de ahora" } as const;

/** Las dos fotos del lugar, con lo que cambió marcado encima. Se piden solo al apretar el botón, que deja su lugar al cuadro. */
export function Fotos({ en, nombre, suya }: { en: Punto; nombre: string; /** Es la ubicación de la persona. */ suya: boolean }) {
    const [e, setE] = useState<Estado>({ que: "espera" }), cuadro = useRef<HTMLDivElement>(null), corte = useRef<AbortController | null>(null), vistas = useRef<Record<Cual, string[]>>({ antes: [], despues: [] });
    useEffect(() => () => corte.current?.abort(), []);
    const pide = async (cual?: Cual) => {
        const c = new AbortController(), ya = e.que === "listas" ? e : null; corte.current?.abort(); corte.current = c;
        // El botón desaparece al apretarlo: el foco queda en el cuadro y no se pierde.
        if (ya && cual) setE({ ...ya, otra: cual, dice: "" }); else { flushSync(() => setE({ que: "busca" })); cuadro.current?.focus({ preventScroll: true }); }
        const otra = ya && cual ? { cual, queda: ya.par[cual === "antes" ? "despues" : "antes"].fecha, sin: vistas.current[cual] } : undefined, sigue = () => corte.current === c;
        let con: Modulo | undefined;
        try {
            con = await import("./Comparador"); const x = await con.traeFotos(en, c, otra); if (!sigue()) return;
            if (typeof x === "string") { setE(ya ? { ...ya, otra: undefined, dice: "No hay otra despejada." } : { que: "nada", motivo: x }); return; }
            for (const k of ["antes", "despues"] as const) if (!vistas.current[k].includes(x[k].fecha)) vistas.current[k].push(x[k].fecha);
            setE({ que: "listas", par: x, con });
        } catch (f) {
            if (!sigue()) return; const lleno = !!con && f instanceof con.Ocupado;
            setE(ya ? { ...ya, otra: undefined, dice: lleno ? LLENO : FALLA } : { que: lleno ? "lleno" : "falla" });
        }
    };
    // Quien llegó con el teclado sigue en el deslizador.
    useEffect(() => { if (e.que === "listas" && document.activeElement === cuadro.current) cuadro.current?.querySelector("input")?.focus({ preventScroll: true }); }, [e]);

    const Comparador = e.que === "listas" ? e.con.Comparador : null, texto = e.que === "busca" ? "Buscando dos fotos sin nubes. Puede tardar unos 10 segundos." : e.que === "nada" ? NADA[e.motivo] : e.que === "lleno" ? LLENO : e.que === "falla" ? FALLA : "";
    const anios = e.que === "listas" ? [...new Set([e.par.antes.fecha, e.par.despues.fecha].map((f) => f.slice(0, 4)))].join(" y ") : "";
    return (
        <div className="pl-fotos">
            {e.que === "espera" ? <>
                <button type="button" className="boton lleno" onClick={() => void pide()}>Ver cómo era y cómo está</button>
                <p className="pl-aclara">{suya ? "Dos fotos de satélite. Para pedirlas se manda tu sector, a un kilómetro, y no tu punto." : "Dos fotos de satélite, menos de 0,4\u00a0MB."}</p>
            </> : <div className="pl-cuadro" ref={cuadro} tabIndex={-1} aria-busy={e.que === "busca" || (e.que === "listas" && !!e.otra)}>
                {e.que === "listas" && Comparador ? <Comparador par={e.par} en={en} nombre={nombre} /> : (
                    <div>
                        {texto && <p>{texto}</p>}
                        {(e.que === "falla" || e.que === "lleno") && <button type="button" className="boton lleno" onClick={() => void pide()}>Volver a intentar</button>}
                    </div>
                )}
            </div>}
            {e.que === "listas" && <div className="pl-fechas">{(["antes", "despues"] as const).map((k) => <button key={k} type="button" className="mp-mas" aria-disabled={!!e.otra} onClick={() => { if (!e.otra) void pide(k); }}>{e.otra === k ? "Buscando" : OTRA[k]}</button>)}</div>}
            <p className={e.que === "listas" && e.dice ? "pl-aclara" : "ub-voz"} role="status">{e.que === "espera" ? "" : e.que === "listas" ? (e.dice || (e.otra ? "" : `Listas las dos fotos de ${nombre}`)) : texto}</p>
            {anios && <p className="pl-credito">Contiene datos Copernicus Sentinel modificados {anios}.</p>}
        </div>
    );
}
