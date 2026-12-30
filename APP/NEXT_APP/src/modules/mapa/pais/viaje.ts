/** Avisos de salud para quien viaja, del CDC de Estados Unidos. Son para sus viajeros: no traen lo que pasa allá adentro. */
import { hijo, hijos, dice as textoDe, leerXml } from "../planeta/xml";
import type { Estado } from "../planeta/tipos";
import type { Minuto } from "../tipos";
import { separaPaises } from "./nombres-en";

export interface AvisoViaje { que: string; /** 1, los cuidados de siempre; 2, más cuidados; 3, no viajar si se puede evitar; 4, no viajar. */ nivel: 1 | 2 | 3 | 4; t: Minuto; enlace: string; /** Vale para una parte del país. */ parte?: true }
export interface Avisos { hasta: Minuto; paises: Record<string, AvisoViaje[]>; /** Los que nombran a casi todo el mundo: en la ficha de un país no dicen nada de él. */ casiTodos: AvisoViaje[] }
export type ViajePais = Estado & { avisos: AvisoViaje[] };

const ENFERMEDAD: [RegExp, string][] = [
    [/nipah/i, "virus Nipah"], [/dengue/i, "dengue"], [/rocky mountain/i, "fiebre de las Montañas Rocosas"], [/chikungunya/i, "chikunguña"], [/polio/i, "polio"], [/diphtheria/i, "difteria"], [/yellow fever/i, "fiebre amarilla"], [/paratyphoid/i, "fiebre paratifoidea"], [/resistant.*typhoid/i, "fiebre tifoidea resistente"], [/typhoid/i, "fiebre tifoidea"],
    [/malaria/i, "malaria"], [/hepatitis a\b/i, "hepatitis A"], [/hepatitis e\b/i, "hepatitis E"], [/ebola/i, "ébola"], [/marburg/i, "virus de Marburgo"], [/zika/i, "zika"], [/mening/i, "enfermedad meningocócica"], [/measles/i, "sarampión"], [/cholera/i, "cólera"], [/mpox/i, "mpox"], [/oropouche/i, "fiebre de Oropouche"], [/lassa/i, "fiebre de Lassa"],
    [/plague/i, "peste"], [/rift valley/i, "fiebre del valle del Rift"], [/rabies/i, "rabia"], [/leptospirosis/i, "leptospirosis"], [/(avian|bird) (influenza|flu)/i, "influenza aviar"], [/crimean/i, "fiebre de Crimea-Congo"], [/japanese encephalitis/i, "encefalitis japonesa"], [/\bmers\b|middle east respiratory/i, "MERS"], [/covid/i, "covid-19"], [/west nile/i, "virus del Nilo Occidental"],
];
/** Nombrando a más que estos, el aviso es de todo el mundo. */
const CASI_TODOS = 60, DEL_CDC = "https://wwwnc.cdc.gov/travel/notices/";
const limpio = (s: string) => s.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();

export function leeAvisos(xml: string): Avisos {
    const canal = hijo(leerXml(xml, { maxNodos: 5_000 }), "channel"), paises: Record<string, AvisoViaje[]> = Object.create(null), casiTodos: AvisoViaje[] = []; let hasta = 0;
    for (const i of hijos(canal, "item")) {
        const titulo = limpio(textoDe(i, "title")), m = /^Level ([1-4]) - (.{3,120}?)(?: in (?:the )?(.+))?$/.exec(titulo), enlace = textoDe(i, "link"), t = Math.floor(Date.parse(textoDe(i, "pubDate")) / 60_000);
        if (!m || !enlace.startsWith(DEL_CDC) || /[\s"<>]/.test(enlace) || !Number.isFinite(t)) continue;
        // La lista de países viene varias veces y las primeras, cortadas: vale la última. Sin lista, los que nombra el título.
        const listas = textoDe(i, "description").split(/Country List ?:/i), donde = separaPaises(m[3] ?? ""), son = listas.length > 1 ? separaPaises(listas.at(-1)!).son : donde.son;
        const que = ENFERMEDAD.find(([r]) => r.test(m[2]!))?.[1] ?? `«${m[2]!.replace(/^Global /, "").slice(0, 60)}»`;
        const parte = listas.length < 2 && /\p{L}{2,}/u.test(donde.resto.replace(/\b(the|of|and|republic|parts?)\b/g, ""));
        const a: AvisoViaje = { que, nivel: Number(m[1]) as AvisoViaje["nivel"], t, enlace, ...(parte && { parte: true as const }) };
        hasta = Math.max(hasta, t);
        if (son.length > CASI_TODOS) casiTodos.push(a); else for (const p of son) (paises[p] ??= []).push(a);
    }
    if (!hasta) throw new Error("CDC: ningún aviso legible");
    // Lo más serio primero. De la misma enfermedad queda el aviso de más nivel.
    for (const [p, l] of Object.entries(paises)) paises[p] = l.sort((a, b) => b.nivel - a.nivel || b.t - a.t).filter((a, k, todos) => todos.findIndex((b) => b.que === a.que) === k);
    return { hasta, paises, casiTodos };
}
