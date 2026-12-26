import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** Las reglas de diseño que se pueden revisar leyendo el código (están en CLAUDE.md). */
const archivos = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.(css|tsx?)$/.test(f)).map((f) => ({ f, t: readFileSync(`src/${f}`, "utf8") }));
const donde = (r: RegExp, salvo: string[] = []) => archivos.filter((a) => !salvo.some((s) => a.f.endsWith(s))).flatMap((a) => [...a.t.matchAll(r)].map((m) => `${a.f}: ${m[0].slice(0, 90)}`));

test("nada lleva una franja de color a un lado", () => {
    // El conversor de LaTeX reproduce el documento de quien escribe; el escritorio imita la selección de Windows 11 con ::before.
    expect(donde(/border-(left|inline-start): *([2-9]|\d{2})px +solid[^;]*/g, ["latex-to-html.ts"])).toEqual([]);
    expect(donde(/\bborder-(l|s)-([2-9]|\[[2-9]px\])/g, ["latex-to-html.ts"])).toEqual([]);
    expect(donde(/inset [2-9]px 0 0 (var|#)[^;]*/g, ["propuesta-html.ts"])).toEqual([]);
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
