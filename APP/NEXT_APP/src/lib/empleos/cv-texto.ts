/**
 * Pasa el texto de un CV (pegado o sacado de un PDF) a los datos que usa el calce con una oferta. Con reglas y sin IA: lo
 * que no se entiende queda como texto, no se inventa. Quien lo usa ve cómo se leyó y puede corregir el texto.
 */
import { enMeses, type CvParaCalce } from "./calce";
import { plano } from "./habilidades";

type Seccion = "cabecera" | "resumen" | "experiencia" | "estudios" | "habilidades" | "idiomas" | "certificaciones" | "proyectos" | "otra";
const TITULOS: [Seccion, RegExp][] = [
    ["experiencia", /^(?:(?:mi )?experiencias?(?: (?:laboral(?:es)?|profesional(?:es)?|de trabajo|relevante))?|historial laboral|antecedentes laborales|trayectoria(?: (?:laboral|profesional))?|empleos?|(?:work|professional|relevant)? ?experience|employment(?: history)?|work history)$/],
    ["estudios", /^(?:educacion|estudios|formacion(?: (?:academica|profesional))?|antecedentes academicos|titulos?|education|academic background)$/],
    ["certificaciones", /^(?:certificaciones|certificados|cursos(?: y (?:certificaciones|certificados|capacitaciones))?|capacitaciones|formacion complementaria|certifications?|courses|licenses? (?:and|&) certifications?)$/],
    ["idiomas", /^(?:idiomas?|lenguas|languages?)$/],
    ["proyectos", /^(?:proyectos(?: (?:personales|destacados|propios))?|portafolio|(?:personal |side )?projects)$/],
    ["habilidades", /^(?:(?:habilidades|competencias|conocimientos|aptitudes|destrezas)(?: (?:tecnicas|y (?:competencias|herramientas|conocimientos|tecnologias)|informaticas?|clave|profesionales|blandas))?|herramientas(?: y tecnologias)?|tecnologias|stack(?: tecnologico)?|software|(?:technical |key |core )?skills|technologies|tools)$/],
    ["resumen", /^(?:resumen(?: profesional| ejecutivo)?|perfil(?: profesional)?|sobre mi|acerca de mi|presentacion|objetivo(?: profesional)?|extracto|(?:professional )?summary|profile|about me|objective)$/],
    ["otra", /^(?:referencias?|datos personales|antecedentes personales|contacto|intereses|hobbies|pretensiones(?: de renta)?|disponibilidad|voluntariados?|publicaciones|references|contact|interests|volunteering)$/],
];

