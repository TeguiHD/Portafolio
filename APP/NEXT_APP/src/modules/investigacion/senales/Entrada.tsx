"use client";

import { useActionState } from "react";
import { entrarAccion } from "@/app/investigacion/senales/actions";

export function Entrada() {
    const [mensaje, enviar, enviando] = useActionState(entrarAccion, "");
    return (
        <form className="se-entrada" action={enviar}>
            <label>Clave de acceso<input name="clave" type="password" required autoComplete="current-password" maxLength={200} aria-describedby="se-mensaje" aria-invalid={!!mensaje || undefined} /></label>
            <p id="se-mensaje" className="hm-aviso" role="status">{mensaje}</p>
            <button type="submit" className="boton lleno" disabled={enviando}>{enviando ? "Revisando" : "Entrar"}</button>
        </form>
    );
}
