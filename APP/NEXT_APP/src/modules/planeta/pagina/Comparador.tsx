"use client";

/** Trae las dos fotos y las compara. Este archivo se baja recién cuando alguien aprieta el botón. */
import { useState, type CSSProperties } from "react";
import { abre, CABECERA_OTRA, CABECERA_PUNTO, escribeOtra, escribePunto, type Cara, type Esquina, type Motivo, type Otra, type Punto } from "../fotos/paquete";
import { marcasEn, miradoEn } from "../paisaje/marcas";
import { traeTodas } from "../paisaje/trae";

export interface Vista { fecha: string; url: string }
export interface Par { antes: Vista; despues: Vista; donde: Esquina; /** El borde de lo que cambió. Vacío si no se pudo saber. */ marcas: string }
/** Hay demasiada gente pidiendo a la vez: no es una falla del lugar. */
export class Ocupado extends Error {}

const DEMORA = 60_000, GUARDA = 6, LADO = 512;
/** Los últimos pares, en la memoria de la página: volver a un lugar no los baja de nuevo. */
const guardados = new Map<string, Par>();

async function vista({ fecha, jpeg }: Cara): Promise<Vista> {
    const url = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" })), i = new Image(); i.src = url;
    // Las dos aparecen juntas y ya dibujadas; una imagen que no se puede abrir es una falla y no un cuadro vacío.
    try { await i.decode(); return { fecha, url }; } catch (e) { URL.revokeObjectURL(url); throw e; }
}
export async function traeFotos(p: Punto, corte: AbortController, otra?: Otra): Promise<Par | Motivo> {
    const punto = escribePunto(p), pide = otra ? escribeOtra(otra) : null, k = `${punto} ${pide ?? ""}`, ya = guardados.get(k); if (ya) return ya;
    const reloj = setTimeout(() => corte.abort(), DEMORA);
    try {
        const r = await fetch("/api/planeta/fotos", { headers: { [CABECERA_PUNTO]: punto, ...(pide && { [CABECERA_OTRA]: pide }) }, cache: "no-store", signal: corte.signal });
        if (!r.ok) { await r.body?.cancel(); throw r.status === 503 || r.status === 429 ? new Ocupado() : new Error(String(r.status)); }
        // Si algo en el camino guardara respuestas por su dirección, entregaría las fotos de otro lugar.
        if (r.headers.get(CABECERA_PUNTO) !== punto) { await r.body?.cancel(); throw new Error("es la respuesta de otro lugar"); }
        const x = abre(new Uint8Array(await r.arrayBuffer())); if (typeof x === "string") return x;
        const [antes, despues, marcas] = await Promise.all([vista(x.antes), vista(x.despues), marcasEn(x.donde, LADO, traeTodas).catch(() => "")]), par = { antes, despues, donde: x.donde, marcas };
        guardados.set(k, par);
        for (const [v, q] of guardados) { if (guardados.size <= GUARDA) break; guardados.delete(v); URL.revokeObjectURL(q.antes.url); URL.revokeObjectURL(q.despues.url); }
        return par;
    } finally { clearTimeout(reloj); }
}

export const dia = (f: string): string => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replaceAll("-", " ").replaceAll(".", "");

export function Comparador({ par: { antes, despues, donde, marcas }, en, nombre }: { par: Par; /** El punto exacto, que no se mandó. */ en: Punto; nombre: string }) {
    const cuadro = miradoEn(donde, en), [izq, bajo] = cuadro[3]!;
    // Van en cada foto, y no encima de las dos, para que la fecha quede delante.
    const lineas = <>
        <svg className="pl-marcas" viewBox={`0 0 ${LADO} ${LADO}`} aria-hidden="true">
            <polygon points={cuadro.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")} />
            {marcas && <><path d={marcas} /><path d={marcas} /></>}
        </svg>
        <span className="pl-regla" aria-hidden="true" style={{ left: `${(izq / LADO) * 100}%`, top: `${(bajo / LADO) * 100}%` }}>2&nbsp;km</span>
    </>;
    const [x, setX] = useState(50), foto = (v: Vista, cual: string) => (
        <div className="pl-foto" data-cual={cual}>
            <img src={v.url} alt={`${nombre} desde el satélite, ${dia(v.fecha)}`} width={LADO} height={LADO} draggable={false} />
            {lineas}
            <time dateTime={v.fecha}>{dia(v.fecha)}</time>
        </div>
    );
    return (
        <div className="pl-compara" style={{ "--x": `${x}%` } as CSSProperties}>
            {foto(despues, "despues")}{foto(antes, "antes")}
            <i aria-hidden="true" />
            <input type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label="Cuánto se ve de cada foto" aria-valuetext={`${x} % de la foto del ${dia(antes.fecha)} y ${100 - x} % de la del ${dia(despues.fecha)}`} />
        </div>
    );
}
