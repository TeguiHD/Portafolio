import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Al pasar de una página a otra sin recargar, los estilos de la anterior siguen cargados. Si dos secciones usan la misma
 * clase, la segunda se ve distinta según de dónde se venga: el 26-12-2026 «.pt svg» de la portada inflaba los botones de
 * los juegos, y al recargar se arreglaba solo.
 */
const RAIZ = join(process.cwd(), "src");
const archivos = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "generated" ? [] : archivos(join(d, e.name))) : e.name.endsWith(".css") ? [join(d, e.name)] : []));
const limpio = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Secciones que comparten estilos a propósito: cada familia cuenta como una sola. */
const FAMILIAS: [RegExp, string][] = [
    [/^modules\/juegos\//, "juegos"], [/^modules\/temporadas\//, "temporadas"], [/^(components\/tools|app\/herramientas|app\/insertar)\//, "herramientas"],
    [/^(app\/admin|modules\/admin)\//, "panel"], [/^modules\/escritorio\//, "escritorio"], [/^modules\/investigacion\//, "investigacion"], [/^modules\/ia\//, "ia"],
];
/** Clases del armazón del sitio, hechas para que cada página las ajuste. */
const COMUNES = new Set(["viva", "boton", "ancho", "viva-portada", "nb", "nb-marca", "nb-oculta", "mq", "par-texto", "sm", "jg-texto", "ia-oculto", "ia-opciones", "plano"]);
const familia = (ruta: string) => FAMILIAS.find(([re]) => re.test(ruta))?.[1] ?? ruta.split("/").slice(0, 2).join("/");

test("ninguna clase la definen dos secciones distintas del sitio", () => {
    const donde = new Map<string, Set<string>>();
    for (const f of archivos(RAIZ)) {
        const de = familia(f.slice(RAIZ.length + 1));
        for (const [, crudo] of limpio(f).matchAll(/([^{}]+)\{/g)) {
            const regla = crudo!.trim(); if (regla.startsWith("@") || /^(from|to|[\d.]+%)/.test(regla)) continue;
            for (const s of regla.split(/,(?![^(]*\))/)) {
                const c = /^(?:(?:\.viva|:root\S*)\s+)*\.([a-z][a-z0-9-]*)/.exec(s.trim())?.[1];
                if (c && !COMUNES.has(c)) donde.set(c, (donde.get(c) ?? new Set()).add(de));
            }
        }
    }
    expect([...donde].filter(([, d]) => d.size > 1).map(([c, d]) => `.${c}: ${[...d].sort().join(" y ")}`).sort()).toEqual([]);
});

test("#inicio es el encabezado de todas las páginas: ninguna hoja le da estilo sin decir de cuál habla", () => {
    // El 27-12-2026 la portada le ponía el alto de la pantalla, y al volver de ella Lo que ha fallado, Servicios o Juegos quedaban con un vacío.
    const malas = archivos(RAIZ).flatMap((f) => [...limpio(f).matchAll(/([^{}]+)\{/g)].flatMap(([, r]) => r!.split(/,(?![^(]*\))/)).filter((s) => /#inicio(?![\w.-])/.test(s.replace(/:(is|not)\([^)]*\)/g, ""))).map((s) => `${f.slice(RAIZ.length + 1)}: ${s.trim()}`));
    expect(malas).toEqual([]);
});

test("ninguna animación con el mismo nombre hace dos cosas distintas", () => {
    const cuerpos = new Map<string, Map<string, string>>();
    for (const f of archivos(RAIZ)) for (const [, n, cuerpo] of limpio(f).matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
        const m = cuerpos.get(n!) ?? new Map<string, string>(); m.set(cuerpo!.replace(/\s+/g, ""), f.slice(RAIZ.length + 1)); cuerpos.set(n!, m);
    }
    expect([...cuerpos].filter(([, m]) => m.size > 1).map(([n, m]) => `${n}: ${[...m.values()].sort().join(" y ")}`).sort()).toEqual([]);
});

/** El 26-12-2026 un interruptor nuevo del panel tomó una clase que ya existía y le tapó la casilla a la hoja de atajos. */
test("en el panel, cada clase se define una sola vez", () => {
    const donde = new Map<string, string[]>();
    for (const f of archivos(RAIZ).filter((x) => familia(x.slice(RAIZ.length + 1)) === "panel")) {
        let hondo = 0, previo = "";
        for (const c of limpio(f)) {
            if (c === "{") { const s = previo.trim(); if (hondo === 0 && /^\.[a-z][\w-]*$/.test(s)) donde.set(s, [...(donde.get(s) ?? []), f.slice(RAIZ.length + 1)]); hondo++; previo = ""; }
            else if (c === "}") { hondo--; previo = ""; } else previo += c;
        }
    }
    expect(donde.size).toBeGreaterThan(50);
    expect([...donde].filter(([, d]) => d.length > 1).map(([c, d]) => `${c}: ${d.join(" y ")}`).sort()).toEqual([]);
});

test("una variable registrada con @property no la usa otra sección", () => {
    // @property vale para todo el documento: el 26-12-2026 «--w» del modo escritorio, que no se hereda, dejaba gigantes las cartas del Solitario.
    const css = archivos(RAIZ).map((f) => [familia(f.slice(RAIZ.length + 1)), limpio(f)] as const), mal: string[] = [];
    for (const [de, texto] of css) for (const [, nombre] of texto.matchAll(/@property\s+(--[\w-]+)/g))
        for (const [otra, t] of css) if (otra !== de && new RegExp(`${nombre}(?![\\w-])`).test(t)) mal.push(`${nombre} (${de}): ${otra}`);
    expect([...new Set(mal)].sort()).toEqual([]);
});

/** «:is(> a)» no es CSS válido: el navegador bota esa parte sin avisar. El 27-12-2026 dejó los botones de la historia sin responder al toque. */
test("ningún :is, :where o :not parte con «>», «+» o «~»", () => {
    const malos: string[] = [];
    for (const f of archivos(RAIZ)) for (const [grupo] of limpio(f).matchAll(/:(?:is|where|not)\((?:[^(){}]|\((?:[^(){}]|\([^(){}]*\))*\))*\)/g))
        if (/[(,]\s*[>+~]/.test(grupo.replace(/:has\([^()]*\)/g, ""))) malos.push(`${f.slice(RAIZ.length + 1)}: ${grupo}`);
    expect(malos).toEqual([]);
});

test("lo que se dibuja recién al acercarse no es a la vez un contenedor", () => {
    // En Firefox los dos juntos dan otro alto al salir de la pantalla: el 28-12-2026 el calendario de Feriados se encogía 1.450 px y la página saltaba.
    const de = (prop: RegExp) => archivos(RAIZ).flatMap((f) => [...limpio(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , c]) => prop.test(c!)).flatMap(([, r]) => r!.split(/,(?![^(]*\))/).map((s) => {
        const ultimo = s.trim().split(/\s*[>+~]\s*|\s+/).at(-1)!.replace(/:(is|not|has|where)\([^)]*\)/g, ""); return /\.([a-z][\w-]*)/.exec(ultimo)?.[1] ?? "";
    }))).filter(Boolean);
    const diferidos = de(/content-visibility:\s*auto/), contenedores = new Set(de(/container-type:\s*(inline-)?size|container:[^;]*\/\s*(inline-)?size/));
    expect(diferidos.length).toBeGreaterThan(3); expect(contenedores.size).toBeGreaterThan(15);
    expect(diferidos.filter((c) => contenedores.has(c))).toEqual([]);
});
