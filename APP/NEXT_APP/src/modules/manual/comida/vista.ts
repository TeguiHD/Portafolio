import { COMIDAS, NUTRIENTES, POR_DIA, type Comida } from "./cuenta";

/** /manual/comida: cuánto dura lo que hay y qué trae cada comida. Sin JavaScript queda la tabla; la cuenta la hace cliente/comida.ts, en el equipo. */
export const TITULO_COMIDA = "¿Para cuántos días alcanza la comida?";
export const PESTANA_COMIDA = "Qué trae la comida y para cuántos días alcanza", DESCRIPCION_COMIDA = `Anota lo que hay en la casa y cuántos comen: para cuántos días alcanza y qué le falta. Con las calorías y proteínas de ${COMIDAS.filter((c) => c.mesa).length} comidas. Sin internet.`;
const n = (x: number, d = 0) => new Intl.NumberFormat("es-CL", { maximumFractionDigits: d }).format(x);
export const cifra = (v: number | null, k: number): string => (v === null ? "sin dato" : `${n(v, k === 0 || k === 5 ? 0 : k === 7 ? 0 : 1)}${NUTRIENTES[k]![1] ? `\u00a0${NUTRIENTES[k]![1]}` : ""}`);
const mil = (nombre: string) => { const c = COMIDAS.find((x) => x.despensa && x.nombre === nombre)!; return n(Math.round((c.v[0]! * c.kilos * 10) / 10) * 10); };
const grupos = (l: readonly Comida[]) => [...new Set(l.map((c) => c.grupo))].map((g) => [g, l.filter((c) => c.grupo === g)] as const);

const opciones = grupos(COMIDAS.filter((c) => c.despensa)).map(([g, l]) => `<optgroup label="${g}">${l.map((c) => `<option data-m="${c.medida}"${c.nombre === "Arroz" ? " selected" : ""}>${c.nombre}</option>`).join("")}</optgroup>`).join("");
const filas = grupos(COMIDAS.filter((c) => c.mesa)).map(([g, l]) => `<tr class="g"><th colspan="9" scope="colgroup">${g}</th></tr>${l.map((c) => `<tr><th scope="row">${c.nombre}</th>${c.v.map((v, k) => `<td data-v="${v ?? -1}"${v === null ? ' class="nada"' : ""}>${cifra(v, k)}</td>`).join("")}</tr>`).join("")}`).join("");

export const cuerpoComida = (): string => `<h1>${TITULO_COMIDA}</h1>
<p>Una persona necesita unas ${n(POR_DIA)} calorías al día. Un kilo de arroz trae ${mil("Arroz")}; uno de porotos, ${mil("Porotos")}; un litro de aceite, ${mil("Aceite de maravilla")}.</p>
<div class="con-js"><form id="anota"><div class="campo corto"><label for="personas">Personas</label><input id="personas" inputmode="numeric" autocomplete="off" value="1" enterkeyhint="next"></div>
<div class="campo"><label for="que">Qué hay</label><select id="que">${opciones}</select></div><div class="campo corto"><label for="cuanto" id="medida">Kilos</label><input id="cuanto" inputmode="decimal" autocomplete="off" enterkeyhint="done"></div><button class="boton lleno">Agregar</button></form>
<p id="mal" role="alert"></p><ul id="hay"></ul><div id="alcanza" role="status"></div></div>
<h2 id="tabla">Qué trae cada comida</h2><p>En 100 gramos, como llega a la mesa.</p>
<div class="con-js campo"><label for="orden">Ordenar por</label><select id="orden"><option value="">Tipo de comida</option>${NUTRIENTES.map(([t], k) => `<option value="${k}">${t}</option>`).join("")}</select></div><p class="voz" id="dicho" role="status"></p>
<table id="comidas" data-k="1"><caption class="voz">Lo que trae cada comida en 100 gramos</caption><thead><tr><th scope="col">Comida</th>${NUTRIENTES.map(([t]) => `<th scope="col">${t}</th>`).join("")}</tr></thead><tbody>${filas}</tbody></table>
<h2>Conseguir más</h2><ul class="lleva">${[["sembrar", "Sembrar en un macetero"], ["guardar-cosecha", "Guardar la cosecha sin perderla"], ["pescar-con-la-ley", "Pescar: qué dice la ley"], ["repartir", "Repartir lo poco que hay"]].map(([id, t]) => `<li><a href="/manual/${id}"><b>${t}</b></a></li>`).join("")}</ul>
<details class="mas" id="fuentes"><summary>De dónde sale</summary><ul class="puntos"><li>Las ${n(POR_DIA)} calorías son las que <a href="https://www.ennonline.net/fex/3/summary">el Programa Mundial de Alimentos y ACNUR</a> planifican por persona al comienzo de una emergencia. Cambian con el frío, el trabajo pesado, la edad y la salud.</li>
<li>Lo que trae cada comida es de <a href="https://fdc.nal.usda.gov/">FoodData Central</a>, del Departamento de Agricultura de Estados Unidos, abril de 2018. En un envase chileno manda su etiqueta.</li>
<li>Falta proteína si da menos del 10\u00a0% de la energía, y grasa si da menos del 17\u00a0%. Fibra, calcio, hierro y vitamina C faltan si no llegan a la mitad del <a href="https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels">valor diario de la FDA</a>.</li>
<li>Se cuenta solo lo que se come: ni huesos ni cáscaras. No la revisó una persona de nutrición.</li></ul></details>`;

