/**
 * Revisa un CV con reglas fijas, como lo haría alguien que lee cien al día: qué está débil, dónde y cómo arreglarlo.
 * Corre en el navegador sobre lo que se está editando, sin IA ni red. Nunca propone un dato: solo señala lo que falta.
 */
import { correoValido } from "../correo-valido";
import { detectar, nombreHabilidad, plano } from "./habilidades";
import { aniosDe, enMeses } from "./calce";

export type SeccionCv = "personal" | "experience" | "education" | "skills" | "projects" | "languages";
export interface CvARevisar {
    personalInfo: { name?: string; title?: string; email?: string; phone?: string; location?: string; linkedin?: string; github?: string; website?: string; summary?: string };
    socialNetworks?: { network: string; username: string }[];
    experience: { company: string; position: string; startDate: string; endDate?: string | null; current: boolean; description?: string; achievements: string[] }[];
    education: { institution: string; degree: string }[];
    skills: { category: string; items: string[] }[];
    projects: { name: string; description?: string; technologies: string[]; url?: string; highlights?: string[] }[];
    languages?: unknown[];
}
export interface Observacion { id: string; seccion: SeccionCv; donde: string; que: string; como: string; grave: boolean; cita?: string }

const DEBIL = /^(?:(?:fui )?(?:responsable|encargad[oa]) (?:de|del)|a cargo de|apoy(?:e|o|ar|ando)|ayud(?:e|o|ar|ando)|particip(?:e|o|ar|ando|acion)|colabor(?:e|o|ar|ando|acion)|trabaj(?:e|ar|ando) (?:en|con)|realizacion de|manejo de|uso de|worked on|helped|responsible for|assisted)\b/;
const RELLENO = /\b(proactiv[oa]|apasionad[oa]|dinamic[oa]|autodidacta|trabajo en equipo|orientad[oa] a (?:los )?resultados|gran capacidad|resolutiv[oa]|multitarea|team player|passionate|hard[- ]?working|self[- ]?starter)\b/g;
/** Una cifra que dice algo: cantidad, porcentaje, plata o tiempo. Un año suelto o «HTML5» no cuentan. */
const CIFRA = /(?:\d+(?:[.,]\d+)?\s*%|[$€]\s*\d|\b(?!(?:19|20)\d{2}\b)\d{1,3}(?:[.,]\d{3})+\b|(?:^|[\s(+~])(?!(?:19|20)\d{2}\b)\d+(?:[.,]\d+)?(?:\s|x\b|k\b|$|[.,;)]))/i;

const palabras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const corto = (t: string) => (t.length > 110 ? `${t.slice(0, 107).trimEnd()}…` : t);