const MES = "(?:ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic|jan|apr|aug|dec)[a-z]*\\.?";
const FECHA = `(?:${MES}(?:\\s+de(?:l)?)?\\s+(?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])\\s*[/.-]\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const HOY = "(?:actual(?:idad|mente)?|(?:al |el )?presente|hoy|la fecha|a la fecha|present|current|now|today)";
const RANGO = new RegExp(`(?:desde\\s+)?(${FECHA})\\s*(?:-|–|—|a|al|hasta|to|until)\\s*(?:la\\s+)?(${FECHA}|${HOY})`);
/** «Desde marzo de 2021», sin fecha de término: sigue ahí. */
const DESDE = new RegExp(`\\b(?:desde|since)\\s+(${FECHA})`);
const VINETA = /^[\s•·*▪◦●○■✓✔➤>–—-]+(?=\S)/u;
const MAX = 60_000;

const tituloDe = (linea: string): Seccion | null => {
    const p = plano(linea).replace(/[^a-z& ]+/g, " ").replace(/\s+/g, " ").trim();
    return p.length < 3 || p.length > 44 ? null : TITULOS.find(([, re]) => re.test(p))?.[0] ?? null;
};
const limpia = (t: string) => t.replace(/^[\s|,;:()/–—•·-]+|[\s|,;:(/–—•·-]+$/gu, "").replace(/\s+/g, " ").trim();

interface Tramo { desde: string; hasta: string | null; actual: boolean; resto: string }
/** El período que nombra una línea y lo que queda de ella sin él. */
export function tramoDe(cruda: string): Tramo | null {
    // `plano` conserva el largo salvo en letras raras: si cambia, se busca igual, pero sin recortar la línea.
    const linea = cruda.replace(/\s+/g, " ").trim(), p = plano(linea), mismo = p.length === linea.length, m = RANGO.exec(p);
    const saca = (i: number, n: number) => (mismo ? limpia(`${linea.slice(0, i)} | ${linea.slice(i + n)}`.replace(/\(\s*\|\s*\)?|\|\s*\)/g, "|").replace(/^\s*\|\s*|\s*\|\s*$/g, "")) : "");
    if (m) { const actual = new RegExp(`^${HOY}$`).test(m[2]!); return { desde: m[1]!, hasta: actual ? null : m[2]!, actual, resto: saca(m.index, m[0].length) }; }
    const d = DESDE.exec(p);
    return d ? { desde: d[1]!, hasta: null, actual: true, resto: saca(d.index, d[0].length) } : null;
}

/** Cargo y empresa de «Analista de datos | Banco Azul», «Banco Azul - Analista» o de dos líneas seguidas. */
const CARGO = /\b(?:analista|asistente|ayudante|administrativ[oa]|arquitect[oa]|asesor[a]?|auxiliar|cajer[oa]|chofer|conductor[a]?|consultor[a]?|contador[a]?|coordinador[a]?|desarrollador[a]?|developer|disenador[a]?|designer|docente|ejecutiv[oa]|encargad[oa]|enfermer[oa]|engineer|especialista|gerente|ingenier[oa]|jef[ea]|lider|manager|operador[a]?|operari[oa]|practicante|profesor[a]?|programador[a]?|psicolog[oa]|recepcionista|secretari[oa]|subgerente|supervisor[a]?|tecnic[oa]|vendedor[a]?|full ?stack|front ?end|back ?end|lead|soporte|bodeguer[oa]|garzon[a]?|cociner[oa]|maestr[oa])\b/;
function cargoYEmpresa(lineas: string[]): { cargo: string; empresa: string } {
    const partes = lineas.flatMap((l) => l.split(/\s+[|–—]\s+|\s+-\s+|\s*\|\s*|\s+(?:en|at|@)\s+(?=\p{Lu})|,\s+(?=\p{Lu})/u)).map(limpia).filter((x) => x.length > 1);
    if (!partes.length) return { cargo: "", empresa: "" };
    const i = Math.max(0, partes.findIndex((x) => CARGO.test(plano(x))));
    return { cargo: partes[i]!, empresa: partes.find((_, k) => k !== i) ?? partes[i]! };
}

const esTexto = (l: string) => l.length > 95 || /[.;]$/.test(l);

function experiencias(lineas: string[]): CvParaCalce["experiencias"] {
    const salida: CvParaCalce["experiencias"] = [];
    let cabeza: string[] = [], actual: CvParaCalce["experiencias"][number] | null = null, faltaCabeza = false;
    // Lo que va entre dos períodos es del trabajo de arriba, salvo las líneas cortas pegadas al siguiente: son su cargo y su empresa.
    const suelta = () => { if (actual) actual.logros.push(...cabeza); cabeza = []; };
    for (const l of lineas) {
        const vineta = VINETA.test(l), texto = l.replace(VINETA, "").trim();
        if (!texto) { if (!faltaCabeza) suelta(); continue; }
        const t = vineta && esTexto(texto) ? null : tramoDe(texto);
        if (t && enMeses(t.desde) !== null) {
            const arriba = cabeza.slice(-2), sobra = cabeza.slice(0, -2); cabeza = sobra; suelta();
            const de = [...arriba, t.resto].filter(Boolean);
            actual = { ...cargoYEmpresa(de), desde: t.desde, hasta: t.hasta, actual: t.actual, descripcion: null, logros: [] };
            salida.push(actual); faltaCabeza = de.length === 0; cabeza = []; continue;
        }
        if (faltaCabeza && actual) {
            // El período venía primero: las una o dos líneas cortas que siguen dicen dónde y de qué.
            if (!vineta && !esTexto(texto) && cabeza.length < 2) { cabeza.push(texto); Object.assign(actual, cargoYEmpresa(cabeza)); if (cabeza.length === 2) { cabeza = []; faltaCabeza = false; } continue; }
            cabeza = []; faltaCabeza = false;
        }
        if (vineta || esTexto(texto)) { suelta(); actual?.logros.push(texto); } else cabeza.push(texto);
    }
    if (!faltaCabeza) suelta();
    return salida;
}

const NIVEL = /\b(?:nativ[oa]|native|bilingue|bilingual|avanzado|advanced|fluid[oa]|fluent|intermedi[oa]|intermediate|basic[oa]|basic|elemental|tecnico|profesional|professional|[abc][12])\b/;
const IDIOMA = /\b(ingles|english|portugues|portuguese|frances|french|aleman|german|italiano|italian|chino|mandarin|japones|espanol|spanish|mapudungun|creole)\b/;
function idiomas(lineas: string[]): CvParaCalce["idiomas"] {
    const salida: CvParaCalce["idiomas"] = [];
    for (const l of lineas) for (const cruda of l.split(/[,;|]|\s{2,}/)) {
        const parte = cruda.trim();
        const p = plano(parte), i = IDIOMA.exec(p); if (!i) continue;
        const idioma = limpia(p.length === parte.length ? parte.slice(i.index, i.index + i[0].length) : i[0]);
        if (!salida.some((x) => plano(x.idioma) === plano(idioma))) salida.push({ idioma, nivel: NIVEL.exec(p)?.[0] ?? "sin nivel" });
    }
    return salida;
}

const PERSONAL = /@|https?:|www\.|linkedin|github|\+?56\s?9|\b\d{1,2}\.?\d{3}\.?\d{3}-[\dk]\b|\btel(?:efono)?\b|\bcelular\b|\brut\b/i;

export interface CvLeido { cv: CvParaCalce; /** Hubo títulos de sección reconocibles. */ conSecciones: boolean }
export function leerCv(crudo: string): CvLeido {
    const partes = new Map<Seccion, string[]>(); let en: Seccion = "cabecera", conSecciones = false;
    for (const cruda of crudo.slice(0, MAX).replace(/\r/g, "").replace(/[\t\u00a0]/g, " ").split("\n")) {
        // En el plan esto corre en el servidor: una línea sin tope trabaría las expresiones de arriba.
        const linea = cruda.slice(0, 2_000).trim(), dos = linea.indexOf(":");
        // «Idiomas: inglés B2» trae el título y su contenido en la misma línea.
        const t = tituloDe(linea) ?? (dos > 2 && dos < 40 ? tituloDe(linea.slice(0, dos)) : null);
        if (t) { en = t; if (t !== "otra") conSecciones = true; const resto = tituloDe(linea) ? "" : linea.slice(dos + 1).trim(); if (!partes.has(t)) partes.set(t, []); if (resto) partes.get(t)!.push(resto); continue; }
        const l = partes.get(en) ?? []; l.push(linea); partes.set(en, l);
    }
    const de = (s: Seccion) => partes.get(s) ?? [], llenas = (s: Seccion) => de(s).map((l) => l.replace(VINETA, "").trim()).filter(Boolean);
    const cabeza = llenas("cabecera").filter((l) => !PERSONAL.test(l));
    // Sin títulos no se sabe qué es cada parte: los períodos igual dicen dónde trabajó, y el resto queda como resumen.
    const trabajos = experiencias(de(conSecciones && partes.has("experiencia") ? "experiencia" : "cabecera"));
    const titulo = cabeza.slice(0, 4).find((l) => l.length < 90 && CARGO.test(plano(l))) ?? "";
    return {
        conSecciones,
        cv: {
            titulo, resumen: [...cabeza.slice(0, 40), ...llenas("resumen")].join(" ").slice(0, 6000) || null,
            habilidades: llenas("habilidades").map((l) => { const dos = l.indexOf(":"), con = dos > 0 && dos < 40; return { categoria: con ? l.slice(0, dos).trim() : "Habilidades", items: (con ? l.slice(dos + 1) : l).split(/[,;|•·]/).map((x) => x.trim()).filter(Boolean) }; }),
            experiencias: trabajos,
            proyectos: llenas("proyectos").map((l) => ({ nombre: l.split(/[:–—|]/)[0]!.trim().slice(0, 60), descripcion: l, tecnologias: [] })),
            estudios: llenas("estudios").map((l) => limpia(tramoDe(l)?.resto || l.replace(/\b(?:19|20)\d{2}\b/g, ""))).filter((l) => l.length > 5).map((l) => ({ titulo: l, institucion: "" })),
            certificaciones: llenas("certificaciones").map((l) => ({ nombre: l })),
            idiomas: idiomas([...llenas("idiomas"), ...(partes.has("idiomas") ? [] : [...cabeza, ...llenas("habilidades"), ...llenas("resumen")])]),
        },
    };
}

const COMUNES = new Set("experiencia conocimiento conocimientos manejo dominio nivel deseable excluyente requisito requisitos trabajo trabajar cargo cargos empresa empresas equipo equipos capacidad habilidad habilidades disponibilidad persona personas titulo carrera estudios profesional minimo minima similar similares areas tener contar poseer buscamos sobre desde hasta entre para como cada otros otras otra otro nuestro nuestra buena bueno buenas buenos dentro mediante chile years experience required knowledge strong ability with from".split(" "));
/** Palabras de una frase del aviso que el CV también usa, sin contar las que lleva cualquier aviso. */
export function enComun(frase: string, textoCv: string): string[] {
    const raiz = (w: string) => w.slice(0, 7), cv = new Set((plano(textoCv).match(/[a-z]{5,}/g) ?? []).map(raiz)), vistas = new Set<string>(), salida: string[] = [];
    for (const w of frase.match(/[\p{L}]{5,}/gu) ?? []) {
        const p = plano(w); if (COMUNES.has(p) || vistas.has(raiz(p)) || !cv.has(raiz(p))) continue;
        vistas.add(raiz(p)); salida.push(w.toLowerCase());
    }
    return salida.slice(0, 4);
}

/** El título del aviso: su primera línea si es corta; si no, queda sin título. */
export const tituloDelAviso = (texto: string): string => { const l = texto.split("\n").map((x) => x.trim()).find(Boolean) ?? ""; return l.length <= 90 && !/[.;:]$/.test(l) ? l : ""; };
