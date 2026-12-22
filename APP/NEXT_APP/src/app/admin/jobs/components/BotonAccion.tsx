"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { BOTON, BOTON_SEC, INTERRUPTOR } from "../estilos";

const CLASE = { principal: BOTON, secundario: BOTON_SEC, interruptor: INTERRUPTOR };

/** Botón que corre una acción del servidor: se ocupa mientras trabaja, avisa el resultado y refresca los datos. */
export function BotonAccion<T extends object>({ accion, children, ocupado = "Guardando…", listo, ir, clase = "secundario", ancho = "", presionado, etiqueta }: {
    accion: () => Promise<T | { error: string }>;
    children: ReactNode;
    ocupado?: string;
    /** Texto del aviso al terminar bien. */
    listo?: (r: T) => string;
    /** A dónde ir al terminar bien. */
    ir?: (r: T) => string | null;
    clase?: keyof typeof CLASE;
    ancho?: string;
    presionado?: boolean;
    etiqueta?: string;
}) {
    const [pendiente, empezar] = useTransition();
    const router = useRouter();
    return (
        <button type="button" disabled={pendiente} aria-pressed={presionado} aria-label={etiqueta} className={`${CLASE[clase]} ${ancho}`}
            onClick={() => empezar(async () => {
                let r: T | { error: string };
                try { r = await accion(); } catch { r = { error: "No hubo respuesta. Revisa tu conexión y vuelve a intentarlo." }; }
                if ("error" in r) { toast.error(r.error as string); return; }
                if (listo) toast.success(listo(r as T));
                const destino = ir?.(r as T);
                if (destino) router.push(destino); else router.refresh();
            })}>
            {pendiente ? <><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{ocupado}</> : children}
        </button>
    );
}
