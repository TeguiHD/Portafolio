import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * El sello de cada registro de auditoría: un HMAC de su contenido y del sello anterior. Cambiar un registro, borrarlo o meter
 * uno en medio rompe la cadena desde ahí, y rehacerla pide la clave, que no está en la base. Puro: recibe la clave.
 */
export interface Registro {
    orden: number; id: string; action: string; category: string; actorHuella: string | null; targetId: string | null; targetType: string | null;
    metadata: unknown; ipAddress: string | null; userAgent: string | null; createdAt: Date; previousHash: string | null;
}
export interface Sellado extends Registro { currentHash: string | null }

/** El mismo JSON aunque Postgres devuelva las claves en otro orden. */
export function canonico(v: unknown): string {
    if (Array.isArray(v)) return `[${v.map(canonico).join(",")}]`;
    if (v && typeof v === "object") return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, x]) => `${JSON.stringify(k)}:${canonico(x)}`).join(",")}}`;
    return JSON.stringify(v) ?? "null";
}

export const sello = (r: Registro, clave: Buffer): string => createHmac("sha256", clave)
    .update(canonico([r.orden, r.id, r.action, r.category, r.actorHuella, r.targetId, r.targetType, r.metadata ?? null, r.ipAddress, r.userAgent, r.createdAt.toISOString(), r.previousHash])).digest("hex");

const iguales = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export interface Falla { que: "cambiado" | "faltan"; orden: number; cuantos?: number; id?: string; action?: string; createdAt?: string }
/** Va leyendo la cadena por tandas, en orden. Sigue después de una falla: dice todas, no solo la primera. */
export function revisor(clave: Buffer, tope = 20) {
    let anterior: { orden: number; hash: string } | null = null, vistos = 0;
    const fallas: Falla[] = [], anotar = (f: Falla) => { if (fallas.length < tope) fallas.push(f); };
    return {
        leer(r: Sellado, huellaActor: string | null) {
            vistos++;
            const esperado: number = (anterior?.orden ?? 0) + 1;
            if (r.orden !== esperado) anotar({ que: "faltan", orden: esperado, cuantos: r.orden - esperado });
            const enlaza = r.orden !== esperado || r.previousHash === (anterior?.hash ?? null);
            // La cuenta pudo borrarse después (userId queda vacío): eso no es un cambio. Que diga otra persona, sí.
            const mismo = huellaActor === null || huellaActor === r.actorHuella;
            if (!enlaza || !mismo || !r.currentHash || !iguales(r.currentHash, sello(r, clave))) anotar({ que: "cambiado", orden: r.orden, id: r.id, action: r.action, createdAt: r.createdAt.toISOString() });
            anterior = { orden: r.orden, hash: r.currentHash ?? "" };
        },
        /** `punta`: el último número que se selló, guardado fuera de la base; si la cadena termina antes, borraron el final. */
        fin(punta: number | null) {
            const ultimo = anterior?.orden ?? 0;
            if (punta !== null && punta > ultimo) anotar({ que: "faltan", orden: ultimo + 1, cuantos: punta - ultimo });
            return { vistos, ultimo, fallas };
        },
    };
}
