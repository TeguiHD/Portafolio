"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { DatosDelDia } from "@/lib/chile/datos-dia";
import type { Indicadores } from "@/lib/chile/indicadores";
import { IPC_REFERENCIA, type SerieIpc } from "@/lib/chile/ipc";

const Contexto = createContext<DatosDelDia | null>(null);

/** Lo que trajo el servidor (datos-dia.server.ts): va en el HTML que leen los buscadores y las IA. */
export function DatosDelDiaProvider({ value, children }: { value: DatosDelDia; children: ReactNode }) {
    return <Contexto.Provider value={value}>{children}</Contexto.Provider>;
}

/** Los indicadores del día, o null si la fuente no respondió. */
export const useIndicadores = (): Indicadores | null => useContext(Contexto)?.indicadores ?? null;
export const useIpc = (): SerieIpc => useContext(Contexto)?.ipc ?? IPC_REFERENCIA;
export const useHoy = (): string => useContext(Contexto)?.hoy ?? new Date().toISOString().slice(0, 10);
