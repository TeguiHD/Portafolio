"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import "./indice.css";

export interface Tema { nombre: string; filas: { ruta: string; pregunta: string; resumen: string }[] }

/** Los estudios por tema. En el computador, la figura del que se señala queda al lado y acompaña al bajar; en el teléfono, cada pregunta trae su respuesta. */
export function IndiceEstudios({ temas, otras, figuras }: { temas: Tema[]; /** Plegadas al final. */ otras: Tema["filas"]; figuras: Record<string, ReactNode> }) {
    const filas = [...temas.flatMap((t) => t.filas), ...otras], [cual, setCual] = useState(filas[0]!.ruta), router = useRouter();
    const lista = (l: Tema["filas"]) => (
        <ul>
            {l.map((f) => (
                <li key={f.ruta} data-ve={f.ruta === cual || undefined}>
                    <Link href={f.ruta} prefetch={false} onPointerEnter={(e) => { if (e.pointerType === "mouse") setCual(f.ruta); }} onFocus={() => setCual(f.ruta)}>
                        <h3>{f.pregunta}</h3>
                        <p>{f.resumen}</p>
                    </Link>
                </li>
            ))}
        </ul>
    );
    return (
        <div className="ancho ie">
            <div className="ie-temas">
                {temas.map((t) => (
                    <div key={t.nombre} className="ie-tema">
                        <h2>{t.nombre}</h2>
                        {lista(t.filas)}
                    </div>
                ))}
                <details className="ie-otras"><summary>Otras {otras.length} pruebas cortas</summary>{lista(otras)}</details>
            </div>
            {/* Repite la fila señalada: el lector de pantalla y el teclado ya la tienen en la lista. Tocarla con el mouse abre lo mismo. */}
            <div className="ie-lado" aria-hidden="true" onClick={() => router.push(cual)}>
                {filas.map((f) => <div key={f.ruta} className="ie-figura" data-ve={f.ruta === cual || undefined}><div className="inv-figura">{figuras[f.ruta]}</div><p>{f.resumen}</p></div>)}
            </div>
        </div>
    );
}
