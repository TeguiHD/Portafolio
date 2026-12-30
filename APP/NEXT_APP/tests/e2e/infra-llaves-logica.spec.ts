import { expect, test } from "@playwright/test";
import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Los argumentos de un programa los puede leer cualquier cuenta del equipo mientras corre. Los guiones que publican le pasan a curl las llaves,
// las claves y el correo de los avisos por un archivo o por la entrada, nunca como argumento.

const INFRA = fileURLToPath(new URL("../../../../infra/", import.meta.url));

/** Lo que un guion le entrega a curl y no debería, por renglón. */
function aLaVista(guion: string) {
    // Los comentarios no cuentan, y un comando partido con «\» es un solo renglón.
    const texto = guion.replace(/^\s*#.*$/gm, "").replace(/\\\n\s*/g, " "), secretas = new Set<string>();
    // Guarda algo secreto la variable que sale de un archivo de llaves, y también la que se arma con otra que ya lo guarda.
    for (let antes = -1; antes !== secretas.size;) {
        antes = secretas.size;
        for (const [, nombre, valor] of texto.matchAll(/(\w+)=\$\(([^]*?)\)(?=[\s;]|$)/g))
            if (/(?:\$PF|\$CF|\.config\/\w+)\/(?!account_id|zone_)/.test(valor!) || [...secretas].some((s) => new RegExp(`\\$\\{?${s}\\b`).test(valor!))) secretas.add(nombre!);
    }
    return texto.split("\n").filter((r) => [...r.matchAll(/\b(?:curl|cf|api) ([^|]*)/g)].some(([, a]) => /\$\((?:cat|tr)\b/.test(a!) || [...secretas].some((s) => new RegExp(`\\$\\{?${s}\\b`).test(a!))));
}

test("las dos maneras de dejar una llave a la vista se notan", () => {
    expect(aLaVista('T=$(cat "$CF/token")\ncf() { curl -sf -H "Authorization: Bearer $T" "$@"; }')).toHaveLength(1);
    expect(aLaVista('curl -sf -H "Authorization: Bearer $(cat "$PF/vigia-token")" https://ejemplo.cl/')).toHaveLength(1);
    expect(aLaVista('PARA=$(tr -d "\\n" < "$PF/aviso-destino")\nMETA=$(python3 -c "print(1)" "$PARA")\ncurl -X PUT https://ejemplo.cl \\\n  -F "metadata=$META"')).toHaveLength(1);
    expect(aLaVista('A=$(cat "$CF/account_id")\nprintf \'Authorization: Bearer %s\\n\' "$(cat "$CF/token")" > "$TMP/cf"\ncurl -H @"$TMP/cf" "https://ejemplo.cl/$A"')).toEqual([]);
});

const guiones = globSync("*/*.sh", { cwd: INFRA }).sort();
test("se revisan todos los guiones", () => { expect(guiones.length).toBeGreaterThan(8); });
for (const g of guiones) test(`${g}: ninguna llave va como argumento`, () => { expect(aLaVista(readFileSync(INFRA + g, "utf8"))).toEqual([]); });
