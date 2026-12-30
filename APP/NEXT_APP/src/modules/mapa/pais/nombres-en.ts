/** Qué países nombra un texto en inglés. Para las fuentes que los escriben por su nombre y no por su código. */
import archivo from "../datos/paises.json" with { type: "json" };

/** Como los escriben el CDC, Ember y otros, si no calza con el nombre que trae el sistema. */
const OTROS: Record<string, string> = {
    "democratic republic of the congo": "CD", "democratic republic of congo": "CD", "republic of the congo": "CG", congo: "CG", "ivory coast": "CI", "cote d'ivoire": "CI", turkey: "TR", turkiye: "TR", burma: "MM", myanmar: "MM", "the gambia": "GM", "the bahamas": "BS",
    czechia: "CZ", "czech republic": "CZ", eswatini: "SZ", "cape verde": "CV", "cabo verde": "CV", "timor-leste": "TL", "east timor": "TL", "north macedonia": "MK", palestine: "PS", "west bank": "PS", "hong kong": "HK", macao: "MO", macau: "MO", "saint martin": "MF", "bosnia and herzegovina": "BA",
    "trinidad and tobago": "TT", "antigua and barbuda": "AG", "saint kitts and nevis": "KN", "saint lucia": "LC", "saint vincent and the grenadines": "VC", "sao tome and principe": "ST", "turks and caicos islands": "TC", "u.s. virgin islands": "VI", "british virgin islands": "VG", "wallis and futuna": "WF", "saint pierre and miquelon": "PM",
    // No son países de la lista, pero su nombre trae el de uno que sí.
    "northern ireland": "", "new mexico": "",
};
const llano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘`]/g, "'").toLowerCase();
const regex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let lista: { r: RegExp; iso: string }[] | undefined;
/** De más largo a más corto: así «Papua New Guinea» no cuenta también como Guinea. */
function nombres() {
    if (lista) return lista;
    const en = new Intl.DisplayNames("en", { type: "region" }), todos = new Map(Object.entries(OTROS));
    for (const iso of Object.keys(archivo.cajas)) { const n = en.of(iso); if (n && n !== iso) { const k = llano(n).replace(/ & /g, " and ").replace(/^st\. /, "saint "); if (!todos.has(k)) todos.set(k, iso); } }
    return (lista = [...todos].sort((a, b) => b[0].length - a[0].length).map(([n, iso]) => ({ iso, r: new RegExp(`(?<![\\p{L}])${regex(n)}(?![\\p{L}])`, "gu") })));
}
/** Los nombrados, sin repetir. `resto`: lo que queda del texto al sacarlos. */
export function separaPaises(texto: string): { son: string[]; resto: string } {
    let t = llano(texto).slice(0, 12_000).replace(/ & /g, " and ").replace(/\bst\. /g, "saint "); const son = new Set<string>();
    for (const { r, iso } of nombres()) t = t.replace(r, () => { if (iso) son.add(iso); return " "; });
    return { son: [...son], resto: t };
}
export const paisesEn = (texto: string): string[] => separaPaises(texto).son;
