import "server-only";
import { z } from "zod";
import type { Apunte } from "@/generated/prisma/client";
import { identidadReciente } from "@/lib/identidad.server";
import { prisma } from "@/lib/prisma";
import { cifrarPara, descifrarPara } from "@/lib/security.server";
import { TOPES, capturar, etiquetasLimpias, primerEnlace, resumir, tareas, type TipoApunte } from "./texto";

/** Lo que se ve de un apunte en la lista. De un reservado no sale ni el comienzo del texto. */
export interface ApunteFila {
    id: string; tipo: TipoApunte; titulo: string; extracto: string; url: string | null; etiquetas: string[];
    fijado: boolean; reservado: boolean; archivado: boolean; cliente: { id: string; name: string } | null; createdAt: string; updatedAt: string;
}
/** Lo que contesta guardar: sin el texto, que quien guarda ya lo tiene. Así un reservado no se abre por esta puerta. */
export interface ApunteGuardado extends ApunteFila { revision: number }
export interface ApunteEntero extends ApunteGuardado { texto: string }
export interface VersionApunte { id: string; titulo: string; texto: string; createdAt: string }

const VERSIONES = 20, CADA = 10 * 60_000, TOPE_LISTA = 1000, EXTRACTO = 180;
const cifrar = (id: string, t: string) => cifrarPara("apuntes", id, t);
const abrir = (id: string, t: string) => descifrarPara("apuntes", id, t);
const CLIENTE = { client: { select: { id: true, name: true } } } as const;

type ConCliente = Apunte & { client: { id: string; name: string } | null };
const fila = (a: ConCliente): ApunteFila => ({
    id: a.id, tipo: a.tipo, titulo: a.titulo, extracto: a.reservado ? "" : resumir(a.texto, EXTRACTO), url: a.url, etiquetas: a.etiquetas,
    fijado: a.fijado, reservado: a.reservado, archivado: a.archivadoEn !== null, cliente: a.client, createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString(),
});
const entero = (a: ConCliente): ApunteEntero => ({ ...fila(a), texto: a.reservado ? abrir(a.id, a.texto) : a.texto, revision: a.revision });

export async function listar(userId: string, clientId?: string): Promise<ApunteFila[]> {
    // El texto se corta en la base: con notas largas, traerlas enteras para mostrar una línea sale caro.
    const cortos = await prisma.$queryRaw<{ id: string; texto: string }[]>`SELECT id, CASE WHEN reservado THEN '' ELSE left(texto, ${EXTRACTO * 2}) END texto FROM "Apunte" WHERE "userId" = ${userId}`;
    const de = new Map(cortos.map((c) => [c.id, c.texto]));
    const l = await prisma.apunte.findMany({ where: { userId, ...(clientId ? { clientId } : {}) }, omit: { texto: true }, include: CLIENTE, orderBy: [{ fijado: "desc" }, { updatedAt: "desc" }], take: TOPE_LISTA });
    return l.map((a) => fila({ ...a, texto: de.get(a.id) ?? "" }));
}

/** Los fijados, para «Hoy», con cuántas tareas quedan por hacer en cada uno. De un reservado, solo el título. */
export async function fijados(userId: string): Promise<(ApunteFila & { porHacer: number })[]> {
    const l = await prisma.apunte.findMany({ where: { userId, fijado: true, archivadoEn: null }, include: CLIENTE, orderBy: { updatedAt: "desc" }, take: 6 });
    return l.map((a) => ({ ...fila(a), porHacer: a.reservado ? 0 : tareas(a.texto).filter((t) => !t.hecha).length }));
}

export type Lectura = { como: "ok"; apunte: ApunteEntero } | { como: "no-esta" } | { como: "identidad" };
export async function leer(userId: string, id: string): Promise<Lectura> {
    const a = await prisma.apunte.findFirst({ where: { id, userId }, include: CLIENTE }); if (!a) return { como: "no-esta" };
    if (a.reservado && !(await identidadReciente())) return { como: "identidad" };
    return { como: "ok", apunte: entero(a) };
}

const suCliente = async (userId: string, clientId: string | null | undefined) => (clientId ? (await prisma.quotationClient.findFirst({ where: { id: clientId, userId }, select: { id: true } }))?.id ?? null : null);

export const Nuevo = z.object({ escrito: z.string().trim().min(1, "Escribe algo primero.").max(TOPES.texto), clientId: z.string().max(40).nullish() });
/** De lo escrito de corrido a un apunte: el título, el enlace, el tipo y las etiquetas salen del texto. */
export async function crear(userId: string, { escrito, clientId }: z.infer<typeof Nuevo>): Promise<ApunteEntero> {
    const c = capturar(escrito);
    return entero(await prisma.apunte.create({ data: { userId, ...c, clientId: await suCliente(userId, clientId) }, include: CLIENTE }));
}

const texto = z.string().max(TOPES.texto).transform((t) => t.replaceAll("\0", ""));
export const Cambio = z.object({
    revision: z.number().int().positive(),
    titulo: z.string().max(TOPES.titulo).transform((t) => t.replaceAll("\0", "").replace(/[\r\n]+/g, " ")).optional(), texto: texto.optional(),
    url: z.string().max(TOPES.url).nullable().refine((u) => !u || primerEnlace(u) !== null, "El enlace tiene que partir con http:// o https://").optional(),
    tipo: z.enum(["NOTA", "ENLACE", "CODIGO"]).optional(), etiquetas: z.array(z.string().max(60)).max(30).transform(etiquetasLimpias).optional(),
    fijado: z.boolean().optional(), archivado: z.boolean().optional(), reservado: z.boolean().optional(), clientId: z.string().max(40).nullable().optional(),
    /** Guarda lo anterior como versión aunque sea reciente (al volver a una versión vieja). */
    conservar: z.boolean().optional(),
});
export type Guardado = { como: "ok"; apunte: ApunteGuardado } | { como: "no-esta" } | { como: "identidad" } | { como: "cambio"; revision: number };

