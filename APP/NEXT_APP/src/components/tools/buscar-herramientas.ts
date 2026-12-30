import { aUnError, palabras } from "@/lib/buscar";
import type { PublicToolCatalogEntry } from "@/lib/tool-registry";

/** Las que no dicen qué se necesita. */
const VACIAS = new Set("a al algo como con cual cuando cuanto cuantos cuanta de del desde donde e el en es esta este esto hacer hago la las le lo los me mi mis mucho muy necesito no o online pa para por puedo que quiero se si sin solo su sus tu un una uno unos varias varios y ya gratis hay".split(" "));
/** Palabras que en la calle son la misma. Cada una vale por las otras de su grupo. */
const IGUALES = "foto fotografia imagen jpg png|achicar reducir comprimir|juntar unir combinar|sacar quitar borrar extraer|clave contraseña password|link enlace url|wasap wsp guasap whatsapp|tapar censurar ocultar|crear generar|pasar convertir transformar|repartir dividir|hoja pagina|girar rotar voltear|pega trabajo empleo|prueba examen|despido despidieron despedir echaron";

/** La raíz, a ojo: «comprimir», «comprime» y «comprimida» quedan iguales; «foto» y «fotos» también. */
const raiz = (p: string) => {
    const singular = p.length > 3 ? p.replace(/([^aeiou])es$|s$/, "$1") : p;
    return singular.length > 4 ? singular.replace(/(?:[aei]dor[ae]?|ieron|aron|iendo|ando|[ai]d[ao]|[aei]r|[aeo])$/, "") : singular.replace(/^(..+)[aeo]$/, "$1");
};
/** Cómo suena: con esto «finikito» y «finiquito» son la misma. */
const sonido = (p: string) => p.replace(/qu|k/g, "c").replace(/c(?=[ei])|z/g, "s").replace(/v/g, "b").replace(/ll/g, "y").replace(/h/g, "");
const GRUPO = new Map(IGUALES.split("|").flatMap((g) => { const r = palabras(g).map(raiz); return r.map((x) => [x, r] as const); }));

const NOMBRE = 10;
interface Campo { p: string; r: string; v: number }
const listas = new WeakMap<PublicToolCatalogEntry, Campo[]>();
/** Las palabras de una herramienta, cada una una vez y con lo que vale: en el nombre o en su dirección, entre las otras con que se la busca o en su descripción. */
function campos(t: PublicToolCatalogEntry): Campo[] {
    const ya = listas.get(t);
    if (ya) return ya;
    const m = new Map<string, Campo>();
    for (const [texto, v] of [[`${t.name} ${t.slug}`, NOMBRE], [t.alias ?? "", 6], [`${t.description} ${t.category}`, 3]] as const)
        for (const p of palabras(texto)) if (!m.has(p)) m.set(p, { p, r: raiz(p), v });
    const l = [...m.values()];
    listas.set(t, l);
    return l;
}

/** Qué tan bien calza (`q`, de 0 a 1), lo que vale según dónde (`v`) y en qué lugar del nombre está (−1: no está en el nombre). */
interface Calce { q: number; v: number; lugar: number }
const NADA: Calce = { q: 0, v: 0, lugar: -1 };
function calce(l: Campo[], cuanto: (c: Campo) => number): Calce {
    let m = NADA;
    l.forEach((c, i) => { const q = cuanto(c), v = q && c.v * (0.4 + 0.6 * q); if (v > m.v) m = { q, v, lugar: c.v === NOMBRE ? i : -1 }; });
    return m;
}

/**
 * Las herramientas que responden a lo escrito, la mejor primero; sin nada escrito, todas y en su orden. No hace falta que
 * calcen todas las palabras: manda la que menos herramientas comparten («finiquito» dice más que «calcular») y, con dos o
 * más, quedan fuera las que calzan mucho peor que la primera o con menos de `minimo` de lo escrito. El orden también cuenta: «pdf a foto» no es «foto a pdf».
 */
export function buscarHerramientas(tools: PublicToolCatalogEntry[], consulta: string, minimo = 0.34): PublicToolCatalogEntry[] {
    if (!consulta.trim()) return tools;
    const todas = [...new Set(palabras(consulta.replace(/\bwi[ -]fi\b/gi, "wifi")))], utiles = todas.filter((p) => !VACIAS.has(p)), ps = utiles.length ? utiles : todas;
    const van = tools.map((t) => ({ t, v: 0, q: 0, lugar: -1, enOrden: true }));
    ps.forEach((p, i) => {
        const r = raiz(p), iguales = GRUPO.get(r) ?? [], ultima = i === ps.length - 1, s = sonido(p);
        // La última puede estar a medio escribir: calza por su comienzo y vale según cuánto lleva.
        let c = van.map((x) => calce(campos(x.t), (k) => k.p === p ? 1 : k.r === r ? 0.95 : iguales.includes(k.r) ? 0.8 : (ultima || p.length > 3) && k.p.startsWith(p) ? (0.8 * p.length) / k.p.length : 0));
        // Solo si no está en ninguna parte tal como se escribió: un error de tecleo, de oído o un trozo de otra palabra.
        if (!c.some((x) => x.v)) c = van.map((x) => calce(campos(x.t), (k) => (p.length > 4 ? k.p.length > 3 && aUnError(s, sonido(k.p)) : p.length > 2 && s === sonido(k.p)) || (p.length > 2 && k.p.includes(p)) ? 0.6 : 0));
        const peso = Math.log(1 + tools.length / (c.filter((x) => x.v).length || 1));
        van.forEach((x, j) => {
            const { q, v, lugar } = c[j]!;
            if (!v) return;
            if (lugar >= 0) { if (lugar < x.lugar) x.enOrden = false; x.lugar = lugar; }
            x.v += v * peso; x.q += q / ps.length;
        });
    });
    for (const x of van) x.v *= x.q * (x.enOrden ? 1.05 : 1);
    const mejor = Math.max(...van.map((x) => x.v));
    return van.filter((x) => x.v > 0 && (ps.length === 1 || (x.q >= minimo && x.v >= mejor * 0.3))).sort((a, b) => b.v - a.v).map((x) => x.t);
}

/** Suma a cada herramienta las palabras de sus frases que no están ya en ella, una vez cada una: es lo que baja al navegador. */
export function conFrases(tools: PublicToolCatalogEntry[], frases: Readonly<Record<string, { primaryKeyword: string; secondaryKeywords: readonly string[] } | undefined>>): PublicToolCatalogEntry[] {
    return tools.map((t) => {
        const f = frases[t.slug];
        if (!f) return t;
        const tiene = new Set(palabras(`${t.name} ${t.slug} ${t.alias ?? ""}`).map(raiz)), mas: string[] = [];
        for (const p of palabras([f.primaryKeyword, ...f.secondaryKeywords].join(" "))) if (!VACIAS.has(p) && !tiene.has(raiz(p))) { tiene.add(raiz(p)); mas.push(p); }
        return mas.length ? { ...t, alias: [t.alias, ...mas].filter(Boolean).join(" ") } : t;
    });
}
