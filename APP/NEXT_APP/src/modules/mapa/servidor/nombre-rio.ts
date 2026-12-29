import localidades from "../datos/localidades.json" with { type: "json" };

const plana = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const CHICAS = new Set(["en", "de", "del", "la", "las", "los", "el", "y", "antes", "junta", "con"]);
/** Nombres propios que no aparecen en la lista. */
const PROPIOS = ["Agustín", "Andrés", "Concepción", "Inés", "José", "Julián", "Lucía", "María", "Martín", "Nicolás", "Ramón", "Sebastián", "Tomás", "Unión"];
let conTilde: Map<string, string> | undefined, palabras: Map<string, string> | undefined;
/** Cada palabra como se escribe más veces en la lista: «copiapo» es «Copiapó», «agustin» es «Agustín». */
function porPalabra(): Map<string, string> {
    const veces = new Map<string, Map<string, number>>();
    for (const [n] of localidades as unknown as [string][]) for (const p of n.split(/\s+/)) { const k = plana(p), v = veces.get(k) ?? new Map<string, number>(); v.set(p, (v.get(p) ?? 0) + 1); veces.set(k, v); }
    return new Map([...PROPIOS.map((p) => [plana(p), p] as const), ...[...veces].map(([k, v]) => [k, [...v].reduce((a, b) => (b[1] > a[1] ? b : a))[0]] as const)]);
}
/** La fuente escribe «rio choapa en cuncumen». Las tildes salen de la lista de localidades, por el nombre entero o por palabra; lo que no está ahí queda como viene. */
export function nombreRio(n: string): { rio: string; en: string } {
    conTilde ??= new Map((localidades as unknown as [string][]).map(([x]) => [plana(x), x]));
    const propio = (s: string) => conTilde!.get(plana(s)) ?? s.split(" ").map((p) => { const q = p.toLowerCase(), t = (palabras ??= porPalabra()).get(plana(q)) ?? q; return plana(q) === "rio" ? "Río" : CHICAS.has(q) ? q : t.charAt(0).toUpperCase() + t.slice(1); }).join(" ");
    const m = /^(.+?)\s+(en|antes junta(?: con)?)\s+(.+)$/i.exec(n.trim());
    if (!m) return { rio: propio(n.trim()), en: "" };
    return { rio: propio(m[1]!), en: `${/^en$/i.test(m[2]!) ? "" : "antes de la junta con "}${propio(m[3]!)}` };
}
