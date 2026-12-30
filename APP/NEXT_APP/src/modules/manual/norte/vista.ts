import { LUGARES, sombra } from "./cielo";
import { cielo, CIELO, ESFERA, palo, PALO } from "./dibujo";

/**
 * «Encontrar norte y sur», para usarlo ahí mismo: con el teléfono plano y un lápiz, con un palo o con las estrellas. Todo se calcula en el equipo.
 * Sin JavaScript quedan los dos dibujos de ejemplo con sus pasos. Lo que se mueve lo hace cliente/norte.ts.
 */
const STGO = { la: -33.45, lo: -70.66 }, DIA = Date.UTC(2026, 8, 22, 15), NOCHE = Date.UTC(2026, 5, 22, 1), svg = (id: string, { x = 0, w, h }: { x?: number; w: number; h: number }, dice: string, dentro: string) => `<svg id="${id}" viewBox="${x} 0 ${w} ${h}" role="img" aria-label="${dice}">${dentro}</svg>`;
const desliza = (id: string, titulo: string) => `<div class="desliza"><label for="${id}">${titulo} <output id="${id}-dice" for="${id}"></output></label><input type="range" id="${id}"></div>`;

export const cuerpoNorte = (pasos: string, noche: string): string => `<section id="norte">
<div class="con-js"><fieldset><legend>¿Qué tienes?</legend>${[["sol", "Sol y lápiz"], ["palo", "Sol y palo"], ["noche", "Estrellas"]].map(([v, t]) => `<label><input type="radio" name="con" value="${v}"><span>${t}</span></label>`).join("")}</fieldset>
<div class="donde"><label for="lugar">¿Cerca de dónde estás?</label><select id="lugar">${LUGARES.map(([n]) => `<option${n === "Santiago" ? " selected" : ""}>${n}</option>`).join("")}</select><button type="button" class="boton" id="aqui">Ubicarme</button></div><p id="aqui-dice" role="status"></p></div>
<div id="m-sol" class="con-js" hidden><h2>Con el sol y este teléfono</h2><div class="dos"><div>${svg("esfera", ESFERA, "Brújula de sol: la flecha roja marca el norte", "")}<p id="sol-dice" role="status"></p></div><div><ol class="pasos"><li><b>Deja el teléfono plano, con la pantalla hacia arriba.</b></li><li><b>Para un lápiz en el círculo del centro.</b></li><li><b>Gira el teléfono hasta que la sombra caiga sobre la línea.</b><span>La flecha roja queda mirando al norte.</span></li></ol></div></div></div>
<div id="m-palo"><h2>Con un palo y dos piedras</h2><div class="dos"><div>${svg("palo", PALO, "Un palo clavado en el suelo, su sombra y dos piedras donde cayó la punta", palo({ ms: DIA + 36e5, lugar: STGO, piedras: [sombra(DIA, STGO)!, sombra(DIA + 36e5, STGO)!], linea: true }))}<div class="con-js">${desliza("inicio", "Primera piedra")}${desliza("espera", "Segunda piedra")}<p id="palo-dice" role="status"></p></div></div><div>${pasos}</div></div></div>
<div id="m-noche"><h2>De noche, con la Cruz del Sur</h2><div class="dos"><div>${svg("cielo", CIELO, "El cielo mirando al sur: la Cruz del Sur, la línea que la alarga cuatro veces y media y el punto del horizonte que queda debajo", cielo({ ms: NOCHE, lugar: STGO, linea: 1 }))}<div class="con-js">${desliza("hora", "A las")}<p id="noche-dice" role="status"></p><button type="button" class="boton" id="cuenta">Contar otra vez</button></div></div><div>${noche}</div></div></div>
</section>`;

export const ESTILO_NORTE = `#norte{margin-top:34px}#norte fieldset{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0;padding:0;border:0}#norte legend{margin-bottom:10px;padding:0;font-size:1.5rem;font-weight:700;letter-spacing:-.02em}
#norte fieldset label{position:relative;margin:0;font-size:1.0625rem;line-height:1.25;cursor:pointer}#norte fieldset input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}#norte fieldset span{display:grid;place-items:center;min-height:56px;padding:8px 4px;text-align:center;border:2px solid var(--linea);border-radius:12px;background:var(--sup)}
#norte fieldset input:checked+span{border-color:var(--txt);background:var(--txt);color:var(--fondo)}#norte fieldset input:focus-visible+span{outline:3px solid var(--txt);outline-offset:3px}
.donde{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:16px}.donde label{flex:1 1 100%;margin:0;font-size:1.0625rem}.donde select{flex:1 1 8rem;min-width:0;min-height:48px;padding:8px 12px;border:1.5px solid var(--mut);border-radius:10px;background:var(--sup);color:var(--txt);font:inherit}#aqui-dice{margin:10px 0 0}#aqui-dice:empty{display:none}
#norte h2{margin-top:28px}#norte svg{display:block;width:100%;height:auto;border-radius:14px}#esfera{max-width:min(420px,calc(100svh - 170px));margin-inline:auto;touch-action:manipulation}
.dos{display:grid;gap:22px}.desliza{margin-top:16px}.desliza label{display:flex;justify-content:space-between;gap:12px;margin:0;font-size:1.0625rem}.desliza output{font-variant-numeric:tabular-nums}.desliza input{display:block;width:100%;height:44px;margin:0;accent-color:var(--txt);cursor:pointer}
#sol-dice,#palo-dice,#noche-dice{margin:12px 0 0;font-size:1.1875rem;font-weight:650;line-height:1.35}#cuenta{margin-top:14px}
@media(min-width:900px){main,.cab,.pie{width:min(1080px,100% - 80px)}.donde label{flex:none}.donde select{flex:0 1 16rem}#norte fieldset{max-width:36rem}.dos{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:44px;align-items:start}}
@media(forced-colors:active){#norte fieldset input:checked+span{forced-color-adjust:none;background:Highlight;color:HighlightText}}
@media print{#norte .con-js{display:none!important}#m-palo,#m-noche{display:block!important}#norte svg{max-width:9cm}}`;
