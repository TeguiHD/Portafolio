import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { buscarHerramientas, conFrases } from "../../src/components/tools/buscar-herramientas";
import { conMarca } from "../../src/lib/seo/compartir";
import { TOOLS_SEO } from "../../src/lib/seo/tools-content";
import { TOOL_COUNT } from "../../src/lib/tool-count";
import { getDefaultPublicToolCatalog } from "../../src/lib/tool-registry";

/** El buscador del catálogo y el del diálogo de cada herramienta, con el catálogo tal como llega del servidor. */
const base = getDefaultPublicToolCatalog(), tools = conFrases(base, TOOLS_SEO);
const slugs = (consulta: string) => buscarHerramientas(tools, consulta).map((t) => t.slug);
const lugar = (consulta: string, ...buenas: string[]) => slugs(consulta).findIndex((s) => buenas.includes(s)) + 1;
const PORTADA = "src/modules/portada/CajonesHerramientas.tsx";

test("los dos ejemplos que propone el campo de la portada salen primeros", () => {
    const ejemplos = readFileSync(PORTADA, "utf8").match(/placeholder="([^"…]+)…"/)![1]!.split(", ");
    expect(ejemplos).toEqual(["Comprimir una foto", "calcular IVA"]);
    expect(slugs(ejemplos[0]!)[0]).toBe("comprimir-imagen");
    expect(slugs(ejemplos[1]!)[0]).toBe("impuestos");
});

test("cada frase con que el sitio dice que se busca una herramienta la trae entre las tres primeras", () => {
    const lejos: string[] = [];
    let frases = 0;
    for (const s of Object.values(TOOLS_SEO)) for (const f of [s.primaryKeyword, ...s.secondaryKeywords]) {
        frases++;
        const l = lugar(f, s.slug);
        if (!l || l > 3) lejos.push(`${s.slug}: «${f}» (${l || "no sale"})`);
    }
    expect(frases).toBeGreaterThanOrEqual(340);
    expect(lejos).toEqual([]);
});

/** Como se escribe de verdad: sin tildes, con faltas y con lo que se necesita, no con el nombre de la herramienta. */
const COMO_SE_ESCRIBE: Record<string, string[]> = {
    "comprimir-imagen": ["comprimir una foto", "la foto pesa mucho"],
    "impuestos": ["calcular iva", "sacar el 19%"],
    "comprimir-imagen|redimensionar": ["achicar una foto pa mandarla por correo"],
    "convertir-imagen": ["foto de iphone a jpg", "pasar heic a jpg"],
    "quitar-fondo": ["sacarle el fondo a una foto", "dejar fondo transparente"],
    "recortar-imagen": ["recortar foto para perfil"],
    "redimensionar": ["cambiar tamaño de foto para instagram"],
    "marca-agua": ["poner mi logo a las fotos"],
    "censurar-imagen": ["tapar la cara en una foto", "borrar patente de una foto"],
    "imagen-a-texto": ["sacar el texto de una foto", "copiar texto de un documento escaneado"],
    "unir-pdf": ["juntar pdfs", "unir varios pdf en uno solo"],
    "organizar-pdf": ["sacar una hoja de un pdf", "dar vuelta un pdf"],
    "comprimir-pdf": ["pdf muy pesado"],
    "firmar-pdf": ["firmar un contrato"],
    "imagenes-a-pdf": ["fotos a pdf"],
    "pdf-a-imagenes": ["pasar un pdf a foto"],
    "editar-word": ["abrir un word", "editar documento sin office"],
    "sueldo-liquido": ["cuanto me queda de sueldo", "cuanto gano liquido", "sueldo liqudo"],
    "finiquito": ["me despidieron cuanto me pagan", "cuanto me toca de finiquito", "finikito"],
    "boleta-honorarios": ["boleta de honorarios cuanto me descuentan"],
    "uf-utm": ["cuanto vale la uf hoy", "pasar dolares a pesos"],
    "reajuste-ipc": ["cuanto sube mi arriendo"],
    "feriados": ["feriados 2027", "cuando es el proximo feriado"],
    "dias-habiles": ["contar dias habiles"],
    "horas-extra": ["cuanto pago por hora extra"],
    "credito-hipotecario": ["comprar casa dividendo"],
    "entender-carta": ["me llego una carta del sii"],
    "rut": ["ver si un rut es valido", "digito verificador"],
    "notas": ["que nota necesito para pasar el ramo", "calcular promedio de notas"],
    "repasar-apuntes": ["estudiar para una prueba"],
    "dividir-gastos": ["repartir la cuenta del asado"],
    "amigo-secreto": ["amigo secreto por whatsapp"],
    "aleatorio": ["sortear un premio"],
    "qr": ["hacer un qr", "qr del wifi", "código"],
    "enlaces": ["link de wasap"],
    "claves": ["crear clave segura", "mi clave esta hackeada"],
    "codigo-barras": ["codigo de barra para productos"],
    "grabar-pantalla": ["grabar la pantala"],
    "comparar-cv": ["mejorar mi curriculum"],
    "unidades": ["pasar de metros a pies"],
    "metadatos": ["borrar los datos de una foto", "saber quien hizo un word"],
    "ubicar-foto": ["ver donde fue tomada una foto", "de donde es esta foto", "geolocalizar una imagen", "de donde salio una imagen"],
    "pistas-grabacion": ["velocidad de un avion por el sonido", "donde se grabo un audio", "a que distancia paso el avion"],
    "quien-me-contacta": ["de quien es este numero", "me llamo un 809", "este correo es falso", "revisar si una pagina es estafa", "prefijo 600"],
    "mi-cara-en-internet": ["buscar mi cara en internet", "borrar mis fotos de pimeyes", "donde aparece mi foto"],
    "segundos-temblor": ["cuanto demora en llegar un temblor", "alerta de terremoto", "segundos antes de un terremoto"],
    "nombre-de-negocio": ["dominio disponible", "registrar una marca", "nombre para mi emprendimiento"],
};

