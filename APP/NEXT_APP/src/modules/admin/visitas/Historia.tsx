"use client";

import { Curva } from "@/modules/admin/components/Curva";
import type { Tramo } from "@/services/muestras";

const hora = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" }), dia = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "numeric", timeZone: "America/Santiago" });
const largo = new Intl.DateTimeFormat("es-CL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });

/** Cuatro curvas en el tiempo, cada una con su propia escala: porcentajes por un lado, milisegundos por otro. */
export function HistoriaMaquina({ tramos, dias }: { tramos: Tramo[]; dias: number }) {
    const corta = dias <= 1 ? hora : dia, curva = (f: (t: Tramo) => number) => tramos.map((t) => { const d = new Date(t.momento); return { clave: t.momento, valor: Math.round(f(t) * 10) / 10, corta: corta.format(d), larga: largo.format(d) }; });
    const entero = (f: (t: Tramo) => number) => (t: Tramo) => Math.round(f(t));
    const lista: [string, string, (t: Tramo) => number, [string, string]][] = [
        ["Procesador", "el máximo de cada tramo", entero((t) => t.cpuMax), ["%", "%"]], ["Memoria", "promedio", entero((t) => t.memoria), ["%", "%"]],
        ["Espera", "tiempo en que algo esperó su turno", entero((t) => t.espera), ["%", "%"]], ["Respuesta de la base", "promedio", (t) => t.baseMs ?? 0, ["ms", "ms"]],
    ];
    return <div className="se-curvas">{lista.map(([n, x, f, u]) => <div key={n} className="se-curva"><h3>{n}<small>{x}, en {u[1]}</small></h3><Curva nombre={`${n}: ${x}`} unidad={u} puntos={curva(f)} /></div>)}</div>;
}
