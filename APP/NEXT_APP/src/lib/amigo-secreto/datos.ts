import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { huella, idGrupoNuevo, secretoDeParticipante, secretoNuevo } from "./secretos";
import type { Entrada, SesionAmigo } from "./sesion";
import { sortear } from "./sorteo";
import { LIMITES, limpiarTexto, sumarDias, type GrupoNuevo } from "./validar";

/**
 * Los datos del amigo secreto. Regla de este archivo: ninguna función entrega el sorteo (`givesToId`) salvo a su dueño,
 * y toda lectura comprueba que la sesión sea parte del grupo. Los grupos vencidos no existen para nadie aunque el
 * borrado todavía no haya pasado.
 */

export type GrupoCreado =
    | { ok: true; id: string; secretoOrganizador: string; participantes: { nombre: string; fragmento: string }[] }
    | { ok: false; motivo: "imposible"; sinDestino: string | null }
    | { ok: false; motivo: "limite" };

const vivo = () => ({ deleteAfter: { gt: new Date() } });
const dia = (fecha: string) => new Date(`${fecha}T00:00:00.000Z`);

/**
 * Sortea y guarda. `permitir` se consulta solo cuando el sorteo salió (el tope de grupos por hora no se gasta en
 * intentos que no crean nada). Las parejas excluidas se usan aquí y no se guardan.
 */
export async function crearGrupo(g: GrupoNuevo, permitir: () => Promise<boolean>): Promise<GrupoCreado> {
    const sorteo = sortear(g.nombres.length, g.exclusiones);
    if (!Array.isArray(sorteo)) return { ok: false, motivo: "imposible", sinDestino: sorteo.sinDestino >= 0 ? g.nombres[sorteo.sinDestino]! : null };
    if (!(await permitir())) return { ok: false, motivo: "limite" };

    const secretoOrganizador = secretoNuevo();
    const ids = g.nombres.map(() => randomBytes(12).toString("base64url"));
    const secretos = ids.map((id) => secretoDeParticipante(secretoOrganizador, id));
    for (let intento = 0; ; intento++) {
        const id = idGrupoNuevo();
        try {
            await prisma.secretSantaGroup.create({
                data: {
                    id,
                    name: g.nombre,
                    exchangeOn: dia(g.fecha),
                    budget: g.monto,
                    adminHash: huella(secretoOrganizador),
                    // Un día de holgura por los husos horarios: nunca antes de los 30 días.
                    deleteAfter: dia(sumarDias(g.fecha, LIMITES.diasBorrado + 1)),
                    members: {
                        create: g.nombres.map((name, i) => ({ id: ids[i]!, name, position: i, secretHash: huella(secretos[i]!), givesToId: ids[sorteo[i]!]! })),
                    },
                },
            });
            return { ok: true, id, secretoOrganizador, participantes: g.nombres.map((nombre, i) => ({ nombre, fragmento: `p.${secretos[i]}` })) };
        } catch (error) {
            // Solo puede chocar el identificador corto del grupo; se prueba con otro.
            if (intento >= 3 || (error as { code?: string }).code !== "P2002") throw error;
        }
    }
}

/**
 * Cambia el secreto de un enlace por una entrada de sesión. Anota el primer canje de cada participante y, si después
 * se abre desde otro navegador, cuándo: así su dueño se entera aunque lo haya abierto primero.
 */
export async function canjear(f: { tipo: "o" | "p"; secreto: string }, nav: string): Promise<{ grupo: string; entrada: Entrada } | null> {
    if (f.tipo === "o") {
        const grupo = await prisma.secretSantaGroup.findFirst({ where: { adminHash: huella(f.secreto), ...vivo() }, select: { id: true } });
        return grupo ? { grupo: grupo.id, entrada: { g: grupo.id, o: f.secreto } } : null;
    }
    const persona = await prisma.secretSantaMember.findFirst({ where: { secretHash: huella(f.secreto), group: vivo() }, select: { id: true, groupId: true, openedAt: true } });
    if (!persona) return null;
    const este = huella(nav);
    const primero = persona.openedAt
        ? 0
        : (await prisma.secretSantaMember.updateMany({ where: { id: persona.id, openedAt: null }, data: { openedAt: new Date(), openedBy: este } })).count;
    if (primero === 0) {
        await prisma.secretSantaMember.updateMany({ where: { id: persona.id, openedBy: { not: este } }, data: { alsoOpenedAt: new Date() } });
    }
    return { grupo: persona.groupId, entrada: { g: persona.groupId, m: persona.id } };
}

export interface VistaGrupo {
    id: string;
    nombre: string;
    fecha: string;
    monto: number | null;
    seBorra: string;
    personas: { nombre: string; abrio: boolean }[];
    /**
     * Lo propio de quien mira como participante. `abiertoEnOtro`: cuándo se abrió su enlace en otro navegador (la
     * primera apertura, si no fue en este; si fue en este, la última desde otro), o null si nunca.
     */
    yo: { nombre: string; deseos: string; regalaA: { nombre: string; deseos: string }; abiertoEnOtro: string | null } | null;
    /** Solo para el organizador: el fragmento del enlace de cada persona (los mismos de la creación). Nunca el sorteo. */
    organizador: { enlaces: { nombre: string; fragmento: string }[] } | null;
}

