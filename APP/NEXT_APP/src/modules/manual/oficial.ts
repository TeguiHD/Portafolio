import datos from "./oficial.json" with { type: "json" };

/** Lo de salud que todavía no revisa alguien de urgencias: frases copiadas letra por letra de guías oficiales que lo permiten, elegidas en scripts/manual/oficial.mjs. */
export interface Oficial {
    id: string; titulo: string; /** A quién llamar. Va primero y lo escribe el sitio, no la guía. */ llama: string[];
    partes: { h: string; citas: { /** Puesto en `fuentes`. */ de: number; t: string[] }[] }[]; choca: string[]; falta: string[];
    fuentes: { quien: string; lic: keyof typeof LICENCIAS; pagina: string; url: string; fecha: string; bajada: string }[];
}
/** Lo que pide cada fuente para dejarse copiar. */
export const LICENCIAS = {
    mp: { t: "Dominio público en Estados Unidos.", url: "https://medlineplus.gov/about/using/usingcontent/" },
    cdc: { t: "Dominio público en Estados Unidos. Los CDC lo ofrecen gratis en su sitio y no respaldan a este.", url: "https://www.cdc.gov/other/agencymaterials.html" },
    ar: { t: "Licencia Creative Commons Atribución 4.0. Es un extracto.", url: "https://creativecommons.org/licenses/by/4.0/deed.es" },
    es: { t: "El ministerio autoriza reproducirlo citando la fuente.", url: "https://www.sanidad.gob.es/avisoLegal/home.htm" },
    cl: { t: "El ministerio permite reproducirlo para capacitar, sin venderlo.", url: "" },
} as const;
export const OFICIALES = (datos as unknown as (Omit<Oficial, "titulo"> & { t: string })[]).map(({ t, ...x }): Oficial => ({ ...x, titulo: t }));
export const oficial = (id: string) => OFICIALES.find((x) => x.id === id);
/** Con qué otro nombre se busca cada tema en la lupa del sitio. Los dichos del manual no sirven ahí: con «no puedo respirar de miedo», «mi papá no respira» llegaba a salud mental. */
export const BUSCA: Record<string, string> = {
    "no-respira": "reanimacion rcp masaje cardiaco inconsciente", "se-atora": "atragantado atorado heimlich", "sangra-mucho": "hemorragia torniquete", "infarto-o-acv": "infarto derrame cerebral ataque corazon",
    "asma-azucar-alergia": "asma diabetes hipoglicemia anafilaxia", "se-quemo": "quemadura agua hirviendo", "se-intoxico": "intoxicacion veneno cloro remedios", "gas-de-la-estufa": "monoxido carbono", "agua-para-tomar": "potabilizar hervir agua potable",
    "golpe-de-calor": "insolacion", "mucho-frio": "hipotermia", diarrea: "deshidratacion suero vomito", "crisis-de-salud-mental": "ataque panico ansiedad depresion",
};
/** Cómo sigue quien busca algo que por ahora solo tiene un teléfono. */
const LEE: Record<string, string[]> = { frio: ["golpe-de-calor", "mucho-frio"], fiebre: ["diarrea"], herido: ["no-respira"] };
export const leeDe = (id: string): [ruta: string, titulo: string][] => (LEE[id] ?? [id]).flatMap((x) => { const o = oficial(x); return o ? [[x, o.titulo] as [string, string]] : []; });
