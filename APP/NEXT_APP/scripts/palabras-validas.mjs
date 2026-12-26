#!/usr/bin/env node
/**
 * Las palabras de cinco letras que acepta «Cinco letras»: salen del diccionario libre de español de Chile (RLA-ES, el mismo de
 * LibreOffice y Firefox) con todas sus formas, sin tildes y con la ñ aparte. Escribe src/modules/juegos/palabra/validas.ts.
 *
 *   node scripts/palabras-validas.mjs [/usr/share/hunspell/es_CL]
 *
 * El diccionario: https://github.com/sbosio/rla-es, con licencia LGPL 3, GPL 3 o MPL 1.1.
 */
import { readFileSync, writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? "/usr/share/hunspell/es_CL";
const leer = (f) => { const b = readFileSync(f), t = b.toString("utf8"); return t.includes("�") ? b.toString("latin1") : t; };
/** «Ñandú» → «ñandu»: la ñ es otra letra; las tildes y la diéresis, no. */
export const plana = (s) => s.toLowerCase().normalize("NFD").replace(/n\u0303/g, "ñ").replace(/[\u0300-\u036f]/g, "").normalize("NFC");

/** Las reglas del archivo .aff: por cada letra, qué se quita, qué se agrega y a qué palabras se aplica. */
export function reglas(aff) {
    const r = new Map();
    for (const l of aff.split(/\r?\n/)) {
        const [tipo, letra, quita, pone, donde] = l.split(/\s+/);
        if ((tipo !== "SFX" && tipo !== "PFX") || donde === undefined || /^[YN]$/.test(quita)) continue;
        const pega = pone.split("/")[0], sufijo = tipo === "SFX", fin = donde === "." ? "" : donde;
        if (!r.has(letra)) r.set(letra, { sufijo, casos: [] });
        r.get(letra).casos.push({ mas: pone.split("/")[1] ?? "", quita: quita === "0" ? "" : quita, pone: pega === "0" ? "" : pega, si: new RegExp(sufijo ? `${fin}$` : `^${fin}`) });
    }
    return r;
}
export function formas(raiz, letras, r, nivel = 0) {
    const sale = [raiz], prefijos = [];
    for (const l of letras) {
        const x = r.get(l); if (!x) continue;
        for (const c of x.casos) {
            if (!c.si.test(raiz)) continue;
            if (x.sufijo) { if (raiz.endsWith(c.quita)) { const f = raiz.slice(0, raiz.length - c.quita.length) + c.pone; sale.push(...(c.mas && !nivel ? formas(f, c.mas, r, 1) : [f])); } }
            else prefijos.push(c);
        }
    }
    for (const c of prefijos) for (const s of [...sale]) if (s.startsWith(c.quita)) sale.push(c.pone + s.slice(c.quita.length));
    return sale;
}
export function validas(dic, aff) {
    const r = reglas(aff), v = new Set();
    for (const l of dic.split(/\r?\n/).slice(1)) {
        const [raiz, letras = ""] = l.split(/[\t ]/)[0].split("/");
        // Con mayúscula son nombres propios: no valen.
        if (!raiz || raiz !== raiz.toLowerCase()) continue;
        for (const f of formas(raiz, letras, r)) { const p = plana(f); if (/^[a-zñ]{5}$/.test(p)) v.add(p); }
    }
    return [...v].sort((a, b) => a.localeCompare(b, "es"));
}

if (process.argv[1]?.endsWith("palabras-validas.mjs")) {
    const v = validas(leer(`${BASE}.dic`), leer(`${BASE}.aff`));
    if (process.env.SOLO_LISTA) { process.stdout.write(v.join("\n")); process.exit(0); }
    // Por sus dos primeras letras: «ab» y después los tres que siguen, pegados. Pesa la mitad que la lista.
    const grupos = new Map(); for (const p of v) { const k = p.slice(0, 2); grupos.set(k, (grupos.get(k) ?? "") + p.slice(2)); }
    const texto = [...grupos].map(([k, t]) => k + t).join(" ");
    writeFileSync(new URL("../src/modules/juegos/palabra/validas.ts", import.meta.url), `/**
 * ${v.length} palabras de cinco letras que se aceptan como intento, con todas sus formas y sin tildes. Hecho por
 * scripts/palabras-validas.mjs con el diccionario RLA-ES de español de Chile (https://github.com/sbosio/rla-es; LGPL 3, GPL 3 o
 * MPL 1.1). Cada grupo es el comienzo de dos letras y después, de a tres, cómo termina cada una.
 */
export const VALIDAS =
    "${texto}";
`);
    console.log(`${v.length} palabras, ${Math.round(texto.length / 1024)} KB`);
}
