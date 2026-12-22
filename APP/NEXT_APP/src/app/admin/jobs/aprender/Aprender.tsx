"use client";

import { BookOpen, CircleCheck, ExternalLink } from "lucide-react";
import type { PasoAprender } from "@/lib/empleos/calce";
import { BotonAccion } from "../components/BotonAccion";
import { ENLACE } from "../estilos";
import { marcarAprendizaje } from "../acciones";

export type PasoConEstado = PasoAprender & { estado: string | null; ofertas?: number };
const PEDIDA = { excluyente: "Lo piden como excluyente", deseable: "Lo piden como deseable", funcion: "Se usa en el cargo" };

/** Lista de lo que falta aprender: qué es, cuánto toma, con qué partir y un ejercicio que quede para mostrar. */
export function Aprender({ pasos }: { pasos: PasoConEstado[] }) {
    return (
        <ol className="border-t border-[var(--linea)]">
            {pasos.map((p) => (
                <li key={p.id} className="grid gap-x-8 gap-y-3 border-b border-[var(--linea)] py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="max-w-[70ch] text-sm">
                        <h4 className="m-0 text-base font-semibold text-[var(--txt)]">{p.nombre}</h4>
                        <p className="m-0 mt-0.5 text-[var(--mut)]">
                            {p.ofertas !== undefined ? `${p.ofertas === 1 ? "La pide una oferta guardada" : `La piden ${p.ofertas} ofertas guardadas`}` : PEDIDA[p.pedida]}. Cerca de {p.horas} horas{p.base ? `, porque ya usas ${p.base}` : ""}.
                        </p>
                        <p className="m-0 mt-1.5 text-[var(--txt)]">{p.practica}</p>
                        {p.guia && <a href={p.guia} target="_blank" rel="noopener noreferrer" className={`${ENLACE} mt-1.5 min-h-8`}><ExternalLink className="size-3.5" aria-hidden="true" />Guía para partir<span className="sr-only"> con {p.nombre} (otra pestaña)</span></a>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <BotonAccion clase="interruptor" presionado={p.estado === "APRENDIENDO"} etiqueta={`Estoy aprendiendo ${p.nombre}`} accion={() => marcarAprendizaje(p.id, p.estado === "APRENDIENDO" ? null : "APRENDIENDO")}><BookOpen className="size-4" aria-hidden="true" />Aprendiendo</BotonAccion>
                        <BotonAccion clase="interruptor" presionado={p.estado === "LISTO"} etiqueta={`Ya sé ${p.nombre}`} accion={() => marcarAprendizaje(p.id, p.estado === "LISTO" ? null : "LISTO")} listo={() => (p.estado === "LISTO" ? "Vuelve a la lista" : "Bien. Agrégalo a tu CV con el proyecto donde lo usaste")}><CircleCheck className="size-4" aria-hidden="true" />Ya lo sé</BotonAccion>
                    </div>
                </li>
            ))}
        </ol>
    );
}
