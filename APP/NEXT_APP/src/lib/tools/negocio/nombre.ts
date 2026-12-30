import type { FichaDominio } from "@/lib/tools/contacto/dominio.server";
import { hace, diasDesde } from "@/lib/tools/contacto/dice";

/** El nombre como va en una dirección: sin tildes, espacios ni signos. */
export const enDireccion = (nombre: string): string => nombre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, "y").replace(/[^a-z0-9]/g, "").slice(0, 50);
/** El nombre y dos salidas si está tomado. */
export function formas(nombre: string): string[] { const n = enDireccion(nombre); return n.length < 2 ? [] : [...new Set([n, n.endsWith("chile") ? `somos${n}` : `${n}chile`, `${n}cl`])]; }

/** NIC Chile acepta á é í ó ú ü ñ: si el nombre las lleva, existe también esa versión. */
export const conEnie = (nombre: string): string | null => { const n = nombre.normalize("NFC").toLowerCase().replace(/[^a-z0-9áéíóúüñ]/g, ""); return /ñ/.test(n) ? n : null; };
export const REDES: readonly { red: string; url: (n: string) => string }[] = [
    { red: "Instagram", url: (n) => `https://www.instagram.com/${n}/` }, { red: "Facebook", url: (n) => `https://www.facebook.com/${n}` }, { red: "TikTok", url: (n) => `https://www.tiktok.com/@${n}` },
    { red: "YouTube", url: (n) => `https://www.youtube.com/@${n}` }, { red: "LinkedIn", url: (n) => `https://www.linkedin.com/company/${n}` },
];
export type Dominio = FichaDominio | "espera" | "falla";
/** Qué se dice de un dominio. De un .cl solo se sabe si está funcionando: la última palabra es de NIC Chile. */
export function diceDominioLibre(dominio: string, f: Dominio, hoy: number): { t: string; libre: boolean } {
    if (f === "espera") return { t: "Consultando…", libre: false }; if (f === "falla" || f.existe === null) return { t: "No se pudo saber", libre: false };
    if (f.existe) return { t: f.desde ? `Tomado ${hace(diasDesde(f.desde, hoy))}` : "Tomado", libre: false };
    return dominio.endsWith(".cl") ? { t: "Parece libre", libre: true } : { t: "Libre", libre: true };
}
