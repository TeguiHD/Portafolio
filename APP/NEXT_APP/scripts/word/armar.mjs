/**
 * Arma el motor de «Editar Word» (/herramientas/editar-word): abre, dibuja, edita y guarda un .docx dentro del navegador.
 *
 * El motor es el de «Documents», una de las aplicaciones de HeyPuter/everything (MIT), tomado de un commit fijo. De ahí se usa solo el
 * motor: ni su interfaz, ni su cuenta, ni nada que hable con otro servidor. Pesa 4,7 MB en código y no se copia a este repositorio: aquí está
 * cómo rehacerlo byte por byte. Lo que sale va a ~/.cache/devnico-modelos/, y scripts/modelos-ia.mjs lo publica comprobando su huella.
 *
 *   node scripts/word/armar.mjs [carpeta con el repositorio ya bajado] [carpeta con las letras de scripts/word/letras.py]
 *
 * Antes de escribir nada comprueba:
 * - que el árbol de src/documents sea exactamente el revisado (su huella de git) y que nadie lo haya tocado;
 * - que solo entren archivos del motor y los que están en PERMITIDOS: si una versión nueva arrastrara otra parte, se detiene;
 * - que en lo armado no quede `eval`, `new Function`, ni una dirección de otro servidor fuera de DIRECCIONES.
 *
 * Cambios sobre el original: la dirección de sus letras, que aquí van en su propia carpeta, y lo que hace falta para no dejar solo para
 * leer documentos corrientes (CAMBIOS y regla.js).
 * Las letras de fonts/ se entregan sin tocar, cada una con su licencia; «Noto Sans», que es la de respaldo y siempre se pide, va
 * recortada a los alfabetos latino, griego y cirílico por scripts/word/letras.py (de 4,3 MB a 0,4).
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ORIGEN = "https://github.com/HeyPuter/everything.git";
const COMMIT = "29453aee8ca22aa6128d7eb7a5e91353de000631", ARBOL = "e3e757030b36c10a31289a2531baf2bad791c567";
export const CARPETA = "documentos/word-29453ae";
const AQUI = fileURLToPath(new URL("./", import.meta.url));
const SALIDA = join(process.env.MODELOS_GENERADOS ?? join(homedir(), ".cache/devnico-modelos"), CARPETA);
const PUBLICA = `/ia/${CARPETA}/`;

/** Lo que se cambia del motor, archivo por archivo: cada trozo tiene que estar una sola vez. */
const CAMBIOS = {
    // Las letras que se miden se piden de esta carpeta, y de Noto Sans basta un archivo mínimo con sus datos.
    "src/engine/script-font-size.js": [["['NotoSans.ttf','NotoSans-Italic.ttf']", "['noto-redonda-datos.ttf','noto-cursiva-datos.ttf']"], ['"/fonts/', `"${PUBLICA}fonts/`]],
    // Word escribe «aria-label» y «role» en los íconos que inserta: no dibujan nada, y por eso el documento entero quedaba solo para leer.
    // «paint-order» dice qué se pinta primero, el borde o el relleno: el navegador lo entiende solo.
    "src/engine/svg-images.js": [["const properties = new Set('mask ", "const properties = new Set('paint-order mask "], ["else if (!attributes.has(attr.name)) fail(", "else if (!attributes.has(attr.name) && !/^(?:aria-[a-z]+|role|focusable|data-[a-z-]+)$/.test(attr.name)) fail("]],
    // Muchos programas pintan una celda sin decir la trama; Word lo toma como color liso.
    "src/engine/docx-cell-shading.js": [["pattern = node.getAttributeNS(W, 'val');", "pattern = node.getAttributeNS(W, 'val') ?? 'clear';"]],
    // Una letra declarada dos veces en la tabla: vale la primera. La tabla se guarda tal como venía.
    "src/engine/docx-fonts.js": [["if (explicitAlternatives.has(key)) fail('duplicate font alternatives');\n            explicitAlternatives.set(", "if (!explicitAlternatives.has(key)) explicitAlternatives.set("]],
    // La raya horizontal de Google Docs, Pandoc y Word: se guarda intacta y se dibuja de lado a lado del renglón (regla.js).
    "src/engine/docx.js": [
        ["import { readVmlWatermark, watermarkImagePart } from './vml-watermarks.js';", "import { readVmlWatermark, watermarkImagePart } from './vml-watermarks.js'; import { leerRegla } from 'propio/regla.js';"],
        ["else if (t.namespaceURI === W && t.localName === 'cr') text += '\\v';", "else if (t.namespaceURI === W && t.localName === 'pict' && !context.drawingText && leerRegla(t)) { push(); text = OBJECT; push(); runs.at(-1).vml = { xml: serializeFragment(t), regla: leerRegla(t) }; } else if (t.namespaceURI === W && t.localName === 'cr') text += '\\v';"],
    ],
    "src/engine/layout.js": [
        ["import { inlineDisplayText } from './inline-display-text.js';", "import { inlineDisplayText } from './inline-display-text.js'; import { ubicarRegla } from 'propio/regla.js';"],
        ["if (p.runs[runIndex]?.noteMark) runStyle.noteMark = true;", "if (p.runs[runIndex]?.noteMark) runStyle.noteMark = true; if (p.runs[runIndex]?.vml?.regla) runStyle.regla = p.runs[runIndex].vml.regla;"],
        ["for (const fragment of measured.fragments) fragment.x += shift;", "for (const fragment of measured.fragments) { fragment.x += shift; ubicarRegla(fragment, left, right); }"],
    ],
    "src/engine/canvas-editor.js": [
        ["import { showLink } from './link-appearance.js';", "import { showLink } from './link-appearance.js'; import { pintarRegla } from 'propio/regla.js';"],
        ["setCanvasTextStyle(ctx, fragment);\n                paintTextShadows(ctx, fragment, line.baseline);", "if (fragment.regla) pintarRegla(ctx, fragment, line);\n                setCanvasTextStyle(ctx, fragment);\n                paintTextShadows(ctx, fragment, line.baseline);"],
    ],
    // Las tablas de Pandoc: dos marcas de su estilo que no cambian nada (regla.js).
    "src/engine/docx-tables.js": [
        ["import { checkedCellAlignment } from './cell-alignment.js';", "import { checkedCellAlignment } from './cell-alignment.js'; import { marcasSinEfecto } from 'propio/regla.js';"],
        ["child(supported, 'tblPr'), ['tblCellMar', 'tblBorders', 'shd']);", "child(supported, 'tblPr'), ['tblCellMar', 'tblBorders', 'shd', ...marcasSinEfecto(child(supported, 'tblPr'))]);"],
        ["child(supported, 'trPr'), ['tblHeader']);", "child(supported, 'trPr'), ['tblHeader', ...marcasSinEfecto(child(supported, 'trPr'))]);"],
        ["group.row = properties(rowProperties, rp);", "group.row = properties(rowProperties, rp); delete group.row.alignment;"],
    ],
};

