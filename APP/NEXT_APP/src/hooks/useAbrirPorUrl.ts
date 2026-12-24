"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Abre algo cuando la dirección lo pide (?nueva=1, ?ver=<id>) y saca esa clave de la URL, para que recargar no lo abra
 * otra vez. Sirve también si la página ya estaba montada: el buscador del panel manda aquí desde la misma sección.
 */
export function useAbrirPorUrl(clave: string, abrir: (valor: string) => void) {
    const params = useSearchParams(), ruta = usePathname(), router = useRouter(), valor = params.get(clave);
    const ultima = useRef(abrir);
    useEffect(() => { ultima.current = abrir; });
    useEffect(() => {
        if (!valor) return;
        ultima.current(valor);
        const quedan = new URLSearchParams(params); quedan.delete(clave);
        router.replace(quedan.size ? `${ruta}?${quedan}` : ruta, { scroll: false });
    }, [valor, clave, params, ruta, router]);
}
