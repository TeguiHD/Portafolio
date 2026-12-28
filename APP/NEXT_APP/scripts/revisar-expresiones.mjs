// Busca expresiones regulares que se puedan trabar con un texto preparado (ReDoS, CWE-1333): saca todas las del código y a
// cada una le da textos armados con sus propias piezas. Si al doblar el largo el tiempo se cuadruplica, la muestra.
// uso: node scripts/revisar-expresiones.mjs [carpeta o archivo…]   (sin nada: lo que corre en el servidor)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import vm from "node:vm";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const RAIZ = new URL("..", import.meta.url).pathname, LARGO = 6_000, SOSPECHA_MS = 1.2, LENTA_MS = 25;
/** Lo que lee texto de afuera en el servidor o en un Worker: ahí una expresión lenta deja a todos esperando. */
const SERVIDOR = ["src/proxy.ts", "src/app/api", "src/services", "src/modules/pulse/lib", "src/lib/empleos", "src/lib/indice", "src/lib/amigo-secreto", "src/lib/plan", "src/lib/carta", "src/lib/repaso", "src/modules/ia/subraya", "src/lib/html-ajeno.ts", "src/lib/correo-valido.ts", "src/lib/ip-cliente.ts", "src/lib/quotation-sanitizer.ts", "../../infra"];
/** Lentas con un texto enorme que nunca les llega. Cada archivo, con lo que lo impide. */
const ACOTADAS = {
    "src/app/api/pulse/placeholder/route.ts": "el título se corta en 120 letras",
    "src/app/api/indice/revisar/route.ts": "la dirección tiene 300 letras como máximo",
    "src/app/api/quotations/chat/route.ts": "lee la respuesta de la IA, que tiene tope",
    "src/lib/carta/leer.ts": "lee tramos de 110 letras alrededor de cada fecha y cada plazo",
    "src/lib/repaso/preguntas.ts": "lee una frase, con los espacios ya de a uno",
    "src/modules/ia/subraya/pasajes.ts": "mira el final de un pedazo de frase",
    "src/lib/amigo-secreto/enlaces.ts": "recibe la dirección del propio sitio",
    "src/lib/empleos/calce.ts": "recibe frases de 2.000 letras como máximo",
    "src/lib/empleos/cambios.ts": "lee la respuesta de la IA, que tiene tope",
    "src/lib/empleos/cv-texto.ts": "cada línea se corta en 2.000 letras",
    "src/lib/empleos/oferta.ts": "los espacios ya vienen de a uno y cada línea se corta en 2.000 letras",
    "src/lib/empleos/portales.ts": "cada aviso se corta en 12.000 letras y sus partes en 260",
    "src/lib/empleos/que-buscar.ts": "lee el título del CV propio",
    "src/lib/empleos/revision-cv.ts": "lee el CV propio",
    "src/lib/indice/dimensiones.ts": "la usa un guion que se corre a mano",
    "src/lib/plan/reglas.ts": "mide el largo primero",
    "src/lib/quotation-sanitizer.ts": "lee lo que escribe el dueño en el panel",
    "src/modules/pulse/lib/news-service.ts": "el titular y el resumen se cortan en 400 letras",
    "src/modules/pulse/lib/nota-texto.ts": "un punto tiene 320 letras como máximo",
    "src/services/cv-ai.ts": "lee el CV propio o la respuesta de la IA",
    "src/services/empleos/lectura.ts": "lee la respuesta de la IA, que tiene tope",
    "src/services/ocr-service.ts": "lee la respuesta de la IA, que tiene tope",
    "../../infra/aviso-contacto/mime.mjs": "el correo ya pasó por la revisión del formulario",
    "../../infra/ia-lapiz/worker.mjs": "lee la respuesta de la IA, que tiene tope",
};
const GENERALES = ["a", "A", "1", " ", "\n", ".", "-", "<", "@", "\"", ",", "/"];