/**
 * Guarda solo si nadie lo cambió desde que se abrió (`revision`): dos pestañas no se pisan. Lo anterior queda como versión, a lo
 * más una cada diez minutos.
 */
export async function guardar(userId: string, id: string, c: z.infer<typeof Cambio>): Promise<Guardado> {
    const a = await prisma.apunte.findFirst({ where: { id, userId } }); if (!a) return { como: "no-esta" };
    if (a.revision !== c.revision) return { como: "cambio", revision: a.revision };
    const reservado = c.reservado ?? a.reservado;
    // Escribir en un reservado no muestra nada (la respuesta va sin el texto), así que no pide identidad; dejar de reservarlo, sí.
    if (a.reservado && !reservado && !(await identidadReciente())) return { como: "identidad" };

    const antes = a.reservado ? abrir(id, a.texto) : a.texto, ahora = c.texto ?? antes, titulo = (c.titulo ?? a.titulo).trim();
    const distinto = ahora !== antes || titulo !== a.titulo, ultima = distinto ? await prisma.apunteVersion.findFirst({ where: { apunteId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }) : null;
    const versionar = distinto && (antes !== "" || a.titulo !== "") && (c.conservar || Date.now() - (ultima?.createdAt ?? a.createdAt).getTime() > CADA);

    const hecho = await prisma.$transaction(async (tx) => {
        const { count } = await tx.apunte.updateMany({
            where: { id, userId, revision: c.revision },
            data: {
                titulo, texto: reservado ? cifrar(id, ahora) : ahora, reservado, revision: { increment: 1 },
                ...(c.url !== undefined ? { url: c.url ? primerEnlace(c.url) : null } : {}), ...(c.tipo ? { tipo: c.tipo } : {}), ...(c.etiquetas ? { etiquetas: c.etiquetas } : {}),
                ...(c.fijado !== undefined ? { fijado: c.fijado } : {}), ...(c.archivado !== undefined ? { archivadoEn: c.archivado ? a.archivadoEn ?? new Date() : null } : {}),
                ...(c.clientId !== undefined ? { clientId: await suCliente(userId, c.clientId) } : {}),
            },
        });
        if (!count) return false;
        // Al reservar (o dejar de hacerlo) sus versiones cambian con él: si no, el texto seguiría a la vista en ellas.
        if (reservado !== a.reservado) for (const v of await tx.apunteVersion.findMany({ where: { apunteId: id } })) {
            await tx.apunteVersion.update({ where: { id: v.id }, data: { texto: reservado ? cifrar(id, v.texto) : abrir(id, v.texto) } });
        }
        if (versionar) await tx.apunteVersion.create({ data: { apunteId: id, titulo: a.titulo, texto: reservado ? cifrar(id, antes) : antes } });
        const sobran = await tx.apunteVersion.findMany({ where: { apunteId: id }, orderBy: { createdAt: "desc" }, skip: VERSIONES, select: { id: true } });
        if (sobran.length) await tx.apunteVersion.deleteMany({ where: { id: { in: sobran.map((v) => v.id) } } });
        return true;
    });
    const b = await prisma.apunte.findFirst({ where: { id, userId }, include: CLIENTE }); if (!b) return { como: "no-esta" };
    return hecho ? { como: "ok", apunte: { ...fila(b), revision: b.revision } } : { como: "cambio", revision: b.revision };
}

export async function versiones(userId: string, id: string): Promise<{ como: "ok"; versiones: VersionApunte[] } | { como: "no-esta" } | { como: "identidad" }> {
    const a = await prisma.apunte.findFirst({ where: { id, userId }, select: { reservado: true, versiones: { orderBy: { createdAt: "desc" }, take: VERSIONES } } }); if (!a) return { como: "no-esta" };
    if (a.reservado && !(await identidadReciente())) return { como: "identidad" };
    return { como: "ok", versiones: a.versiones.map((v) => ({ id: v.id, titulo: v.titulo, texto: a.reservado ? abrir(id, v.texto) : v.texto, createdAt: v.createdAt.toISOString() })) };
}

export const borrar = async (userId: string, id: string) => (await prisma.apunte.deleteMany({ where: { id, userId } })).count > 0;

/** Todos los apuntes en un solo Markdown, para guardarlos fuera del panel. Quien llama ya comprobó la identidad. */
export async function enMarkdown(userId: string): Promise<string> {
    const l = await prisma.apunte.findMany({ where: { userId }, include: CLIENTE, orderBy: { createdAt: "asc" } });
    return l.map(entero).map((a) => {
        const datos = [`Guardado el ${a.createdAt.slice(0, 10)}`, a.updatedAt.slice(0, 10) !== a.createdAt.slice(0, 10) ? `cambiado el ${a.updatedAt.slice(0, 10)}` : "", a.archivado ? "archivado" : "", a.reservado ? "reservado" : "", a.cliente ? `cliente: ${a.cliente.name}` : ""].filter(Boolean).join(", ");
        const cuerpo = a.tipo === "CODIGO" && !a.texto.includes("```") ? `\`\`\`\n${a.texto}\n\`\`\`` : a.texto;
        return [`# ${a.titulo || "Sin título"}`, datos, a.etiquetas.map((e) => `#${e}`).join(" "), a.url ?? "", cuerpo].filter(Boolean).join("\n\n");
    }).join("\n\n---\n\n");
}
