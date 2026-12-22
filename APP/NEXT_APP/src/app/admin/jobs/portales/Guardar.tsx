"use client";

import Link from "next/link";
import { Bookmark, ChevronRight } from "lucide-react";
import { BotonAccion } from "../components/BotonAccion";
import { BOTON_SEC } from "../estilos";
import { guardarOferta } from "../acciones";

export function Guardar({ portal, externo, busqueda, empresa, guardada, titulo }: { portal: string; externo: string; busqueda: string; empresa?: string; guardada: string | null; titulo: string }) {
    if (guardada) {
        return (
            <Link href={`/admin/jobs/analysis?vacancyId=${guardada}`} className={BOTON_SEC}>
                Ver análisis<ChevronRight className="size-4" aria-hidden="true" /><span className="sr-only"> de {titulo}</span>
            </Link>
        );
    }
    return (
        <BotonAccion accion={() => guardarOferta({ portal, externo, busqueda, ...(empresa ? { empresa } : {}) })} ocupado="Guardando…" listo={(r) => (r.repetida ? "Ya la tenías guardada" : "Oferta guardada")} etiqueta={`Guardar ${titulo}`}>
            <Bookmark className="size-4" aria-hidden="true" />Guardar
        </BotonAccion>
    );
}
