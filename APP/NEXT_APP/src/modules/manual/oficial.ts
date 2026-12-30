import datos from "./oficial.json" with { type: "json" };

/** Lo de salud que no ha revisado un profesional: frases copiadas letra por letra de guías oficiales que lo permiten, elegidas en scripts/manual/oficial.mjs. */
export interface Oficial {
    id: string; /** El texto de una ley: cada parte es una pregunta que se abre. */ clase?: "ley"; titulo: string; /** Lo que hay que saber antes de leer, con dónde mirarlo. */ antes?: [texto: string, url: string]; /** A quién llamar. Va primero y lo escribe el sitio, no la guía. Vacío: se lee con calma. */ llama: string[];
    partes: { h: string; /** «cifras»: arriba van el nombre y el número de cada línea, y el texto entero queda plegado. */ como?: "cifras" | "ley"; citas: { /** Puesto en `fuentes`. */ de: number; /** De una ley: su artículo, y la frase que encabeza la lista de donde sale. */ art?: string; enc?: string; /** Un grupo va en una sola línea: la primera frase nombra a las demás. */ t: (string | string[])[] }[] }[]; choca: string[]; falta: string[];
    fuentes: { quien: string; lic: keyof typeof LICENCIAS; pagina: string; url: string; fecha: string; bajada: string }[];
}
/** Lo que pide cada fuente para dejarse copiar. */
export const LICENCIAS = {
    mp: { t: "Dominio público en Estados Unidos.", url: "https://medlineplus.gov/about/using/usingcontent/" },
    cdc: { t: "Dominio público en Estados Unidos. Los CDC lo ofrecen gratis en su sitio y no respaldan a este.", url: "https://www.cdc.gov/other/agencymaterials.html" },
    ar: { t: "Licencia Creative Commons Atribución 4.0. Es un extracto.", url: "https://creativecommons.org/licenses/by/4.0/deed.es" },
    es: { t: "El ministerio autoriza reproducirlo citando la fuente.", url: "https://www.sanidad.gob.es/avisoLegal/home.htm" },
    fda: { t: "Dominio público en Estados Unidos.", url: "https://www.fda.gov/about-fda/about-website/website-policies" },
    nci: { t: "Sin derechos de autor: el instituto permite reutilizarlo citándolo.", url: "https://www.cancer.gov/espanol/politicas/derechos-de-autor-y-uso" },
    niddk: { t: "Sin derechos de autor, según el instituto.", url: "https://www.niddk.nih.gov/copyright" },
    insst: { t: "El instituto permite reutilizarlo citando la fuente y su fecha.", url: "https://www.insst.es/informacion-general/aviso-legal" },
    ley: { t: "La Biblioteca del Congreso deja copiar los textos legales.", url: "https://www.bcn.cl/leychile/api/condiciones-de-uso" },
    "do": { t: "Publicado en el Diario Oficial.", url: "" },
    cl: { t: "El ministerio permite reproducirlo para capacitar, sin venderlo.", url: "" },
} as const;
export const OFICIALES = (datos as unknown as (Omit<Oficial, "titulo"> & { t: string })[]).map(({ t, ...x }): Oficial => ({ ...x, titulo: t }));
export const oficial = (id: string) => OFICIALES.find((x) => x.id === id);
/** Con qué otro nombre se busca cada tema en la lupa del sitio. Los dichos del manual no sirven ahí: con «no puedo respirar de miedo», «mi papá no respira» llegaba a salud mental. */
export const BUSCA: Record<string, string> = {
    "no-respira": "reanimacion rcp masaje cardiaco inconsciente", "se-atora": "atragantado atorado heimlich", "sangra-mucho": "hemorragia torniquete", "infarto-o-acv": "infarto derrame cerebral ataque corazon",
    "asma-azucar-alergia": "asma diabetes hipoglicemia anafilaxia", "se-quemo": "quemadura quemo agua hirviendo", "se-intoxico": "intoxicacion veneno cloro remedios", "gas-de-la-estufa": "monoxido carbono", "agua-para-tomar": "potabilizar hervir agua potable",
    "golpe-de-calor": "insolacion", "mucho-frio": "hipotermia", diarrea: "deshidratacion suero vomito", "crisis-de-salud-mental": "ataque panico ansiedad depresion",
    "herida-cortante": "puntos corte sangra", fractura: "hueso quebrado esguince torcedura yeso", "embarazo-alarmas": "embarazada sangrado hinchazon preeclampsia", "despues-del-parto": "puerperio postparto sangrado", "emergencia-radiacion": "nuclear yodo", "ciclo-menstrual": "menstruacion regla dolores ovulacion",
    menopausia: "bochornos climaterio", anticonceptivos: "pastilla condon dia despues", "comer-bien": "nutricion dieta", celiaquia: "gluten celiaco", osteoporosis: "huesos calcio", "cancer-senales": "tumor bulto lunar", vertigo: "mareo mareos", "testosterona-baja": "hormonas",
    "me-controla-la-policia": "control identidad carabineros carnet derechos detenido detencion", "intereses-de-una-deuda": "interes maximo convencional tasa credito usura mora dicom", "hacer-fogata": "fogata quema agricola conaf asado", "guardar-combustible": "bencina parafina bidon litros", "volar-un-dron": "dgac permiso licencia dan 151",
    "pescar-con-la-ley": "licencia pesca sernapesca carnet", "cazar-con-la-ley": "permiso caza sag", "entregar-un-arma": "inscribir pistola escopeta municion herencia",
};
/** Cómo sigue quien busca algo que por ahora solo tiene un teléfono. */
const LEE: Record<string, string[]> = { frio: ["golpe-de-calor", "mucho-frio"], fiebre: ["fiebre", "diarrea"], herido: ["no-respira"], golpe: ["fractura"], parto: ["embarazo-alarmas", "despues-del-parto"], "sangra-mucho": ["sangra-mucho", "herida-cortante"], "arma-encontrada": ["entregar-un-arma"] };
export const leeDe = (id: string): [ruta: string, titulo: string][] => (LEE[id] ?? [id]).flatMap((x) => { const o = oficial(x); return o ? [[x, o.titulo] as [string, string]] : []; });
