import datos from "./frases.json" with { type: "json" };

/** /manual/frases: pedir ayuda a quien no habla español. Cada traducción es de un hablante nativo de Tatoeba, tal cual, con su autor. Sin JavaScript se lee igual; el programa la muestra en grande y la dice en voz alta. */
export type Traducida = [texto: string, id: number, autor: string];
export interface Frase { id: string; es: string; grupo: string; t: Record<string, Traducida> }
export interface Idioma { id: string; es: string; propio: string }
export const IDIOMAS = datos.idiomas as Idioma[], FRASES = datos.frases as unknown as Frase[];
const GRUPOS = [...new Set(FRASES.map((f) => f.grupo))];
/** Los que se escriben de derecha a izquierda. */
const AL_REVES = new Set(["ar"]);

export const TITULO_FRASES = "Pedir ayuda en otro idioma", PESTANA_FRASES = "Frases de emergencia en otros idiomas";
const enLista = new Intl.ListFormat("es", { type: "conjunction" });
export const DESCRIPCION_FRASES = `Necesito un médico, no puedo respirar, estoy perdido: ${FRASES.length} frases en ${IDIOMAS.length} idiomas, traducidas por hablantes nativos. Se leen sin internet.`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const deIdioma = (l: string) => FRASES.filter((f) => f.t[l]);

const fila = (f: Frase, l: string) => { const [t, id, a] = f.t[l]!; return `<li><button type="button" data-id="${id}" data-a="${esc(a)}"><span>${esc(f.es)}</span><b lang="${l}"${AL_REVES.has(l) ? ' dir="rtl"' : ""}>${esc(t)}</b></button></li>`; };
const idioma = (i: Idioma) => `<details name="idioma" id="${i.id}"><summary>${i.es}${i.propio === i.es ? "" : `<span lang="${i.id}">${esc(i.propio)}</span>`}</summary>${GRUPOS.map((g) => { const l = deIdioma(i.id).filter((f) => f.grupo === g); return l.length ? `<h2>${g}</h2><ul class="frases">${l.map((f) => fila(f, i.id)).join("")}</ul>` : ""; }).join("")}</details>`;

export const cuerpoFrases = (): string => { const autores = [...new Set(FRASES.flatMap((f) => Object.values(f.t).map((x) => x[2])))].sort((a, b) => a.localeCompare(b, "es")); return `<h1>${TITULO_FRASES}</h1>
<p>Busca la frase y muéstrale la pantalla a la otra persona.</p>
<div id="idiomas">${IDIOMAS.map(idioma).join("")}</div>
<dialog id="grande" closedby="any" aria-labelledby="dicha"><p id="dicha"></p><p id="original"></p><div class="fila"><button type="button" class="boton lleno" id="oir" hidden>Escuchar</button><button type="button" class="boton" id="cerrar">Cerrar</button></div><p id="autor"></p></dialog>
<details class="mas" id="fuentes"><summary>De dónde sale</summary><p>Son de <a href="https://tatoeba.org/es/">Tatoeba</a>, con licencia <a href="https://creativecommons.org/licenses/by/2.0/fr/deed.es">CC BY 2.0</a>. Las tradujo gente que dice hablar ese idioma desde la infancia. No las revisó un intérprete, y si una frase no tenía traducción así, falta. Tampoco está el creole haitiano: ahí casi no hay.</p><p>${enLista.format(autores.map(esc))}.</p></details>`; };

export const ESTILO_FRASES = `h1{text-wrap:balance}h1+p{margin:14px 0 0}#idiomas{margin-top:26px}#idiomas summary span{margin-left:10px;font-weight:400;font-size:1.0625rem;color:var(--mut)}#idiomas h2{margin:18px 0 4px;font-size:1.0625rem;letter-spacing:0;color:var(--mut)}
.frases li{border-top:1px solid var(--linea)}.frases button{display:block;width:100%;padding:12px 0;border:0;background:none;color:var(--txt);font:inherit;text-align:start;cursor:pointer}.frases span{display:block;color:var(--mut);line-height:1.3}.frases b{display:block;font-size:1.25rem;line-height:1.35}.frases [dir=rtl]{text-align:right}html:not(.js) .frases button{cursor:auto}
dialog{width:min(860px,100% - 24px);max-height:calc(100dvh - 24px);margin:auto;padding:28px 24px 22px;border:0;border-radius:18px;background:var(--sup);color:var(--txt)}dialog::backdrop{background:#0a1122b8}#dicha{margin:0;max-width:none;font-size:clamp(2.25rem,11vw,5rem);font-weight:700;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}#dicha:lang(ja){word-break:auto-phrase}#original{margin:14px 0 24px;color:var(--mut);font-size:1.25rem}#autor{margin:16px 0 0;color:var(--mut);font-size:1rem}
@media(hover:hover){.frases button:hover b{text-decoration:underline 1.5px;text-underline-offset:4px}}
@media print{#idiomas details{break-inside:avoid-page}.frases{columns:2}.frases li{break-inside:avoid}.frases button{padding:3pt 0}.frases b{font-size:11pt}}`;
