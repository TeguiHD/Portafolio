/**
 * Lectura de los registros DNS en palabras: quién administra la zona, quién recibe el correo y cuántos resolvedores ya
 * tienen el valor que se espera. Lógica pura, sin consultas.
 */
import type { DnsRecordType } from "./dns-resolvers";

/** Los tipos que se piden juntos en «Todo el dominio», en el orden en que se leen. */
export const TIPOS_RESUMEN = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "CAA", "SOA"] as const satisfies readonly DnsRecordType[];
export type TipoResumen = (typeof TIPOS_RESUMEN)[number];
export interface RegistroDns { value: string; ttl: number | null }
export interface ResumenDns {
    modo: "resumen"; domain: string; resolver: string; noExiste: boolean;
    /** null: ese tipo no se pudo leer; []: no tiene. */
    registros: Record<TipoResumen, RegistroDns[] | null>;
    /** Nombre inverso de la primera IPv4, si lo tiene: suele decir en qué proveedor está el servidor. */
    inversa: { ip: string; nombre: string } | null;
}

const ZONA: [RegExp, string][] = [
    [/\.ns\.cloudflare\.com$/, "Cloudflare"], [/\.awsdns-\d+\./, "Amazon Route 53"], [/\.googledomains\.com$/, "Google Cloud DNS"], [/\.azure-dns\./, "Azure DNS"],
    [/\.domaincontrol\.com$/, "GoDaddy"], [/\.registrar-servers\.com$/, "Namecheap"], [/\.nic\.cl$/, "NIC Chile"], [/\.vercel-dns\.com$/, "Vercel"], [/\.digitalocean\.com$/, "DigitalOcean"],
    [/\.(dns-parking|hostinger)\.com$/, "Hostinger"], [/\.nsone\.net$/, "NS1"], [/\.wixdns\.net$/, "Wix"], [/\.hostgator\./, "HostGator"], [/\.bluehost\.com$/, "Bluehost"],
];
const CORREO: [RegExp, string][] = [
    [/(^|\.)(google|googlemail)\.com$/, "Google Workspace"], [/\.mail\.protection\.outlook\.com$|\.mx\.microsoft$/, "Microsoft 365"], [/\.mx\.cloudflare\.net$/, "el reenvío de correo de Cloudflare"],
    [/\.zoho\.(com|eu|in)$/, "Zoho Mail"], [/\.protonmail\.ch$/, "Proton Mail"], [/\.mail\.icloud\.com$/, "iCloud"], [/\.yandex\./, "Yandex"], [/\.titan\.email$/, "Titan"],
    [/\.hostinger\.com$/, "Hostinger"], [/\.secureserver\.net$/, "GoDaddy"], [/\.amazonaws\.com$/, "Amazon SES"], [/\.pphosted\.com$/, "Proofpoint"], [/\.mimecast\./, "Mimecast"],
];
const sinPunto = (t: string) => t.trim().toLowerCase().replace(/\.$/, "");
const buscar = (tabla: [RegExp, string][], nombres: string[]) => [...new Set(nombres.flatMap((n) => tabla.find(([re]) => re.test(sinPunto(n)))?.[1] ?? []))];

/** Frases cortas sobre lo que dicen los registros. Solo afirma lo que el registro muestra. */
export function lecturaDelDominio(r: ResumenDns): string[] {
    if (r.noExiste) return ["Ese nombre no existe en el DNS: puede que el dominio no esté inscrito, haya vencido o esté mal escrito."];
    const v = (t: TipoResumen) => (r.registros[t] ?? []).map((x) => x.value), frases: string[] = [];
    const zona = buscar(ZONA, v("NS")), mx = v("MX").map((m) => m.replace(/^\d+\s+/, "")), correo = buscar(CORREO, mx);
    if (zona.length) frases.push(`El DNS lo administra ${zona.join(" y ")}: los cambios de registros se hacen ahí.`);
    if (mx.length === 1 && (mx[0] === "" || mx[0] === ".")) frases.push("Declara que no recibe correo (MX nulo).");
    else if (correo.length) frases.push(`El correo lo recibe ${correo.join(" y ")}.`);
    else if (mx.length) frases.push(`El correo lo recibe ${sinPunto(mx[0]!)}.`);
    else if (r.registros.MX) frases.push("No tiene MX: lo normal es que no reciba correo en este nombre.");
    if (r.registros.A && r.registros.AAAA && !v("A").length && !v("AAAA").length) frases.push("No tiene dirección IP: una página web en este nombre no abriría.");
    else if (v("A").length && r.registros.AAAA && !v("AAAA").length) frases.push("Tiene IPv4, pero no IPv6.");
    if (r.registros.TXT && mx.length && !v("TXT").some((t) => /^v=spf1(\s|$)/i.test(t))) frases.push("Recibe correo, pero no tiene SPF: sus mensajes pueden caer en spam. Revísalo en «Correo».");
    return frases;
}

/** Para comparar: sin mayúsculas, comillas, espacios de más ni punto final. */
const igualar = (t: string) => sinPunto(t.replace(/^"|"$/g, "").replace(/\s+/g, " "));

/** Cuántos resolvedores ya entregan el valor esperado (entero, o el servidor sin su prioridad en un MX). */
export function yaLoTienen(nodos: { status: string; records: { value: string }[] }[], esperado: string): number {
    const e = igualar(esperado);
    if (!e) return 0;
    return nodos.filter((n) => n.status === "success" && n.records.some((r) => { const v = igualar(r.value); return v === e || v.replace(/^\d+ /, "") === e; })).length;
}

/** «300» → «5 min». */
export function tiempoTtl(s: number): string {
    if (s < 60) return `${s} s`;
    if (s < 3600) return `${Math.round(s / 60)} min`;
    if (s < 86_400) return `${Math.round(s / 3600)} h`;
    const d = Math.round(s / 86_400); return `${d} ${d === 1 ? "día" : "días"}`;
}
