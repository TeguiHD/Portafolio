"use client";

import { useRef } from "react";
import { Lamina } from "@/modules/barrio/Lamina";
import { Esquina } from "./Esquina";

/**
 * La esquina con su lámina debajo, lista para poner en cualquier página (una por página: su recuadro es #ancla-marca).
 * `sel` es el local iluminado: 0 la tienda, 1 la oficina, 2 el taller. `golpe` sube para acercar la cámara a ese local.
 */
export function EsquinaViva({ sel, golpe = 0, onElegir = () => undefined, sizes, urgente = false }: { sel: number; golpe?: number; onElegir?: (k: number) => void; sizes: string; urgente?: boolean }) {
    const ancla = useRef<HTMLDivElement>(null);
    return (
        <div id="ancla-marca" ref={ancla}>
            <Lamina nombre="esquina" sizes={sizes} urgente={urgente} />
            <Esquina ancla={ancla} sel={sel} golpe={golpe} onElegir={onElegir} />
        </div>
    );
}
