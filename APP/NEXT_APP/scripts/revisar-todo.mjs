/**
 * Toda la revisión antes de publicar, con un solo comando:
 *
 *   node scripts/revisar-todo.mjs [--sin tipos,estilo] [--pantalla http://localhost:3000] [--specs "portada.spec blog.spec"]
 *
 * Lo liviano corre a la vez y lo pesado de a uno, para no ahogar el equipo. Dice qué falló y deja la salida entera de cada paso en
 * node_modules/.cache/revision/. Termina con error si algo no pasó. LISTA_PRIVADA apunta a un archivo con una expresión de lo que
 * nunca debe salir publicado; se revisa contra los commits que faltan por subir.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, ".."), REPO = join(RAIZ, "../.."), SALE = join(RAIZ, "node_modules/.cache/revision"), BIN = join(RAIZ, "node_modules/.bin");
const opcion = (n) => { const i = process.argv.indexOf(n); return i < 0 ? "" : process.argv[i + 1] ?? ""; }, sin = new Set(opcion("--sin").split(",").filter(Boolean)), pantalla = opcion("--pantalla");
mkdirSync(SALE, { recursive: true });

const corre = (comando, args, { cwd = RAIZ, env = {} } = {}) => new Promise((si) => {
    const p = spawn(comando, args, { cwd, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] }); let sale = "";
    p.stdout.on("data", (d) => { sale += d; }); p.stderr.on("data", (d) => { sale += d; }); p.on("error", (e) => si({ codigo: 1, sale: String(e) })); p.on("close", (codigo) => si({ codigo: codigo ?? 1, sale }));
});
/** Llaves con forma conocida. Solo se dice el archivo y la línea: el valor no se imprime. */
const LLAVES = String.raw`sk-ant-[A-Za-z0-9_-]{20}|sk-(proj-)?[A-Za-z0-9]{32}|ghp_[A-Za-z0-9]{30}|github_pat_[A-Za-z0-9_]{30}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xkeysib-[a-f0-9]{40}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----`;
async function claves() {
    const g = await corre("git", ["grep", "-nIE", "-e", LLAVES, "--", ".", ":!*.lock", ":!*pnpm-lock.yaml"], { cwd: REPO }), malas = g.codigo === 0 ? g.sale.trim().split("\n").map((l) => l.split(":").slice(0, 2).join(":")) : [];
    const lista = process.env.LISTA_PRIVADA; let nota = "";
    if (lista && existsSync(lista)) {
        const d = await corre("git", ["log", "--format=%B", "-p", "origin/main..HEAD"], { cwd: REPO }), re = new RegExp(readFileSync(lista, "utf8").trim(), "iu"), n = d.sale.split("\n").filter((l) => /^\+(?!\+\+)|^[^-+ @]/.test(l) && re.test(l)).length;
        if (n) nota = `${n} líneas por subir calzan con la lista privada: míralas antes de subir`;
    }
    return { codigo: malas.length ? 1 : 0, sale: [...malas, nota].filter(Boolean).join("\n"), nota };
}
async function logica() {
    const s = createServer((_, r) => r.end("")); await new Promise((si) => s.listen(0, "127.0.0.1", si));
    const env = { PLAYWRIGHT_WEB_COMMAND: "false", PLAYWRIGHT_BASE_URL: `http://127.0.0.1:${s.address().port}` };
    const p = await Promise.all([1, 2].map((m) => corre(join(BIN, "playwright"), ["test", "logica", "--project=chromium", "--workers=2", `--shard=${m}/2`, "--reporter=line", `--output=${SALE}/logica-${m}`], { env }))); s.close();
    const sale = p.map((x) => x.sale).join("\n"), n = (q) => [...sale.matchAll(new RegExp(`(\\d+) ${q}`, "g"))].reduce((a, m) => a + Number(m[1]), 0);
    return { codigo: p.some((x) => x.codigo) ? 1 : 0, sale, nota: `${n("passed")} pasan${n("skipped") ? `, ${n("skipped")} necesitan base de datos y se saltaron` : ""}` };
}
async function dependencias() {
    const r = await corre("corepack", ["pnpm", "audit", "--prod", "--json"]); let v = null; try { v = JSON.parse(r.sale).metadata.vulnerabilities; } catch { return { codigo: 1, sale: r.sale, nota: "no se pudo consultar" }; }
    return { codigo: v.high + v.critical ? 1 : 0, sale: r.sale, nota: `${v.critical} críticas, ${v.high} altas, ${v.moderate + v.low} menores` };
}
const PASOS = {
    livianos: { claves, expresiones: () => corre("node", ["scripts/revisar-expresiones.mjs"]), workers: () => corre("node", ["--test", "infra/cache-paginas/worker.test.mjs", "infra/perfil-juego/worker.test.mjs", "infra/vigia/logica.test.mjs"], { cwd: REPO }), dependencias },
    pesados: {
        tipos: () => corre(join(BIN, "tsc"), ["--noEmit", "--incremental", "--tsBuildInfoFile", join(SALE, "tipos")], { env: { NODE_OPTIONS: "--max-old-space-size=2800" } }),
        estilo: () => corre(join(BIN, "eslint"), [".", "--max-warnings", "0", "--cache", "--cache-location", join(SALE, "estilo")], { env: { NODE_OPTIONS: "--max-old-space-size=2800" } }),
        logica,
        ...(pantalla && { pantalla: () => corre(join(BIN, "playwright"), ["test", ...(opcion("--specs").split(" ").filter(Boolean)), "--project=chromium", "--workers=2", "--reporter=line"], { env: { PLAYWRIGHT_WEB_COMMAND: "false", PLAYWRIGHT_BASE_URL: pantalla } }) }),
    },
};

const fallas = [];
async function paso([nombre, f]) {
    if (sin.has(nombre)) return; const t = performance.now(), { codigo, sale, nota } = await f(); writeFileSync(join(SALE, `${nombre}.log`), sale);
    console.log(`${codigo ? "FALLA" : "bien "}  ${nombre.padEnd(13)}${String(Math.round((performance.now() - t) / 1000)).padStart(4)} s  ${nota ?? ""}`.trimEnd()); if (codigo) fallas.push([nombre, sale]);
}
await Promise.all(Object.entries(PASOS.livianos).map(paso)); for (const p of Object.entries(PASOS.pesados)) await paso(p);
for (const [n, sale] of fallas) console.log(`\n── ${n}\n${sale.trim().split("\n").slice(-25).join("\n").slice(-3000)}`);
process.exitCode = fallas.length ? 1 : 0;