export function revisarCv(cv: CvARevisar, hoy = new Date()): Observacion[] {
    const o: Observacion[] = [], p = cv.personalInfo, resumen = (p.summary ?? "").trim();
    const nota = (id: string, seccion: SeccionCv, donde: string, grave: boolean, que: string, como: string, cita?: string) => o.push({ id, seccion, donde, grave, que, como, ...(cita ? { cita: corto(cita) } : {}) });

    // Datos personales
    if (!correoValido(p.email?.trim() ?? "")) nota("correo", "personal", "Contacto", true, "Falta un correo válido", "Sin él no te pueden responder.");
    if (!p.phone?.trim()) nota("telefono", "personal", "Contacto", false, "Falta el teléfono", "En Chile muchos primeros contactos son por llamada o WhatsApp.");
    if (!p.linkedin?.trim() && !cv.socialNetworks?.some((r) => /linkedin/i.test(r.network) && r.username.trim())) nota("linkedin", "personal", "Contacto", false, "Falta tu LinkedIn", "Es lo primero que buscan después de leer el CV.");
    if (!p.title?.trim()) nota("titulo", "personal", "Título", true, "Falta el título profesional", "Pon el cargo que buscas, con el mismo nombre que usan las ofertas.");
    const n = palabras(resumen);
    if (!n) nota("resumen", "personal", "Resumen", true, "No tiene resumen", "Tres frases: qué haces, hace cuánto y tu mejor resultado.");
    else if (n < 25) nota("resumen-corto", "personal", "Resumen", false, `El resumen tiene ${n} palabras`, "Agrega tu mejor resultado y las dos o tres tecnologías que más usas. Entre 40 y 80 palabras funciona bien.");
    else if (n > 100) nota("resumen-largo", "personal", "Resumen", false, `El resumen tiene ${n} palabras`, "Déjalo en menos de 80: quien revisa le dedica unos segundos.");
    const vacias = [...new Set([...plano(resumen).matchAll(RELLENO)].map((m) => m[1]!))];
    if (vacias.length) nota("relleno", "personal", "Resumen", false, `Dice ${vacias.map((v) => `«${v}»`).join(", ")}`, "Todos los CV lo dicen. Cámbialo por un hecho que lo demuestre.");

    // Experiencia
    if (!cv.experience.length) nota("sin-experiencia", "experience", "Experiencia", true, "No hay experiencias", "Si aún no trabajas en esto, suma prácticas, proyectos pagados o voluntariados.");
    const verbos = new Map<string, number>();
    cv.experience.forEach((e, i) => {
        const donde = e.company || e.position || `Experiencia ${i + 1}`, logros = e.achievements.map((l) => l.trim()).filter(Boolean), id = (x: string) => `e${i}-${x}`;
        if (enMeses(e.startDate) === null) nota(id("fecha"), "experience", donde, true, "Falta la fecha de inicio", "Sin fechas no se pueden contar tus años de experiencia.");
        else if (!e.current && !e.endDate) nota(id("fin"), "experience", donde, true, "Falta la fecha de término", "Ponla, o marca que sigues ahí.");
        else if (!e.current && enMeses(e.endDate)! < enMeses(e.startDate)!) nota(id("orden"), "experience", donde, true, "Termina antes de empezar", "Revisa las fechas.");
        if (!logros.length) nota(id("logros"), "experience", donde, true, "No tiene logros", "Escribe dos o tres: qué cambió gracias a tu trabajo, no qué tareas hacías.");
        else if (!logros.some((l) => CIFRA.test(l)) && !CIFRA.test(e.description ?? "")) nota(id("cifras"), "experience", donde, false, "Ningún logro lleva una cifra", "Busca una que puedas respaldar: usuarios, tiempo ahorrado, ventas, tickets, tamaño del equipo.");
        logros.forEach((l, j) => {
            const plana = plano(l).replace(/^[^\p{L}\p{N}]+/u, "");
            if (DEBIL.test(plana)) nota(id(`debil${j}`), "experience", donde, false, "Parte con una frase que esconde lo que hiciste", "Empieza por el verbo del resultado: construí, reduje, migré, diseñé, vendí.", l);
            if (palabras(l) > 38) nota(id(`largo${j}`), "experience", donde, false, `Un logro de ${palabras(l)} palabras`, "Déjalo en una o dos líneas, o divídelo en dos.", l);
            const v = plana.split(" ")[0]!;
            if (v.length > 3) verbos.set(v, (verbos.get(v) ?? 0) + 1);
        });
    });
    for (const [v, veces] of verbos) if (veces >= 4) nota(`repite-${v}`, "experience", "Todos los logros", false, `«${v}» abre ${veces} logros`, "Varía el verbo: repetido, se lee como una lista de tareas.");
    // Vacíos de más de seis meses entre un trabajo y el siguiente
    const tramos = cv.experience.map((e) => ({ de: e.company, a: enMeses(e.startDate), b: e.current ? Infinity : enMeses(e.endDate) })).filter((t): t is { de: string; a: number; b: number } => t.a !== null && t.b !== null).sort((x, y) => x.a - y.a);
    let fin = tramos[0]?.b ?? Infinity;
    for (const t of tramos.slice(1)) {
        const hueco = t.a - fin - 1;
        if (hueco > 6) nota(`hueco-${t.a}`, "experience", t.de, false, `Hay ${hueco} meses sin nada antes de este trabajo`, "Te lo van a preguntar. Si estudiaste o trabajaste por tu cuenta, súmalo; si no, ten lista la respuesta.");
        fin = Math.max(fin, t.b);
    }

    // Habilidades: lo que se declara y nada respalda
    const usadas = new Set(detectar([...cv.experience.flatMap((e) => [e.position, e.description ?? "", ...e.achievements]), ...cv.projects.flatMap((x) => [x.name, x.description ?? "", ...x.technologies, ...(x.highlights ?? [])])].join("\n")));
    const declaradas = new Set(detectar(cv.skills.flatMap((s) => s.items).join("\n")));
    const sinRespaldo = [...declaradas].filter((h) => !usadas.has(h)), sinDeclarar = [...usadas].filter((h) => !declaradas.has(h));
    if (!cv.skills.some((s) => s.items.length)) nota("sin-habilidades", "skills", "Habilidades", true, "No hay habilidades", "Los filtros automáticos buscan aquí las palabras de la oferta.");
    if (sinRespaldo.length >= 3) nota("sin-respaldo", "skills", "Habilidades", false, `${sinRespaldo.length} habilidades no aparecen en ningún trabajo ni proyecto`, "Cuenta dónde las usaste o quítalas: en la entrevista preguntan por ellas.", sinRespaldo.map(nombreHabilidad).join(", "));
    if (sinDeclarar.length) nota("sin-declarar", "skills", "Habilidades", false, `Usaste ${sinDeclarar.length === 1 ? "una tecnología que no está" : `${sinDeclarar.length} tecnologías que no están`} en la lista`, "Agrégalas: ya las respaldas con trabajo.", sinDeclarar.map(nombreHabilidad).join(", "));

    // Proyectos, estudios e idiomas
    cv.projects.forEach((x, i) => {
        if (!x.description?.trim() && !x.highlights?.some((h) => h.trim())) nota(`p${i}-texto`, "projects", x.name || `Proyecto ${i + 1}`, false, "No dice qué resuelve", "Una frase: para quién es y qué hace.");
        else if (!x.url?.trim()) nota(`p${i}-enlace`, "projects", x.name || `Proyecto ${i + 1}`, false, "No tiene enlace", "Si se puede ver o hay código, enlázalo. Es la prueba más barata que tienes.");
    });
    if (!cv.education.length) nota("sin-estudios", "education", "Educación", false, "No hay estudios", "Muchos portales chilenos filtran por título, aunque sea incompleto o en curso.");
    if (!cv.languages?.length) nota("sin-idiomas", "languages", "Idiomas", false, "No hay idiomas", "Para ofertas de afuera, el nivel de inglés es lo primero que filtran.");

    // Extensión: unas 550 palabras por página
    const total = palabras([resumen, ...cv.experience.flatMap((e) => [e.position, e.company, e.description ?? "", ...e.achievements]), ...cv.projects.flatMap((x) => [x.name, x.description ?? "", ...(x.highlights ?? [])]), ...cv.skills.flatMap((s) => s.items)].join(" "));
    const anios = aniosDe(cv.experience.map((e) => ({ cargo: e.position, empresa: e.company, desde: e.startDate, hasta: e.endDate ?? null, actual: e.current, descripcion: null, logros: [] })), hoy);
    if (total > 1100 || (anios < 5 && total > 750)) nota("largo", "experience", "Extensión", false, `Tiene cerca de ${total} palabras`, anios < 5 ? "Con menos de cinco años de experiencia, una página basta. Recorta lo más antiguo." : "Son más de dos páginas. Recorta lo de hace más de diez años.");
    return o.sort((a, b) => Number(b.grave) - Number(a.grave));
}
