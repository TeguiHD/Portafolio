"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { CAMPO, CAMPO_CODIGO, ETIQUETA, OJO } from "./estilos";

/** Una clave que se puede mirar mientras se escribe. */
export function CampoClave({ etiqueta, name, nota, autoComplete, minimo, enfocar, alEscribir }: { etiqueta: string; name: string; nota?: string; autoComplete: "current-password" | "new-password"; minimo?: number; enfocar?: boolean; alEscribir?: (v: string) => void }) {
    const id = useId(), [visible, setVisible] = useState(false);
    return (
        <div>
            <label htmlFor={id} className={ETIQUETA}>{etiqueta}</label>
            <div className="relative">
                <input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} required minLength={minimo} maxLength={200} autoFocus={enfocar} autoCapitalize="none" spellCheck={false}
                    className={`${CAMPO} pr-10`} aria-describedby={nota ? `${id}-n` : undefined} onChange={alEscribir ? (e) => alEscribir(e.target.value) : undefined} />
                <button type="button" className={OJO} aria-pressed={visible} aria-label={`Mostrar ${etiqueta.toLowerCase()}`} onClick={() => setVisible((v) => !v)}>
                    {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
            </div>
            {nota ? <p id={`${id}-n`} className="mt-1.5 text-sm text-[var(--mut)]">{nota}</p> : null}
        </div>
    );
}

/** Los 6 dígitos de la app o, si se permite, un código de recuperación (letras y guion). */
export function CampoCodigo({ etiqueta, recuperacion = false, enfocar }: { etiqueta: string; recuperacion?: boolean; enfocar?: boolean }) {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className={ETIQUETA}>{etiqueta}</label>
            <input id={id} name="codigo" type="text" required autoFocus={enfocar} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
                {...(recuperacion ? { maxLength: 20, className: `${CAMPO} font-mono` } : { inputMode: "numeric" as const, maxLength: 7, pattern: "\\s*\\d{3}\\s*\\d{3}\\s*", title: "Los 6 dígitos de tu app", className: CAMPO_CODIGO })} />
        </div>
    );
}

export const Fallo = ({ children }: { children: string }) => <p role="alert" className="text-sm text-[var(--error,#f87171)]">{children}</p>;

/** Manda y devuelve los datos; si el servidor dice que no, lanza su motivo. */
export async function pedir<T>(ruta: string, metodo: string, cuerpo?: unknown): Promise<T> {
    const r = await fetch(ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    const datos = await r.json().catch(() => ({})) as T & { error?: string };
    if (!r.ok) throw new Error(datos.error ?? "No hubo respuesta del servidor.");
    return datos;
}
export const motivo = (e: unknown): string => (e instanceof TypeError ? "No hay conexión con el servidor." : e instanceof Error ? e.message : "Algo falló. Prueba de nuevo.");