/** La primera columna que se ve en el teléfono es la energía y la segunda, la elegida; con espacio van también las otras tres que dan energía. */
export const ESTILO_COMIDA = `h1{text-wrap:balance}h1+p{margin:14px 0 0}form{display:flex;flex-wrap:wrap;align-items:end;gap:14px 12px;margin-top:26px}.campo{flex:1 1 12rem;min-width:0}.campo.corto{flex:0 1 6.5rem}.campo label{margin-bottom:6px;font-size:1.0625rem}
.campo input,.campo select{width:100%;min-height:52px;padding:10px 12px;border:1.5px solid var(--mut);border-radius:10px;background:var(--sup);color:var(--txt);font:inherit}form .boton{min-height:52px}div.campo:not(form *){max-width:20rem;margin:18px 0}
#mal{margin:10px 0 0;font-weight:650;color:var(--dentro)}#mal:empty{display:none}#hay{margin-top:18px}#hay li{display:flex;align-items:center;gap:12px;border-top:1px solid var(--linea)}#hay li:last-child{border-bottom:1px solid var(--linea)}#hay span{flex:1}#hay button{min-width:44px;min-height:48px;padding:0 4px;border:0;background:none;color:var(--txt);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#alcanza b{display:block;margin-top:22px;font-size:1.75rem;line-height:1.15;letter-spacing:-.02em;text-wrap:balance}#alcanza p{margin:8px 0 0}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}thead th{position:sticky;top:0;background:var(--fondo);vertical-align:bottom;font-size:1rem}th,td{padding:10px 0;border-bottom:1px solid var(--linea);text-align:right;font-weight:400;line-height:1.3}td,thead th+th{padding-left:14px;white-space:nowrap}th:first-child{text-align:left;text-wrap:pretty}thead th,.g th,[aria-sort]{font-weight:700}.g th{padding-top:26px;font-size:1.125rem}.nada{color:var(--mut)}
${NUTRIENTES.map((_, k) => `table:not([data-k="${k}"]) :is(tr:not(.g)>:nth-child(${k + 2}))`).slice(1).join(",")}{display:none}
${NUTRIENTES.map((_, k) => `[data-k="${k}"] td:nth-child(${k + 2})`).join(",")}{font-weight:700}
@media(min-width:700px){${[1, 2, 3].map((k) => `table:not([data-k="${k}"]) :is(tr:not(.g)>:nth-child(${k + 2}))`).join(",")}{display:table-cell}}
@media print{.con-js{display:none!important}thead th{position:static}tr{break-inside:avoid}}`;