export async function vistaGrupo(s: SesionAmigo | null, id: string): Promise<VistaGrupo | null> {
    const mias = s?.entradas.filter((e) => e.g === id) ?? [];
    if (!s || mias.length === 0) return null;
    const grupo = await prisma.secretSantaGroup.findFirst({ where: { id, ...vivo() }, include: { members: { orderBy: { position: "asc" } } } });
    if (!grupo) return null;

    const idMio = mias.flatMap((e) => ("m" in e ? [e.m] : []))[0];
    const secreto = mias.flatMap((e) => ("o" in e ? [e.o] : []))[0];
    const yo = idMio ? grupo.members.find((m) => m.id === idMio) : undefined;
    const destino = yo ? grupo.members.find((m) => m.id === yo.givesToId) : undefined;
    const esOrganizador = secreto !== undefined && huella(secreto) === grupo.adminHash;
    if (!(yo && destino) && !esOrganizador) return null;

    return {
        id: grupo.id,
        nombre: grupo.name,
        fecha: grupo.exchangeOn.toISOString().slice(0, 10),
        monto: grupo.budget,
        seBorra: grupo.deleteAfter.toISOString().slice(0, 10),
        personas: grupo.members.map((m) => ({ nombre: m.name, abrio: m.openedAt !== null })),
        yo: yo && destino
            ? {
                nombre: yo.name,
                deseos: yo.wishes,
                regalaA: { nombre: destino.name, deseos: destino.wishes },
                abiertoEnOtro: (yo.openedBy !== huella(s.nav) ? yo.openedAt : yo.alsoOpenedAt)?.toISOString() ?? null,
            }
            : null,
        organizador: esOrganizador ? { enlaces: grupo.members.map((m) => ({ nombre: m.name, fragmento: `p.${secretoDeParticipante(secreto, m.id)}` })) } : null,
    };
}

/** De esos grupos, los que siguen vivos (para no guardar en la sesión entradas de grupos que ya no existen). */
export async function gruposVivos(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const vivos = await prisma.secretSantaGroup.findMany({ where: { id: { in: ids }, ...vivo() }, select: { id: true } });
    return new Set(vivos.map((g) => g.id));
}

export interface MiGrupo { id: string; nombre: string; fecha: string; papel: "organizador" | "participante"; como: string | null }

/** «Mis amigos secretos»: las participaciones de este navegador que siguen vivas, la más reciente primero. */
export async function misGrupos(s: SesionAmigo | null): Promise<MiGrupo[]> {
    if (!s || s.entradas.length === 0) return [];
    const grupos = await prisma.secretSantaGroup.findMany({
        where: { id: { in: s.entradas.map((e) => e.g) }, ...vivo() },
        select: { id: true, name: true, exchangeOn: true, adminHash: true, members: { select: { id: true, name: true } } },
    });
    const lista: MiGrupo[] = [];
    for (const e of s.entradas) {
        const g = grupos.find((x) => x.id === e.g);
        if (!g) continue;
        const base = { id: g.id, nombre: g.name, fecha: g.exchangeOn.toISOString().slice(0, 10) };
        if ("o" in e) {
            if (huella(e.o) === g.adminHash) lista.push({ ...base, papel: "organizador", como: null });
        } else {
            const yo = g.members.find((m) => m.id === e.m);
            if (yo) lista.push({ ...base, papel: "participante", como: yo.name });
        }
    }
    return lista;
}

export async function guardarDeseos(s: SesionAmigo | null, id: string, deseos: string): Promise<boolean> {
    const mia = s?.entradas.flatMap((e) => (e.g === id && "m" in e ? [e.m] : []))[0];
    if (!mia) return false;
    const r = await prisma.secretSantaMember.updateMany({ where: { id: mia, groupId: id, group: vivo() }, data: { wishes: limpiarTexto(deseos, LIMITES.deseos, true) } });
    return r.count > 0;
}

/** Solo quien tiene el secreto de organizador. */
export async function borrarGrupo(s: SesionAmigo | null, id: string): Promise<boolean> {
    const secreto = s?.entradas.flatMap((e) => (e.g === id && "o" in e ? [e.o] : []))[0];
    if (!secreto) return false;
    const r = await prisma.secretSantaGroup.deleteMany({ where: { id, adminHash: huella(secreto) } });
    return r.count > 0;
}

/** Borra los grupos cuya fecha de borrado ya pasó (con todo lo suyo, en cascada). */
export async function borrarVencidos(): Promise<number> {
    const r = await prisma.secretSantaGroup.deleteMany({ where: { deleteAfter: { lt: new Date() } } });
    return r.count;
}
