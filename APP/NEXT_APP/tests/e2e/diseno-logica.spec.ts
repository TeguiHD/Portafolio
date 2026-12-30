import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import ts from "typescript";

/** Las reglas de diseño que se pueden revisar leyendo el código (están en CLAUDE.md). */
const archivos = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(css|tsx?)$/.test(f)).map((f) => ({ f, t: readFileSync(`src/${f}`, "utf8") }));
const donde = (r: RegExp, salvo: string[] = []) => archivos.filter((a) => !salvo.some((s) => a.f.endsWith(s))).flatMap((a) => [...a.t.matchAll(r)].map((m) => `${a.f}: ${m[0].slice(0, 90)}`));

test("nada lleva una franja de color a un lado", () => {
    // El conversor de LaTeX reproduce el documento de quien escribe; el escritorio imita la selección de Windows 11 con ::before.
    expect(donde(/border-(left|inline-start): *([2-9]|\d{2})px +solid[^;]*/g, ["latex-to-html.ts"])).toEqual([]);
    expect(donde(/\bborder-(l|s)-([2-9]|\[[2-9]px\])/g, ["latex-to-html.ts"])).toEqual([]);
    expect(donde(/inset [2-9]px 0 0 (var|#)[^;]*/g, ["propuesta-html.ts"])).toEqual([]);
});

test("lo elegido tampoco se marca con una barrita de color dibujada al costado", () => {
    // La misma franja, hecha con ::before: angosta, de color y pegada al borde. El escritorio imita la selección de Windows 11.
    const barritas = archivos.filter((a) => a.f.endsWith(".css") && !a.f.includes("escritorio")).flatMap((a) => [...a.t.matchAll(/([^{}]*::(?:before|after))[^{}]*\{([^}]*)\}/g)]
        .filter(([, , r]) => /(^|[;\s])width: *[2-6]px/.test(r!) && /background: *(var\(--(boton|acento|oro)|#)/.test(r!) && /(left|right|inset-inline-(start|end)): *-?[0-4](px)?[;\s]|inset: *[^;]* 0(px)?;/.test(`${r!};`)).map((m) => `${a.f}: ${m[1]!.trim().slice(-60)}`));
    expect(barritas).toEqual([]);
});

test("ninguna cifra va dibujada solo con el contorno", () => {
    // Números enormes y huecos, con una línea que se desvanece al lado: adorno de plantilla. El escritorio y el blog no entran: ahí el contorno es letra.
    expect(archivos.filter((a) => /modules\/(servicios|sobre-mi|como-se-hizo|portada|fallas|decisiones)\//.test(a.f) && /text-stroke/.test(a.t)).map((a) => a.f)).toEqual([]);
});

test("las preguntas del panel no abren una ventana sobre otra", () => {
    expect(donde(/window\.(confirm|alert|prompt)\(|[^.\w]confirm\("/g)).toEqual([]);
    for (const f of ["confirmar.ts", "identidad.ts"]) { const t = archivos.find((a) => a.f.endsWith(`confirmar/${f}`))!.t; expect(t).toContain("abrirPregunta("); expect(t).not.toContain("showModal"); }
});

test("hay un solo esqueleto de carga", () => {
    // Puede tomar la forma de cada página, para que nada se mueva al llegar los datos, pero con los mismos bloques grises.
    // El punto que late en Seguridad dice «en vivo»: no es un esqueleto.
    const laten = archivos.filter((a) => /animate-pulse(?!-)/.test(a.t) && !/EsqueletoSeccion\.tsx$|admin\/security\/client\.tsx$/.test(a.f));
    expect(laten.filter((a) => !a.t.includes('from "@/modules/admin/armazon/EsqueletoSeccion"')).map((a) => a.f)).toEqual([]);
});

test("una cifra y su unidad no se separan al final de un renglón", () => {
    // En el texto de una página va «62&nbsp;%», no «62 %»: si no, el signo puede quedar solo al comienzo del renglón de abajo.
    const unidad = "(?:%|°C|mm|cm|km|KB|MB|GB|px|min|kg|UF|UTM)(?!\\p{L})", sueltas: string[] = [];
    for (const { f, t } of archivos.filter((a) => a.f.endsWith(".tsx"))) {
        const ve = (x: ts.Node): void => {
            if (ts.isJsxText(x)) {
                const hermanos = (x.parent as ts.JsxElement).children, previo = hermanos[hermanos.indexOf(x) - 1];
                const m = new RegExp(`\\d ${unidad}${previo && ts.isJsxExpression(previo) ? `|^ ${unidad}` : ""}`, "u").exec(x.text); if (m) sueltas.push(`${f}: ${x.text.slice(Math.max(0, m.index - 30), m.index + 12).trim()}`);
            }
            ts.forEachChild(x, ve);
        };
        ve(ts.createSourceFile(f, t, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    }
    expect(sueltas).toEqual([]);
});