/** Lo que deja letras.py. Si no se dice de dónde sacarlo, se conserva lo que ya estaba. */
const NOTO = ["noto-redonda.woff2", "noto-cursiva.woff2", "noto-redonda-datos.ttf", "noto-cursiva-datos.ttf"], DE_NOTO = process.argv[3] ?? join(SALIDA, "fonts");

const PAQUETES = [
    { nombre: "fflate", version: "0.8.3", sha256: "38c2cd824402407b43153c782274aec2ea83ea688e4aa0b743c5f2c305857d92" },
    { nombre: "bidi-js", version: "1.0.3", sha256: "a7cc59b071f40782b660352e57da68863510c842d93c0f42efe40c1394658cd2" },
    // Solo para las fotos TIFF que traiga un documento: corren en su propio Worker, con el tamaño ya revisado y 15 segundos de tope.
    { nombre: "utif", version: "3.1.0", sha256: "30104fa81f0556b5b60fd5f9695a51e45b48f64abb5226977d02490072128f8a" },
    { nombre: "pako", version: "1.0.11", sha256: "0d4028dc0352a740c30cbfd772917f2744986d42bfa0b06ec7642bffe7ad3941" },
];
/** Lo que el motor pide de fuera de src/engine. Cualquier otro archivo detiene el armado. */
const PERMITIDOS = new Set([
    "src/core/text.js", "src/lib/pdf-export.js", "src/lib/proofing-cache.js", "src/vendor/opentype/opentype.mjs",
    ...["binary", "image", "image-worker", "tiff", "tiff-worker"].map((n) => `src/lib/hwp/${n}.js`),
]);
/** Nombres de espacios XML, enlaces de documentación y una base que no existe («.invalid»): texto, no direcciones que se visiten. */
const DIRECCIONES = new Set(["schemas.openxmlformats.org", "schemas.microsoft.com", "www.w3.org", "schemas.puter.com", "purl.org", "purl.oclc.org", "docx.invalid", "github.com"]);

