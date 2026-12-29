/** La causa de un corte, sacada de un texto en español. Ante la duda, `null`. */
import { llano } from "./limpia";
import type { Causa } from "./tipos";

// Sobre texto llano: minúsculas, sin tildes ni signos. El orden importa: lo más preciso va primero.
const CAUSAS: readonly (readonly [Causa, RegExp])[] = [
    ["aluvion", /\baluvion(?:es|al(?:es)?)?\b|\bflujos? de (?:barro|detritos|lodo)|\bremocion(?:es)? en masa|\bbajadas? de (?:barro|material|lodo)|\bavalanchas? de (?:barro|agua|lodo)|\bmaterial de (?:la )?quebrada|\bbarro y (?:piedras|rocas|agua)|\blodo\b|\bsedimentos?\b|\bbarro\b/],
    ["derrumbe", /\bderrumb\w*|\bdesprendimientos?\b|\bdeslizamientos?\b|\brodados?\b|\b(?:caida|desplazamiento) de (?:rocas?|piedras?|material|tierra|cerro)|\brocas? (?:en|sobre)\b|\bdesplome\b/],
    ["socavon", /\bsocav\w*|\berosion\w*|\bhundimiento\w*|\bagrietamiento\w*|\basentamiento de|\bgrietas?\b|\bforado\b/],
    ["crecida", /\bcrecidas?\b|\bdesbord\w*|\binunda\w*|\banega\w*|\bacumulacion de agua|\bpaso de agua|\bactiva\w* (?:de )?(?:la )?quebradas?|\bquebradas? activas?|\baumento (?:de|del) (?:caudal|cauce)|\baumento cauce|\bbajadas? de (?:la )?(?:quebrada|agua)|\bmarejadas?\b|\bagua (?:en|sobre) (?:la )?(?:calzada|ruta|pista)|\bbaden(?:es)?\b|\bsalida del rio/],
    ["arbol", /\barbol(?:es)?\b(?! (?:de navidad|navideno))|\beucaliptus?\b|\bramas?\b|\bcaida de (?:un )?(?:postes?|cables?|tendido)|\bpostes? (?:caidos?|derribados?|en la)|\bcables? (?:caidos?|en)|\btendido electrico\b/],
    ["nieve", /\bnieves?\b|\bnevad\w*|\bnevazon\w*|\bviento blanco\b|\bavalanchas?\b/], ["hielo", /\bhielo\b|\bescarcha\w*|\bcongelamiento\b/],
    ["incendio", /\bincendi\w*|\bhumo\b|\bfuego\b|\ben llamas\b|\bquema\b/],
    ["choque", /\bchoque\w*|\bchoc[oa]\w*|\bcolision\w*|\bvolcamientos?\b|\bvolco\b|\bvolcad[oa]\b|\batropell\w*|\baccidentes?\b|\bsiniestro vial\b|\btriple impacto\b|\bdesbarranc\w*|\bimpacto (?:entre|vehicular)/],
    ["manifestacion", /\bmanifesta\w*|\bmanifiestan\b|\bprotest\w*|\bbarricad\w*|\bparo (?:de|nacional|camionero)|\bcamioneros\b|\btoma (?:de|del) (?:la )?(?:ruta|camino|carretera)|\bbloqueos?\b|\bbloquean\b|\bmarcha\b/],
    ["viento", /\bvientos?\b|\btornado\b|\btromba\b|\bventisca\b/],
    // «Mal tiempo» no dice si fue nieve, viento o lluvia: se deja así.
    ["tiempo", /\btemporal(?:es)?\b(?! de \w+ (?:horas|dias))|\bmal tiempo\b|\bsistemas? frontal(?:es)?\b|\bfrentes? (?:climaticos?|de mal tiempo)|\bcondiciones (?:climaticas|meteorologicas)|\binestabilidad\w* climatica\w*|\balerta meteorologica|\bprecipitacion\w*|\blluvias?\b/],
    ["obra", /\bobras?\b|\btrabajos?\b|\bmantencion\b|\bmantenimiento\b|\brepavimenta\w*|\breparacion\w*|\bfaenas?\b|\bpavimentacion\b|\bmejoramiento\b|\bconstruccion\b/],
    ["evento", /\bmaraton\w*|\bcorrida\b|\bdesfile\w*|\bcarrera\b|\beventos?\b(?! (?:meteorologico|climatico|natural))|\bferia\b|\bprocesion\b|\bperegrinacion\w*|\btriatlon\w*|\bparade\b|\bciclista internacional|\bfestival\b|\bano nuevo\b|\bfuegos artificiales\b|\bshow\b|\brally\b|\bfonda\w*|\bpartido\b/],
    ["puente", /\bpuentes?\b.{0,40}\b(?:colaps\w*|ced\w+|cay\w+|cortado|danad\w*|dano\w*)|\b(?:colapso|caida|corte) (?:de |del )?puente/],
];
/** Una protesta por una inundación es una protesta. Va primero porque tiene una regla más dura: si se leyera «inundación», un solo medio bastaría para mostrarla. */
const PROTESTA = /\bprotest(?:a|as|an|aron|ando)\b|\bmanifestantes?\b|\bmanifestacion(?:es)?\b|\bbarricad\w*|\b(?:vecin[oa]s|pobladores|trabajador[ae]s|mineros|sindicatos?|gremios?|comuneros|estudiantes|camioneros|pescadores|agricultores|familias|manifestantes|transportistas|dirigentes|funcionarios)\b.{0,60}\b(?:bloque\w+|cortan|cortaron|se toman?|toman?|interrump\w+)\b|\btoma (?:de|del) (?:la )?(?:ruta|camino|carretera)|\bparo (?:indefinido|nacional|camionero|de)\b/;
const PORQUE = /\b(?:por|tras|debido a|producto de|a causa de|a raiz de|a consecuencia de|luego de|despues de|causad[oa]s? por|provocad[oa]s? por|genera|provoca|obliga a|deja|causa)\b/;
/** La causa más cercana a un «por», «tras» o «debido a»; si no hay, la primera de la lista que aparezca. */
export function causaDe(s: string): Causa | null {
    const t = llano(s); if (PROTESTA.test(t)) return "manifestacion"; const i = t.search(PORQUE); let mejor: { c: Causa; d: number } | null = null;
    if (i >= 0) for (const m of t.matchAll(new RegExp(PORQUE, "g"))) for (const [c, r] of CAUSAS) { const x = r.exec(t.slice(m.index, m.index + 70)); if (x && x.index < 32 && (!mejor || x.index < mejor.d)) mejor = { c, d: x.index }; }
    // «Un deslizamiento cortó la ruta tras las lluvias»: lo que cortó fue el deslizamiento. El mal tiempo solo queda si no hay nada más preciso.
    if (mejor?.c === "tiempo") return CAUSAS.find(([k, r]) => !["tiempo", "obra", "evento", "puente"].includes(k) && r.test(t))?.[0] ?? "tiempo";
    return mejor?.c ?? CAUSAS.find(([, r]) => r.test(t))?.[0] ?? null;
}
