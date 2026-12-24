"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { MARCO_MAPA, pideNoContar, pideReserva, visitaActual } from "@/modules/medidas/propio";
import { seMide } from "@/modules/medidas/reglas";

// document.referrer solo dice de dónde llegó la persona en la PRIMERA página; después, al navegar dentro del sitio,
// sigue igual y contaría la misma llegada varias veces.
let origenEnviado = false;

/** Cuando la página ya cargó y el navegador no tiene nada que hacer. */
const enCalma = (f: () => void) => {
  const luego = () => { if ("requestIdleCallback" in window) requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1200); };
  if (document.readyState === "complete") luego(); else addEventListener("load", luego, { once: true });
};

function AnalyticsTrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Solo las marcas de campaña cuentan: cambiar otra parte de la consulta (p. ej. ?abrir= del modo escritorio) no es otra visita.
  const campanaTexto = [...(searchParams ?? new URLSearchParams()).entries()].filter(([k]) => k.startsWith("utm_")).map(([k, v]) => `${k}=${v}`).join("&");

  useEffect(() => {
    // Ni las zonas privadas (sus direcciones pueden llevar una clave), ni quien pidió no contar, ni el marco del mapa de calor.
    if (!pathname || !seMide(pathname) || pideNoContar() || window.name === MARCO_MAPA) return;
    let terminado = false, soltar: (() => void) | null = null;
    // Un segundo de espera: pasar de largo por una página no es verla.
    const timeoutId = setTimeout(() => {
      // Solo la ruta, más las marcas de campaña (utm_*): el resto de la consulta puede llevar lo que la persona escribe
      // (unidades guarda ?valor= en la URL; /ar lleva las direcciones de sus modelos). Eso no debe llegar al servidor.
      const campana = new URLSearchParams(campanaTexto);
      const path = pathname + (campana.toString() ? `?${campana.toString()}` : "");
      const origen = origenEnviado ? undefined : document.referrer || undefined;
      origenEnviado = true;
      const reserva = pideReserva(), visita = reserva ? null : visitaActual(), vista = visita ? crypto.randomUUID() : undefined;

      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "pageview", path, origen, ...(reserva ? { reserva } : { vista, visita: visita?.id, vuelve: visita?.vuelve, ancho: innerWidth, tactil: navigator.maxTouchPoints > 0 }), ...(navigator.webdriver ? { robot: true } : {}) }),
        priority: "low",
        // La respuesta se lee aunque no se use: un POST cuyo cuerpo nadie lee queda «pendiente» para Chrome (medido con
        // y sin `keepalive`), y Lighthouse y PageSpeed esperaban 45 s a que la red quedara en reposo («cargó demasiado
        // lento»), midiendo el bloqueo sobre toda esa ventana.
      }).then((r) => r.arrayBuffer()).then(() => {
        if (!vista || terminado) return;
        enCalma(() => void import("@/modules/medidas/recolector").then((m) => { if (!terminado) soltar = m.recolectar(vista, pathname); }).catch(() => undefined));
      }).catch(() => { });
    }, 1000);

    return () => { terminado = true; clearTimeout(timeoutId); soltar?.(); };
  }, [pathname, campanaTexto]);

  return null;
}

export function AnalyticsTracker() {
  return (
    <Suspense fallback={null}>
      <AnalyticsTrackerInner />
    </Suspense>
  );
}

export default AnalyticsTracker;
