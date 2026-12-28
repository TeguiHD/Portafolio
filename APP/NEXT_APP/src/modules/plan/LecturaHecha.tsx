"use client";

import { useCopiar } from "@/lib/tools/copiar";
import type { Cambio } from "@/lib/empleos/cambios";
import { avisoQuitadas } from "@/lib/empleos/consejo";
import type { LecturaIA } from "@/services/empleos/lectura";

const CAMPO: Record<Cambio["campo"], string> = { titulo: "Tu título", resumen: "Tu resumen", descripcion: "La descripción", logros: "Tus logros" };

/** Lo que respondió la IA. La usan la página de lectura y el ejemplo de /plan. */
export function LecturaHecha({ lectura: l }: { lectura: LecturaIA }) {
    const { copiado, copiar } = useCopiar(1800);
    return (
        <div className="pl-lectura">
            <p className="pl-veredicto">{l.veredicto}</p>
            {l.dudas.length ? <div><h3>Lo que puede jugar en contra</h3><ul>{l.dudas.map((d) => <li key={d.que}><b>{d.que}.</b> {d.porque}</li>)}</ul></div> : null}
            {l.cambios.length ? (
                <div>
                    <h3>Cómo redactarlo mejor</h3>
                    <ul className="pl-cambios">
                        {l.cambios.map((c) => (
                            <li key={c.id}>
                                <p><b>{CAMPO[c.campo]}.</b> {c.porque}</p>
                                {c.antes ? <p className="pl-antes"><span>Ahora dice</span>{c.antes}</p> : null}
                                <p className="pl-despues"><span>Podría decir</span>{c.despues}</p>
                                <button type="button" className="pl-boton" onClick={() => void copiar(c.despues, c.id)}>{copiado === c.id ? "Copiado" : "Copiar el texto"}</button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : <p>No encontró nada que redactar mejor sin inventar.</p>}
            {l.descartados.length ? <p className="pl-nota">{l.descartados.length === 1 ? "Se descartó un cambio que agregaba" : `Se descartaron ${l.descartados.length} cambios que agregaban`} algo que tu CV no dice.</p> : null}
            {l.quitadas ? <p className="pl-nota">{avisoQuitadas(l.quitadas)}</p> : null}
            {l.prepara.length ? <div><h3>Prepárate para</h3><ul>{l.prepara.map((p) => <li key={p.pregunta}><b>{p.pregunta}</b> {p.como}</li>)}</ul></div> : null}
            {l.preguntas.length ? <div><h3>Pregúntales tú</h3><ul>{l.preguntas.map((p) => <li key={p}>{p}</li>)}</ul></div> : null}
            {l.mensaje ? <div><h3>Un mensaje para postular</h3><p className="pl-despues">{l.mensaje}</p><button type="button" className="pl-boton" onClick={() => void copiar(l.mensaje, "mensaje")}>{copiado === "mensaje" ? "Copiado" : "Copiar el mensaje"}</button></div> : null}
        </div>
    );
}
