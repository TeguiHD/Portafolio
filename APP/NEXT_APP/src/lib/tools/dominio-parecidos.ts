/**
 * Dominios que se confunden con el tuyo: los nombres que alguien inscribiría para hacerse pasar por ti. Lógica pura: arma la
 * lista; si existen o no se pregunta aparte. Un parecido que existe puede ser de otra empresa sin ninguna mala intención.
 */
export const MAX_PARECIDOS = 80;
export interface Parecido { dominio: string; motivo: string }

/** Terminaciones de dos partes que se inscriben como una sola. No es la lista completa: cubre las de esta zona y las más comunes. */
const DOBLES = new Set(["gob.cl", "gov.cl", "co.uk", "org.uk", "com.au", "co.nz", "com.es", ...["ar", "br", "mx", "pe", "co", "bo", "uy", "py", "ec", "ve"].flatMap((p) => ["com", "org", "net", "edu", "gob", "gov"].map((t) => `${t}.${p}`))]);

/** «www.tienda.ejemplo.cl» → ejemplo.cl. `null` si no es un dominio que se pueda inscribir. */
export function partirDominio(host: string): { nombre: string; sufijo: string; dominio: string } | null {
    const p = host.trim().toLowerCase().replace(/\.$/, "").split(".");
    if (p.length < 2 || p.some((x) => !/^[a-z0-9-]{1,63}$/.test(x)) || !/^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(p.at(-1)!)) return null;
    const n = DOBLES.has(p.slice(-2).join(".")) ? 2 : 1, nombre = p.at(-n - 1);
    if (!nombre) return null;
    const sufijo = p.slice(-n).join(".");
    return { nombre, sufijo, dominio: `${nombre}.${sufijo}` };
}

const TERMINACIONES = ["cl", "com", "net", "org", "co", "online", "shop", "store", "site", "info", "app", "top", "xyz", "website"];
const SE_VEN: [string, string][] = [["o", "0"], ["0", "o"], ["l", "1"], ["1", "l"], ["i", "l"], ["l", "i"], ["i", "1"], ["m", "rn"], ["rn", "m"], ["w", "vv"], ["n", "m"], ["u", "v"], ["g", "q"], ["e", "3"], ["s", "5"]];
const SUENAN: [string, string][] = [["b", "v"], ["v", "b"], ["s", "z"], ["z", "s"], ["c", "s"], ["c", "k"], ["k", "c"], ["qu", "k"], ["y", "i"], ["i", "y"], ["ll", "y"], ["h", ""]];
const PALABRAS = ["pagos", "cl", "chile", "oficial", "clientes", "ayuda", "web", "tienda"];
const TECLADO = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const cambios = (n: string, pares: [string, string][]) => pares.flatMap(([de, a]) => {
    const r: string[] = [];
    for (let i = n.indexOf(de); i >= 0; i = n.indexOf(de, i + 1)) r.push(n.slice(0, i) + a + n.slice(i + de.length));
    return r;
});

/** `legible`: el dominio con sus tildes y eñes, si el que se escribió las traía (xn--…). */
export function parecidos(dominio: string, legible?: string): Parecido[] {
    const d = partirDominio(dominio);
    if (!d) return [];
    const { nombre: n, sufijo } = d, con = (x: string, s = sufijo) => `${x}.${s}`, letras = [...n];
    const grupos: [string, string[]][] = [["otra terminación", TERMINACIONES.map((t) => con(n, t))]];
    const llano = legible ? (partirDominio(legible.normalize("NFD").replace(/\p{M}/gu, ""))?.nombre ?? "") : "";
    if (llano) grupos.push(["sin tilde ni eñe", [con(llano), con(llano, "com")]]);
    if (!n.startsWith("xn--") && n.length > 2) {
        grupos.push(["palabra agregada", PALABRAS.flatMap((p) => [con(`${n}-${p}`), con(n + p, "com"), con(n + p)])]);
        if (n.includes("-")) grupos.push(["sin el guion", [con(n.replaceAll("-", "")), con(n.replaceAll("-", ""), "com")]]);
    }
    if (!n.startsWith("xn--") && n.length > 3) {
        grupos.push(
            ["letra que se ve igual", cambios(n, SE_VEN).map((x) => con(x))],
            ["falta una letra", letras.map((_, i) => con(n.slice(0, i) + n.slice(i + 1)))],
            ["letras cambiadas de orden", letras.slice(1).map((_, i) => con(n.slice(0, i) + n[i + 1] + n[i] + n.slice(i + 2)))],
            ["letra repetida", letras.map((l, i) => con(n.slice(0, i) + l + n.slice(i)))],
            ["suena igual", cambios(n, SUENAN).map((x) => con(x))],
            ["con guion", letras.slice(1).map((_, i) => con(`${n.slice(0, i + 1)}-${n.slice(i + 1)}`))],
            ["letra vecina en el teclado", letras.flatMap((l, i) => { const f = TECLADO.find((t) => t.includes(l)); if (!f) return []; const k = f.indexOf(l); return [f[k - 1], f[k + 1]].flatMap((v) => (v ? [con(n.slice(0, i) + v + n.slice(i + 1))] : [])); })],
        );
    }
    // Se saca uno de cada grupo por vuelta, para que un nombre largo no llene la lista con un solo tipo.
    const visto = new Set([d.dominio]), r: Parecido[] = [];
    for (let v = 0; r.length < MAX_PARECIDOS && grupos.some(([, g]) => v < g.length); v++) for (const [motivo, g] of grupos) {
        const x = g[v];
        if (r.length >= MAX_PARECIDOS || !x || visto.has(x)) continue;
        visto.add(x);
        const etiqueta = x.slice(0, x.indexOf("."));
        if (etiqueta.length > 63 || /^-|-$/.test(etiqueta) || (etiqueta.includes("--") && !etiqueta.startsWith("xn--"))) continue;
        r.push({ dominio: x, motivo });
    }
    return r;
}
