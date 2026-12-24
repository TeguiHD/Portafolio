"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Download, WifiOff } from "lucide-react";

/** El panel como app: el número sobre su ícono, el aviso sin conexión y el botón para instalarla. */
interface Invitacion extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

// El navegador ofrece instalar una sola vez, a veces antes de que React monte el botón: se guarda aquí hasta que alguien lo use.
let invitacion: Invitacion | null = null;
const oyentes = new Set<() => void>(), avisar = () => { for (const f of oyentes) f(); };
if (typeof window !== "undefined") {
    addEventListener("beforeinstallprompt", (e) => { if (!/^\/(admin|acceso)/.test(location.pathname)) return; e.preventDefault(); invitacion = e as Invitacion; avisar(); });
    addEventListener("appinstalled", () => { invitacion = null; avisar(); });
}
const escuchar = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

export function InstalarPanel() {
    const puede = useSyncExternalStore(escuchar, () => invitacion !== null, () => false);
    if (!puede) return null;
    const instalar = async () => { const i = invitacion; if (!i) return; await i.prompt(); await i.userChoice.catch(() => null); invitacion = null; avisar(); };
    return <button type="button" className="ad-enlace ad-instalar" onClick={() => void instalar()}><Download size={18} aria-hidden="true" />Instalar el panel como app</button>;
}

const enRed = (f: () => void) => { addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; };
export function AppPanel({ pendientes }: { pendientes: number }) {
    const conectado = useSyncExternalStore(enRed, () => navigator.onLine, () => true);
    useEffect(() => {
        // Solo en la app instalada: en una pestaña no hay ícono donde ponerlo.
        if (!("setAppBadge" in navigator)) return;
        void (pendientes ? navigator.setAppBadge(pendientes) : navigator.clearAppBadge()).catch(() => undefined);
    }, [pendientes]);
    return conectado ? null : <p className="ad-sin-red" role="status"><WifiOff size={16} aria-hidden="true" />Sin conexión: lo que ves puede estar atrasado y nada se guarda hasta que vuelva.</p>;
}
