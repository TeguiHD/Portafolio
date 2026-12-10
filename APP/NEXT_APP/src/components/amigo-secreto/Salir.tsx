"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Quita el grupo de este navegador (el grupo sigue; se vuelve a entrar con el enlace). A quien organiza le pide
 * confirmar: sin su enlace de organizador ya no vuelve a la lista de enlaces.
 */
export function Salir({ grupo, nombreGrupo, organiza }: { grupo: string; nombreGrupo: string; organiza: boolean }) {
    const router = useRouter();
    const confirmar = useRef<HTMLDialogElement>(null);
    const quedarme = useRef<HTMLButtonElement>(null);

    async function salir() {
        await fetch("/api/amigo-secreto/salir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ grupo }) });
        router.push("/amigo-secreto");
        router.refresh();
    }

    function alApretar() {
        if (!organiza) return void salir();
        confirmar.current?.showModal();
        quedarme.current?.focus();
    }

    function alCerrar() {
        const d = confirmar.current;
        if (!d) return;
        const eleccion = d.returnValue;
        d.returnValue = "";
        if (eleccion === "salir") void salir();
    }

    return (
        <>
            <button type="button" className="as-boton" onClick={alApretar}>Salir de este navegador</button>
            {organiza ? (
                <dialog ref={confirmar} className="as-confirmar" aria-labelledby="as-salir-t" onClose={alCerrar}>
                    <h1 id="as-salir-t">¿Salir de «{nombreGrupo}» en este navegador?</h1>
                    <p>El grupo sigue igual. Para volver a ver los enlaces vas a necesitar tu enlace de organizador.</p>
                    <form method="dialog" className="as-acciones">
                        <button ref={quedarme} type="submit" value="quedarme" className="as-boton">Quedarme</button>
                        <button type="submit" value="salir" className="as-boton" data-principal>Salir</button>
                    </form>
                </dialog>
            ) : null}
        </>
    );
}
