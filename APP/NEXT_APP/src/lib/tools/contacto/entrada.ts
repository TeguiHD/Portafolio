/** Qué escribió la persona: un teléfono, un correo, un sitio o una billetera. */
import { partirDominio } from "../dominio-parecidos";
import { leeNumero, type Numero } from "./numero";

export type Entrada = { t: "numero"; n: Numero } | { t: "correo"; dominio: string } | { t: "sitio"; host: string; dominio: string } | { t: "billetera"; dir: string; red: string } | { t: "nada" };

const RED: [string, RegExp][] = [["Bitcoin", /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[02-9ac-hj-np-z]{11,71})$/], ["Ethereum u otra compatible", /^0x[0-9a-fA-F]{40}$/], ["Tron", /^T[1-9A-HJ-NP-Za-km-z]{33}$/], ["Litecoin", /^(?:[LM][1-9A-HJ-NP-Za-km-z]{26,33}|ltc1[02-9ac-hj-np-z]{11,71})$/], ["Monero", /^[48][1-9A-HJ-NP-Za-km-z]{94}$/], ["Dogecoin", /^D[1-9A-HJ-NP-Za-km-z]{33}$/], ["Dash", /^X[1-9A-HJ-NP-Za-km-z]{33}$/], ["Zcash", /^t[13][1-9A-HJ-NP-Za-km-z]{33}$/], ["XRP", /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/], ["Bitcoin Cash", /^(?:bitcoincash:)?[qp][02-9ac-hj-np-z]{41}$/], ["BNB", /^bnb1[02-9ac-hj-np-z]{38}$/], ["Bitcoin Gold", /^G[1-9A-HJ-NP-Za-km-z]{33}$/], ["otra red", /^[0-9a-f]{64}$/], ["Solana", /^[1-9A-HJ-NP-Za-km-z]{43,44}$/]];
/** A letras de dominio (xn--…), como lo hace el navegador al escribirlo en la barra. */
const aDominio = (h: string): string => { try { return new URL(`http://${h}`).hostname; } catch { return ""; } };

export function queEs(texto: string, hoy?: number): Entrada {
    const t = texto.trim().replace(/^[<"'«(]+(?=\S)|[>"'»]+$/g, ""); if (!t || t.length > 2000) return { t: "nada" };
    const n = leeNumero(texto, hoy); if (n) return { t: "numero", n };
    const red = RED.find(([, r]) => r.test(t)); if (red) return { t: "billetera", dir: t, red: red[0] };
    const correo = /^(?:mailto:)?(?:[^<>@]*<)?[^\s<>@]+@([^\s<>@/?]+)>?$/i.exec(t); if (correo) { const d = aDominio(correo[1]!), p = partirDominio(d); return p ? { t: "correo", dominio: d } : { t: "nada" }; }
    if (/\s/.test(t)) return { t: "nada" };
    const m = /^(?:https?:\/\/)?([^/?#\s]+)/i.exec(t), host = m ? aDominio(m[1]!.replace(/^.*@/, "")) : "", p = host ? partirDominio(host) : null;
    return p && !/^\d+$/.test(p.sufijo) ? { t: "sitio", host, dominio: p.dominio } : { t: "nada" };
}