test("lo que la gente escribe encuentra su herramienta entre las tres primeras", () => {
    const lejos = Object.entries(COMO_SE_ESCRIBE).flatMap(([slug, frases]) => frases.filter((f) => { const l = lugar(f, ...slug.split("|")); return !l || l > 3; }).map((f) => `${slug}: «${f}» → ${slugs(f).slice(0, 4).join(", ") || "nada"}`));
    expect(lejos).toEqual([]);
});

test("mientras se escribe, la herramienta no desaparece ni se pierde entre otras", () => {
    for (const [frase, slug] of [["comprimir una foto", "comprimir-imagen"], ["calcular iva", "impuestos"], ["sueldo liquido", "sueldo-liquido"], ["unir pdf", "unir-pdf"], ["finiquito", "finiquito"]] as const)
        for (let n = 4; n <= frase.length; n++) expect(slugs(frase.slice(0, n)), frase.slice(0, n)).toContain(slug);
});

test("el orden de lo escrito cuenta: de una foto a un PDF no es de un PDF a una foto", () => {
    expect([slugs("pdf a jpg")[0], slugs("jpg a pdf")[0]]).toEqual(["pdf-a-imagenes", "imagenes-a-pdf"]);
});

test("lo que no hay no inventa resultados, y sin nada escrito están todas en su orden", () => {
    for (const q of ["zapatillas rojas", "zzzz", "receta de pan", "hola", "clima", "descargar video de youtube", "¿?"]) expect(slugs(q), q).toEqual([]);
    for (const q of ["", "   "]) expect(slugs(q)).toEqual(tools.map((t) => t.slug));
});

test("una palabra suelta sigue trayendo a todas las que la tienen", () => {
    expect(slugs("pdf").length).toBeGreaterThanOrEqual(6);
    expect(slugs("imagenes").length).toBeGreaterThanOrEqual(8);
    expect(slugs("Código QR")).toEqual(slugs("codigo qr"));
    expect(slugs("codigo qr")[0]).toBe("qr");
    expect(slugs("base64")[0]).toBe("base64");
    expect(slugs("wi-fi")).toEqual(slugs("wifi"));
    // Ninguna palabra de una herramienta deja de encontrarla.
    const palabras = base.flatMap((t) => `${t.name} ${t.alias ?? ""} ${t.description}`.split(/[^\p{L}\p{N}]+/u).filter((p) => p.length > 1).map((p) => [p, t.slug] as const));
    expect(palabras.filter(([p, slug]) => !slugs(p).includes(slug))).toEqual([]);
});

test("las palabras de más viajan en cada página de herramientas: pesan menos de 1,5 kB comprimidas", () => {
    const peso = (l: unknown) => gzipSync(JSON.stringify(l)).length;
    expect(peso(tools) - peso(base)).toBeLessThan(1500);
    expect(readFileSync("src/lib/public-tools.server.ts", "utf8")).toContain("conFrases(");
});

test("en los buscadores, el catálogo dice lo que la mayoría busca y no se corta", () => {
    const pagina = readFileSync("src/app/herramientas/page.tsx", "utf8"), conCuenta = (s?: string) => (s ?? "").replaceAll("${TOOL_COUNT}", String(TOOL_COUNT));
    const titulo = conMarca(conCuenta(pagina.match(/absolute: (?:conMarca\()?`([^`]+)`/)?.[1])), descripcion = conCuenta(pagina.match(/description:\s*["`]([^"`]+)["`]/)?.[1]);
    expect(titulo.length, titulo).toBeLessThanOrEqual(62);
    expect(descripcion.length, descripcion).toBeLessThanOrEqual(165);
    for (const p of ["sueldo", "IVA", "PDF", "QR"]) expect(titulo).toContain(p);
    for (const p of ["sueldo líquido", "IVA", "RUT", "PDF", "imágenes", "QR"]) expect(descripcion).toContain(p);
});
