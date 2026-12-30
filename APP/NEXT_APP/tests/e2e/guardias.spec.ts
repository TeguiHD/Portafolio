import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "@playwright/test";
import { esRutaTrampa } from "../../src/lib/rutas-trampa";

/**
 * Nadie entra sin permiso: cada ruta de la API y cada acción del servidor pide sesión, o está en la lista de las públicas con
 * su porqué. Una ruta nueva que se olvide de pedirla hace fallar esta prueba.
 */
const RAIZ = join(import.meta.dirname, "../../src"), APP = join(RAIZ, "app");
const archivos = (d: string): string[] => readdirSync(d, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && /\.tsx?$/.test(e.name)).map((e) => join(e.parentPath, e.name));
const GUARDIA = /\b(verify\w*ForApi|cuentaActual|negarSin|verifySession|verifyAdmin|verifySuperAdmin|accesoFinanzas|conPermiso|requirePermission|requireAdmin|hasValidInternalSecret|withApiSecurity|secureApi\w*|apiSecurity\w*|auth|autoriza\w*|leerSesion\w*|sesionPortal\w*)\(/;

/** Públicas a propósito. */
const PUBLICAS: Record<string, string> = {
    "api/auth/[...nextauth]": "es el ingreso",
    "api/auth/llaves/entrar": "es el ingreso con llave de acceso",
    "api/contact": "formulario de contacto, con límite por IP",
    "api/health": "estado del servidor, sin datos",
    "api/plan/aviso": "avisos de Mercado Pago, con su firma",
    "api/plan/cuenta": "crea una cuenta del plan, con límite por IP; con el plan apagado no existe",
    "api/plan/entrar": "es el ingreso del plan, con límite por IP; con el plan apagado no existe",
    "api/plan/estado": "dice si hay plan que ofrecer",
    "api/plan/salir": "cierra la sesión del plan en este navegador",
    "api/indice/revisar": "revisa un sitio público, con límite por IP",
    "api/tools/dns": "consulta DNS pública, con límite por IP",
    "api/tools/dominio": "revisa el DNS de un dominio, con límite por visitante",
    "api/tools/contacto": "desde cuándo existe un dominio y si recibe correo, con límite por visitante",
    "api/tools/regex-ai": "ayuda de regex, con límite por IP",
};
/** Rutas privadas con un método público. */
const METODOS_PUBLICOS: Record<string, string> = {
    "POST /api/analytics": "cuenta una visita, con límite por IP y datos acotados",
    "GET /api/tools/public/[slug]": "dice si una herramienta está abierta",
    "POST /api/tools/public/[slug]": "cuenta un uso, con límite por IP y datos acotados",
};
const PUBLICO_POR_CARPETA: [RegExp, string][] = [
    [/^api\/pulse\//, "noticias e indicadores del blog, y los avisos del propio navegador (los identifica su dirección de envío)"],
    [/^api\/amigo-secreto\//, "cada persona entra con la clave de su enlace"],
    [/^api\/mapa\//, "datos públicos del mapa, solo de lectura y con su propio límite"],
    [/^api\/planeta\//, "la historia del planeta: archivos públicos con el nombre exacto y dos fotos de satélite de un punto; solo de lectura, con su propio límite"],
    [/^(?!api\/)/, "archivos públicos del sitio (buscar.json, llms.txt, manifest…)"],
];
const rutas = archivos(APP).filter((f) => /[\\/]route\.tsx?$/.test(f)).map((f) => ({ nombre: relative(APP, f).replace(/[\\/]route\.tsx?$/, ""), codigo: readFileSync(f, "utf8") }));
const publica = (n: string) => n in PUBLICAS || PUBLICO_POR_CARPETA.some(([r]) => r.test(n));
/** Los trozos de un archivo: cada función declarada en él, con su nombre y su cuerpo. */
const funciones = (codigo: string) => [...codigo.matchAll(/^(export )?(?:async )?function (\w+)|^(export )?const (\w+)\s*=/gm)].map((m, i, t) => ({ nombre: (m[2] ?? m[4])!, sale: !!(m[1] ?? m[3]), cuerpo: codigo.slice(m.index, t[i + 1]?.index) }));
const sinGuardia = (codigo: string, cuales: (n: string) => boolean) => {
    const f = funciones(codigo), locales = f.filter((q) => !q.sale && GUARDIA.test(q.cuerpo)).map((q) => q.nombre);
    return f.filter((q) => q.sale && cuales(q.nombre) && !GUARDIA.test(q.cuerpo) && !locales.some((n) => new RegExp(`\\b${n}\\(`).test(q.cuerpo))).map((q) => q.nombre);
};

test("cada ruta privada de la API pide sesión en cada método", () => {
    expect(rutas.length).toBeGreaterThan(40);
    const faltan = rutas.filter((r) => !publica(r.nombre)).flatMap((r) => sinGuardia(r.codigo, (n) => /^(GET|POST|PUT|PATCH|DELETE)$/.test(n)).map((m) => `${m} /${r.nombre}`)).filter((m) => !(m in METODOS_PUBLICOS));
    expect(faltan).toEqual([]);
    expect(Object.keys(PUBLICAS).filter((n) => !rutas.some((r) => r.nombre === n)), "públicas que ya no existen").toEqual([]);
    // Una carpeta abierta solo entrega: si algún día el mapa recibe algo, tiene que declararse aparte.
    expect(rutas.filter((r) => /^api\/(mapa|planeta)\//.test(r.nombre)).flatMap((r) => funciones(r.codigo).filter((f) => f.sale && /^(POST|PUT|PATCH|DELETE)$/.test(f.nombre)).map((f) => `${f.nombre} /${r.nombre}`))).toEqual([]);
});

test("publicar una herramienta pide su propio permiso en cada método que lo permite", () => {
    const publican = rutas.filter((r) => /^api\/tools\/admin/.test(r.nombre)).flatMap((r) => funciones(r.codigo).filter((q) => q.sale && /\bisPublic\b[^;]*\} = body/.test(q.cuerpo)).map((q) => ({ donde: `${q.nombre} /${r.nombre}`, pide: q.cuerpo.includes('conPermiso("tools.visibility.edit")') })));
    expect(publican.map((p) => p.donde).sort()).toEqual(["PATCH /api/tools/admin/[id]", "POST /api/tools/admin"]);
    expect(publican.filter((p) => !p.pide)).toEqual([]);
});

test("cada acción del panel pide sesión: se pueden llamar desde fuera aunque la página esté cerrada", () => {
    const acciones = archivos(RAIZ).map((f) => ({ f: relative(RAIZ, f), codigo: readFileSync(f, "utf8") })).filter((a) => /^["']use server["']/m.test(a.codigo.slice(0, 400)));
    expect(acciones.length).toBeGreaterThan(8);
    const faltan = acciones.filter((a) => /admin/.test(a.f)).flatMap((a) => sinGuardia(a.codigo, () => true).map((n) => `${n} (${a.f})`));
    expect(faltan).toEqual([]);
});

test("sin sesión, la API privada contesta 401 o 403 y no entrega datos", async ({ request, baseURL }) => {
    // Son más de 50 pedidos seguidos, el tope del panel por minuto: van repartidos en direcciones de documentación (RFC 3849).
    const corrida = (Date.now() % 0xffff).toString(16);
    const privadas = rutas.filter((r) => !publica(r.nombre)); expect(privadas.length).toBeGreaterThan(15);
    // Con el plan pagado apagado, suscribirse contesta que no existe antes de mirar la cuenta.
    const apagado = "POST /api/plan/suscripcion → 404";
    const mal: string[] = []; let van = 0;
    for (const r of privadas) for (const metodo of funciones(r.codigo).filter((q) => q.sale && /^(GET|POST|PUT|PATCH|DELETE)$/.test(q.nombre)).map((q) => q.nombre)) {
        if (`${metodo} /${r.nombre}` in METODOS_PUBLICOS) continue;
        const url = `/${r.nombre.replace(/\[[^\]]+\]/g, "00000000-0000-4000-8000-000000000000")}`;
        const x = await request.fetch(url, { method: metodo, headers: { origin: baseURL!, "content-type": "application/json", "cf-connecting-ip": `2001:db8:${corrida}:${Math.floor(van++ / 30).toString(16)}::1` }, data: metodo === "GET" ? undefined : {}, maxRedirects: 0 });
        if (![401, 403].includes(x.status())) mal.push(`${metodo} ${url} → ${x.status()}`);
    }
    expect(mal.filter((m) => m !== apagado)).toEqual([]);
});

test("ninguna ruta propia calza con las trampas para rastreadores (exportar las finanzas daba 404 por eso)", () => {
    const publicos = readdirSync(join(RAIZ, "../public"), { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => `/${relative(join(RAIZ, "../public"), join(e.parentPath, e.name))}`);
    const paginas = archivos(APP).filter((f) => /[\\/](page|route)\.tsx?$/.test(f)).map((f) => `/${relative(APP, f).replace(/[\\/]?(page|route)\.tsx?$/, "").replace(/\([^)]+\)\/?/g, "").replace(/\[[^\]]+\]/g, "x")}`);
    expect(paginas.length).toBeGreaterThan(120);
    expect([...paginas, ...publicos].filter(esRutaTrampa)).toEqual([]);
    for (const t of ["/.env", "/backup", "/api/export", "/wp-login.php", "/.git/config", "/admin/config", "/api/finance/export/"]) expect(esRutaTrampa(t), t).toBe(true);
});