const sha256 = (d) => createHash("sha256").update(d).digest("hex");
const git = (dir, ...a) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "core.symlinks=false", "-C", dir, ...a], { encoding: "utf8" }).trim();

async function traer(dir) {
    execFileSync("git", ["init", "-q", dir]);
    git(dir, "remote", "add", "origin", ORIGEN);
    // El repositorio entero pesa 1,5 GB: se baja solo la carpeta que se usa.
    git(dir, "sparse-checkout", "set", "--no-cone", "/src/documents/", "/LICENSE");
    git(dir, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", COMMIT);
    git(dir, "checkout", "-q", "FETCH_HEAD");
}

const tmp = await mkdtemp(join(tmpdir(), "word-"));
try {
    let repo = process.argv[2];
    if (!repo) { repo = join(tmp, "repo"); await traer(repo); }
    if (git(repo, "rev-parse", "HEAD") !== COMMIT || git(repo, "rev-parse", "HEAD:src/documents") !== ARBOL) throw new Error("El repositorio no está en el commit revisado");
    if (git(repo, "status", "--porcelain", "--", "src/documents")) throw new Error("src/documents tiene cambios sobre el commit revisado");
    const doc = join(repo, "src/documents");

    for (const p of PAQUETES) {
        const r = await fetch(`https://registry.npmjs.org/${p.nombre}/-/${p.nombre}-${p.version}.tgz`);
        const tgz = Buffer.from(await r.arrayBuffer());
        if (sha256(tgz) !== p.sha256) throw new Error(`${p.nombre}@${p.version}: SHA-256 ${sha256(tgz)}, se esperaba ${p.sha256}`);
        const dir = join(tmp, "node_modules", p.nombre);
        await mkdir(dir, { recursive: true });
        await writeFile(join(tmp, `${p.nombre}.tgz`), tgz);
        execFileSync("tar", ["-xzf", join(tmp, `${p.nombre}.tgz`), "-C", dir, "--strip-components=1", "--no-same-owner"]);
    }

    const armado = join(tmp, "armado");
    const motor = {
        name: "motor",
        setup(b) {
            b.onResolve({ filter: /^motor\// }, (a) => ({ path: join(doc, "src", a.path.slice(6)) }));
            b.onResolve({ filter: /^propio\// }, (a) => ({ path: join(AQUI, a.path.slice(7)) }));
            b.onLoad({ filter: /\.m?js$/ }, async (a) => {
                const suyo = relative(doc, a.path).split(sep).join("/");
                if (suyo.startsWith("..")) return null;
                if (!suyo.startsWith("src/engine/") && !PERMITIDOS.has(suyo)) throw new Error(`Entró un archivo que no es del motor: ${suyo}`);
                let texto = await readFile(a.path, "utf8");
                for (const [antes, ahora] of CAMBIOS[suyo] ?? []) {
                    if (texto.split(antes).length !== 2) throw new Error(`${suyo} cambió: ya no trae «${antes.slice(0, 60)}» una sola vez`);
                    texto = texto.replace(antes, () => ahora);
                }
                return { contents: texto, loader: "js" };
            });
        },
    };
    const comun = {
        bundle: true, format: "esm", target: "es2022", minify: true, legalComments: "none", outdir: armado, plugins: [motor], nodePaths: [join(tmp, "node_modules")],
        define: { "import.meta.env.BASE_URL": JSON.stringify(PUBLICA), "import.meta.env.DEV": "false", "import.meta.env": "undefined" }, metafile: true, logLevel: "warning",
    };
    const principal = await build({ ...comun, entryPoints: { motor: join(AQUI, "entrada.js") }, splitting: true, chunkNames: "p-[hash]" });
    // Los ayudantes en segundo plano se piden al lado del programa que los nombra: aquí todo sale en una misma carpeta.
    await build({ ...comun, entryPoints: Object.fromEntries(["engine/package-zip-worker", "engine/local-font-probe-worker", "lib/hwp/image-worker"].map((n) => [n.split("/").at(-1), join(doc, `src/${n}.js`)])) });

    const ajenas = new Set();
    for (const f of await readdir(armado)) {
        const t = await readFile(join(armado, f), "utf8");
        if (/\beval\s*\(|new Function\b|js\.puter|plausible/i.test(t)) throw new Error(`${f}: quedó código que no corresponde`);
        for (const m of t.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) if (!DIRECCIONES.has(m[1])) ajenas.add(m[1]);
    }
    if (ajenas.size) throw new Error(`Lo armado nombra otros servidores: ${[...ajenas].join(", ")}`);

    const noto = await Promise.all(NOTO.map((f) => readFile(join(DE_NOTO, f)).catch(() => { throw new Error(`Falta ${join(DE_NOTO, f)}: lo hace scripts/word/letras.py`); })));
    await rm(SALIDA, { recursive: true, force: true });
    await mkdir(join(SALIDA, "fonts"), { recursive: true });
    await cp(armado, SALIDA, { recursive: true });
    for (const f of await readdir(join(doc, "public/fonts"))) if (!/^(NotoSans|\.|PROVENANCE)/.test(f)) await cp(join(doc, "public/fonts", f), join(SALIDA, "fonts", f));
    for (const [i, f] of NOTO.entries()) await writeFile(join(SALIDA, "fonts", f), noto[i]);
    const licencias = [join(repo, "LICENSE"), join(tmp, "node_modules/fflate/LICENSE"), join(tmp, "node_modules/bidi-js/LICENSE.txt"), join(tmp, "node_modules/utif/LICENSE"), join(tmp, "node_modules/pako/LICENSE"), join(doc, "public/licenses/opentype-MIT.txt"), join(doc, "public/licenses/unicode-3.0.txt")];
    const titulos = ["Documents (HeyPuter/everything)", "fflate 0.8.3", "bidi-js 1.0.3", "UTIF.js 3.1.0", "pako 1.0.11", "opentype.js 2.0.0", "Datos de Unicode"];
    const textos = await Promise.all(licencias.map((l, i) => readFile(l, "utf8").catch((e) => { if (i) throw e; return git(repo, "show", "HEAD:LICENSE"); })));
    await writeFile(join(SALIDA, "LICENCIAS.txt"), textos.map((t, i) => `${"=".repeat(80)}\n${titulos[i]}\n${"=".repeat(80)}\n\n${t.trim()}\n`).join("\n"));
    await writeFile(join(SALIDA, "LEEME.txt"), [
        "Motor de «Documents», de HeyPuter/everything (licencia MIT, en LICENCIAS.txt).",
        `${ORIGEN.replace(/\.git$/, "")}/tree/${COMMIT}/src/documents`,
        "Cambios: se armó solo el motor, sin su interfaz ni su cuenta; sus letras se piden de esta carpeta; ya no quedan solo para leer",
        "los documentos con una letra declarada dos veces, con celdas pintadas sin decir la trama, con íconos que traen su descripción, con",
        "la raya horizontal de Google Docs, Pandoc y Word, o con las tablas de Pandoc.",
        "Incluye fflate, bidi-js, UTIF.js, pako, opentype.js y datos de Unicode: sus licencias también están en LICENCIAS.txt.",
        "Letras: en fonts/, sin cambios, cada una con su licencia; noto-* es Noto Sans (OFL 1.1) recortada a latín, griego y cirílico.",
        "Cómo rehacerlo: scripts/word/armar.mjs, en https://github.com/TeguiHD/Portafolio",
        "",
    ].join("\n"));

    const archivos = {};
    const recorrer = async (dir) => {
        for (const e of (await readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1))) {
            if (e.isDirectory()) await recorrer(join(dir, e.name));
            else archivos[relative(SALIDA, join(dir, e.name)).split(sep).join("/")] = sha256(await readFile(join(dir, e.name)));
        }
    };
    await recorrer(SALIDA);
    const lista = `${JSON.stringify(archivos, null, 1)}\n`;
    await writeFile(join(SALIDA, "huellas.json"), lista);
    const bytes = Object.values(principal.metafile.outputs).reduce((s, o) => s + o.bytes, 0);
    console.log(`${CARPETA}: ${Object.keys(archivos).length} archivos, ${Math.round(bytes / 1024)} KB de programa`);
    console.log(`huellas.json ${sha256(lista)}`);
} finally {
    await rm(tmp, { recursive: true, force: true });
}