function archivos(ruta) {
    if (statSync(ruta).isFile()) return /\.(?:ts|tsx|mjs|js)$/.test(ruta) && !ruta.endsWith(".d.ts") ? [ruta] : [];
    return readdirSync(ruta).flatMap((n) => (/^(?:node_modules|generated|\.)/.test(n) ? [] : archivos(join(ruta, n))));
}
/** Las expresiones literales y las que se arman con un texto fijo. */
function expresiones(ts, ruta) {
    const texto = readFileSync(ruta, "utf8"), f = ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, true, ruta.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), salida = [];
    const anotar = (n, fuente, marcas) => salida.push({ ruta, linea: f.getLineAndCharacterOfPosition(n.getStart()).line + 1, fuente, marcas });
    const ver = (n) => {
        if (n.kind === ts.SyntaxKind.RegularExpressionLiteral) { const fin = n.text.lastIndexOf("/"); anotar(n, n.text.slice(1, fin), n.text.slice(fin + 1)); }
        else if (ts.isNewExpression(n) && n.expression.getText() === "RegExp" && n.arguments?.[0] && ts.isStringLiteralLike(n.arguments[0])) anotar(n, n.arguments[0].text, n.arguments[1] && ts.isStringLiteralLike(n.arguments[1]) ? n.arguments[1].text : "");
        ts.forEachChild(n, ver);
    };
    ver(f); return salida;
}
/** Los trozos literales de la expresión: «<script», «@», «borderline». */
function trozos(fuente) {
    const limpia = fuente.replace(/\\[bBdDwWsSpP](?:\{[^}]*\})?/g, "\0").replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\u[\da-f]{4}|\\x[\da-f]{2}/gi, "\0").replace(/\\(.)/g, "\u0001$1");
    const t = new Set(); let van = "";
    for (let i = 0; i < limpia.length; i++) {
        const c = limpia[i];
        if (c === "\u0001") { van += limpia[++i] ?? ""; continue; }
        if (/[\0()[\]{}|*+?^$.]/.test(c)) { if (van) t.add(van); van = ""; } else van += c;
    }
    if (van) t.add(van);
    return [...t].filter((x) => x.length <= 24).sort((a, b) => b.length - a.length).slice(0, 7);
}
function probar({ fuente, marcas }) {
    const lit = trozos(fuente), sueltos = [...new Set([...lit.flatMap((x) => [x[0], x.at(-1)]), ...GENERALES])].slice(0, 18);
    const bombas = [...new Set([...sueltos, ...lit, ...lit.flatMap((x) => ["a", " ", "1"].flatMap((g) => [x + g, g + x]))])], antes = [...new Set(["", ...lit, ...lit.map((x) => `a${x}`)])].slice(0, 10), despues = ["", "\u0000", " ", ...sueltos.slice(0, 3)];
    const caja = vm.createContext({ fuente, marcas, bombas, antes, despues, LARGO, SOSPECHA_MS, LENTA_MS, ahora: () => performance.now(), peor: null, en: null });
    try {
        vm.runInContext(`(() => {
            const re = new RegExp(fuente, marcas), medir = (t) => { re.lastIndex = 0; const a = ahora(); re.exec(t); return ahora() - a; };
            for (const x of antes) for (const b of bombas) for (const d of despues) {
                const armar = (n) => x + b.repeat(Math.ceil(n / b.length)) + d; en = [x, b, d];
                if (medir(armar(LARGO)) < SOSPECHA_MS || medir(armar(LARGO)) < SOSPECHA_MS) continue;
                const uno = Math.min(medir(armar(LARGO * 2)), medir(armar(LARGO * 2))), dos = medir(armar(LARGO * 4));
                if (dos > LENTA_MS && dos / uno > 2.8) { peor = { ms: dos, veces: dos / uno, con: en }; return; }
            }
        })()`, caja, { timeout: 4000 });
    } catch (e) { if (e.code !== "ERR_SCRIPT_EXECUTION_TIMEOUT") return null; return { ms: 4000, veces: Infinity, con: [...caja.en] }; }
    return caja.peor && { ...caja.peor, con: [...caja.peor.con] };
}

if (!isMainThread) { for (const e of workerData) { const p = probar(e); parentPort.postMessage(p ? { ...e, ...p } : null); } }
else {
    const ts = createRequire(join(RAIZ, "package.json"))("typescript"), dados = process.argv.slice(2);
    const rutas = (dados.length ? dados : SERVIDOR.map((x) => join(RAIZ, x))).flatMap(archivos);
    const vistas = new Map(); for (const e of rutas.flatMap((r) => expresiones(ts, r))) { const k = `${e.marcas}/${e.fuente}`, v = vistas.get(k); if (v) v.donde.push(`${relative(RAIZ, e.ruta)}:${e.linea}`); else vistas.set(k, { ...e, donde: [`${relative(RAIZ, e.ruta)}:${e.linea}`] }); }
    // Las que no repiten nada sin tope no se pueden trabar.
    const lista = [...vistas.values()].filter((e) => /[*+]|\{\d+,\}/.test(e.fuente)), HILOS = 6, malas = [];
    await Promise.all(Array.from({ length: HILOS }, (_, i) => new Promise((listo, falla) => {
        const w = new Worker(new URL(import.meta.url), { workerData: lista.filter((_, j) => j % HILOS === i) });
        w.on("message", (m) => { if (m && (dados.length || m.donde.some((d) => !ACOTADAS[d.replace(/:\d+$/, "")]))) malas.push(m); }); w.on("error", falla); w.on("exit", listo);
    })));
    malas.sort((a, b) => b.ms - a.ms);
    for (const m of malas) console.log(`${m.ms.toFixed(0).padStart(5)} ms con ${(LARGO * 4) / 1000} KB  ${m.donde.join(", ")}\n         /${m.fuente.slice(0, 150)}/${m.marcas}   con ${JSON.stringify(m.con)}`);
    console.log(`${vistas.size} expresiones distintas en ${rutas.length} archivos; ${lista.length} con repeticiones; ${malas.length} se pueden trabar.`);
    process.exitCode = malas.length ? 1 : 0;
}
