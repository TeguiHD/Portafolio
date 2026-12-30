import { BASE } from "../estilo";
import version from "../version.json";
import { COLUMNAS, LAMINA, ORDEN } from "./dibujos";

/** Lo propio de /emergencia/kit. Va dentro del HTML, igual que en /emergencia. */
const MARCA = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")`;
const BIDON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 24'%3E%3Cpath d='M5 0h4v3l4.6 3.4Q16 8 16 11v10q0 3-3 3H3q-3 0-3-3V11q0-3 2.2-4.6L5 4.6Zm5.2 6.6v5.2h2.6V9.4q0-1-.8-1.6Z' fill-rule='evenodd'/%3E%3C/svg%3E")`;
export const ESTILO_KIT = `${BASE}
:root{--agua:#0b6bb8}@media(prefers-color-scheme:dark){:root:not([data-tema=claro]){--agua:#5eb1ff}}:root[data-tema=oscuro]{--agua:#5eb1ff}
main,.cab,.pie{width:min(1120px,100% - 40px)}
.cab{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 16px}.cab a{display:inline-flex;align-items:center;min-height:44px}.cab a+a{font-weight:400;text-decoration:underline}
h1{margin-top:10px;hyphens:auto;hyphenate-limit-chars:10 4 4}main>p:first-of-type{margin-bottom:0}
h2{margin-top:40px}h3{margin:26px 0 8px;font-size:1.25rem;line-height:1.2}
ul,ol{margin:0;padding:0;list-style:none}fieldset{min-width:0;margin:0;padding:0;border:0}legend{padding:0}
html:not(.js) .con-js,.js .sin-js{display:none}.sin-js{margin-top:14px}
/* Tres momentos: se ve uno a la vez. Sin el programa se lee todo seguido. */
.momentos{position:sticky;top:0;z-index:2;margin-top:18px;background:var(--fondo)}.momentos ol{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 6px}.momentos button{display:grid;align-content:start;gap:2px;width:100%;height:100%;min-height:64px;padding:10px 0 9px;border:0;border-bottom:4px solid var(--linea);background:none;color:var(--mut);font:inherit;line-height:1.2;text-align:left;cursor:pointer}.momentos b{font-weight:650}.momentos span{font-size:1rem;font-variant-numeric:tabular-nums}.momentos b{overflow-wrap:anywhere}main[data-ve="1"] li:nth-child(1)>[data-ir],main[data-ve="2"] li:nth-child(2)>[data-ir],main[data-ve="3"] li:nth-child(3)>[data-ir]{border-color:var(--txt);color:var(--txt)}.momentos.suelta{position:static}
.dib{display:block;width:104px;aspect-ratio:8/7;background:url("${LAMINA}?v=${version.escenas}") calc(var(--x)*100%/${COLUMNAS - 1}) calc(var(--y)*100%/${Math.ceil(ORDEN.length / COLUMNAS) - 1})/${COLUMNAS * 100}% auto no-repeat}
.js main[data-ve="1"] :is(#tienes,.res),.js main[data-ve="2"] .res,.js main[data-ve="3"] #tienes{display:none}.js main:is([data-ve="2"],[data-ve="3"]) .casa{display:none}.sigue-a{width:100%;margin-top:26px}
.losetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(128px,100%),1fr));gap:10px}.losetas li{display:grid}.losetas button{position:relative;display:grid;align-content:start;justify-items:center;gap:2px;padding:10px 8px 12px;border:2px solid var(--linea);border-radius:16px;background:var(--sup);color:var(--txt);font:inherit;line-height:1.25;text-align:center;cursor:pointer;touch-action:manipulation}
.losetas .dib{margin-bottom:4px}.losetas b{font-weight:650;hyphens:auto;hyphenate-limit-chars:12 5 5}.losetas span{color:var(--mut);font-variant-numeric:tabular-nums}
.losetas button::after{content:"";position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;background:var(--txt);mask:none;scale:0}.losetas button::before{content:"";position:absolute;z-index:1;top:14px;right:14px;width:16px;height:16px;background:var(--fondo);mask:${MARCA} center/contain no-repeat;scale:0}.losetas [aria-pressed=true]{border-color:var(--txt)}.losetas [aria-pressed=true]::before,.losetas [aria-pressed=true]::after{scale:1}
/* Quien vuelve tiene su propia lista: la de ejemplo no se le muestra ni se mueve bajo su dedo. Si el programa no llega, aparece igual. */
.vuelve .espera{visibility:hidden;animation:aparece 0s 2.5s forwards}@keyframes aparece{to{visibility:visible}}
.cont{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;padding:7px 0;border-top:1px solid var(--linea)}.cont>span:first-child{flex:1 1 7rem}.cont small{display:block;color:var(--mut);font-size:1rem;line-height:1.25}
.paso{display:flex;flex:none;align-items:center}.paso b{min-width:2ch;font-size:1.25rem;font-variant-numeric:tabular-nums;text-align:center}
.paso button{width:46px;height:46px;border:1.5px solid var(--mut);border-radius:10px;background:none;color:var(--txt);font:400 1.5rem/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}.paso button:first-child{margin-right:6px}.paso button:last-child{margin-left:6px}
.paso button[aria-disabled=true]{border-color:var(--linea);color:var(--mut);cursor:default}
.dias{padding:14px 0 0;border-top:1px solid var(--linea)}.dias>div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.dias label{position:relative;display:grid;place-items:center;min-height:48px;padding:6px;border:1.5px solid var(--mut);border-radius:10px;text-align:center;cursor:pointer}
.dias input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}.dias label:has(:checked){border-color:var(--txt);background:var(--txt);color:var(--fondo);font-weight:700}.dias label:has(:focus-visible){outline:3px solid var(--txt);outline-offset:3px}
.opcion{display:flex;gap:12px;align-items:center;min-height:48px;padding:6px 0;cursor:pointer}
input[type=checkbox],.opcion input[type=radio]{appearance:none;display:grid;flex:none;place-content:center;width:26px;height:26px;margin:0;border:2px solid var(--mut);border-radius:7px;background:none;color:var(--fondo);cursor:pointer}.opcion input[type=radio]{border-radius:50%}
input[type=checkbox]::before{content:"";width:16px;height:16px;background:currentColor;mask:${MARCA} center/contain no-repeat;scale:0}input[type=radio]::before{content:"";width:10px;height:10px;border-radius:50%;background:currentColor;scale:0}
input:is([type=checkbox],[type=radio]):checked{border-color:var(--txt);background:var(--txt)}input:is([type=checkbox],[type=radio]):checked::before{scale:1}
#toma{padding:14px 0 8px;border-top:1px solid var(--linea)}:is(#toma,.dias) legend{float:left;width:100%;padding-bottom:8px}#toma legend{padding-bottom:0;font-weight:650}:is(#toma,.dias) legend+*{clear:both}
.aviso{font-weight:650}#basta{margin-top:18px}
.litros{margin:26px 0 0;font-size:1.25rem}.litros b{font-size:clamp(2.25rem,10vw,2.75rem);line-height:1.1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.bidones{display:flex;flex-wrap:wrap;gap:5px;max-width:none;margin:8px 0 10px}.bidones i{width:16px;height:24px;background:var(--agua);opacity:.34;mask:${BIDON} center/contain no-repeat}.bidones i.si{opacity:1}
summary{position:relative;list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}
summary::after{content:"";position:absolute;top:50%;right:8px;width:10px;height:10px;margin-top:-8px;border:solid;border-width:0 2px 2px 0;rotate:45deg;opacity:.7}details[open]>summary::after{margin-top:-3px;rotate:-135deg}
.pliegue{border:solid var(--linea);border-width:1px 0}.pliegue>summary{padding:15px 40px 15px 0;font-size:1.25rem;font-weight:700;line-height:1.25;letter-spacing:-.01em}.pliegue>summary span{display:block;color:var(--mut);font-size:1rem;font-weight:400;letter-spacing:0}.pliegue[open]{padding-bottom:16px}
.especial{margin-top:26px}.especial legend{padding:18px 0 6px;font-weight:700}
/* El contador de cada condición tiene su lugar apartado desde antes: al marcar una, las de abajo no se corren. */
.cond{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;column-gap:10px;border-top:1px solid var(--linea)}.cond .opcion{flex:1 1 8.5rem;line-height:1.3}.cond>span{margin-left:auto}.cond .paso{margin:6px 0}.nada{visibility:hidden}.otra{padding-left:38px}
.sigue{position:sticky;bottom:0;z-index:1;display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 12px;margin-top:10px;background:var(--fondo);border-top:1px solid var(--linea)}
.texto{min-height:48px;padding:6px 0;border:0;background:none;color:var(--enlace);font:inherit;text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.lista>li{position:relative;border-top:1px solid var(--linea)}.lista>li:last-child{border-bottom:1px solid var(--linea)}
.lista label{display:grid;grid-template-columns:26px 60px minmax(0,1fr) fit-content(34%);gap:0 12px;align-items:center;min-height:72px;padding:9px 50px 9px 0;line-height:1.3;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* El nombre va en la misma línea que la cantidad; lo demás ocupa todo el ancho. */
.lista label>span{display:block}.lista label>span b{font-weight:650;hyphens:auto;hyphenate-limit-chars:14 5 5}.lista .dib{width:60px}@media(max-width:599px){.lista label{grid-template-columns:26px 60px minmax(0,1fr)}.lista label>.cuanto{grid-column:3;justify-self:start}}h2[tabindex]{outline:0}#tramites label{grid-template-columns:26px minmax(0,1fr);min-height:56px}#tramites summary{height:56px}.seg,.precio{display:block;margin-top:3px;color:var(--mut);font-size:1rem}.precio span{display:inline-block}
.cuanto{font-variant-numeric:tabular-nums;text-align:right}
.lista details>summary{position:absolute;top:0;right:0;width:48px;height:72px}.lista details>div{padding:0 0 12px 38px}.lista details p{margin-bottom:10px}
.fuente{color:var(--mut);font-size:1rem}.tiendas{display:flex;flex-wrap:wrap;gap:0 18px}.tiendas span{flex:1 0 100%}.tiendas a{min-width:44px;padding:10px 0}.mal{display:block;margin:4px 0 0;color:var(--dentro);font-weight:650}.mal:empty{display:none}.sernac a{display:inline-flex;align-items:center;min-height:44px}
.parte label{display:inline;padding:0;margin-right:8px}.lista .parte label{display:inline}
input[inputmode]{width:6.5rem;min-height:46px;padding:8px 10px;border:1.5px solid var(--mut);border-radius:10px;background:var(--sup);color:var(--txt);font:inherit}
/* Al marcarla, la fila solo cambia de color: se achica recién cuando ya está al final. Si no, la de abajo sube y el toque siguiente cae en otra. */
.lista .si label{color:var(--mut)}#g0 label b{font-weight:400}#g0 :is(.seg,.precio){display:none}
.campos label{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;padding:8px 0}.campos span{flex:1 1 9rem}
.gratis li{padding:12px 0;border-top:1px solid var(--linea)}.gratis li:last-child{border-bottom:1px solid var(--linea)}.gratis p{margin:2px 0 0}.gratis .boton{margin-top:10px}
.marcha{position:sticky;bottom:0;z-index:1;max-width:none;margin:0;padding:12px 0 max(12px,env(safe-area-inset-bottom));background:var(--fondo);border-top:1px solid var(--linea);font-weight:650;line-height:1.35}.suelta{position:static!important}
.lleva{columns:2 18rem;column-gap:40px}.lleva li{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid var(--linea);break-inside:avoid;line-height:1.3}.lleva span{min-width:0;hyphens:auto;hyphenate-limit-chars:10 4 4}.lleva b{flex:none;max-width:45%;text-align:right}
.mas{margin-top:20px}.difieren li{max-width:62ch;margin-bottom:14px}
.citas{columns:2 18rem;column-gap:40px}.citas li{break-inside:avoid}.citas a{display:inline-flex;align-items:center;min-height:44px;line-height:1.3;overflow-wrap:anywhere;hyphens:auto;hyphenate-limit-chars:14 5 5}
.papel{display:none}.pie{padding:40px 0 56px}
@media(hover:hover){.lista label:hover>span b{text-decoration:underline 1px;text-underline-offset:4px}.paso button:not([aria-disabled=true]):hover,.boton:hover{background:var(--sup)}}
@media(min-width:1000px){.js main:is([data-ve="2"],[data-ve="3"]) .casa{display:block}.js main[data-ve="1"] #tienes{display:block}.momentos ol{grid-template-columns:repeat(2,minmax(0,16rem))}.momentos{position:static}.momentos li:first-child{display:none}main[data-ve="1"] li:nth-child(2)>[data-ir]{border-color:var(--txt);color:var(--txt)}.casa .sigue-a{display:none}.sigue-a{width:auto;min-width:16rem}.dos{display:grid;grid-template-columns:23rem minmax(0,1fr);gap:0 72px;align-items:start}.casa.pega{position:sticky;top:20px}.dos h2:first-child,.dos section:first-child>h2,.dos section[hidden]+section>h2{margin-top:36px}}
@media(prefers-reduced-motion:no-preference){input::before,.losetas button::before,.losetas button::after{transition:scale .12s}.dias label,.paso button{transition:background-color .12s}}
@media(forced-colors:active){input:checked::before,.losetas [aria-pressed=true]::before{background:CanvasText}.losetas [aria-pressed=true]{outline:3px solid Highlight}.bidones i{background:CanvasText}.dias label:has(:checked){outline:3px solid Highlight}}
@media(max-width:359px){.cond .paso button{margin:0!important}}
@media print{:root,:root[data-tema],:root:not([data-tema=claro]){--fondo:#fff;--sup:#fff;--txt:#000;--mut:#333;--linea:#999;--enlace:#000;--agua:#000;color-scheme:light}
body{font-size:11pt}h1{font-size:24pt}.no-papel,.con-js,.js .con-js,.boton,.precio,.marcha,.cab,.lista details:not(.imp),.imp>summary,.imp :is(.fuente,.tiendas,.parte),.sernac,.pie p+p{display:none!important}.papel{display:block}.js main .res{display:block!important}.js main .casa,.dib{display:none!important}.lista label{grid-template-columns:20px minmax(0,1fr) fit-content(40%)!important}main,.pie{width:100%}h2{margin-top:18pt;break-after:avoid}.dos{display:block}
.lista label{min-height:0;padding:5pt 0}.lleva li{padding:3pt 0}.mas{margin-top:8pt}.mas>summary{padding:6pt 0}#lista .lista{columns:2;column-gap:24pt}.lista>li{break-inside:avoid}input:checked{background:none}input:checked::before{background:#000}.pie{padding:12pt 0 0}.seg{font-size:10pt}.lista details>div{padding:0 0 4pt 38px;font-size:10pt}.lista details p{margin-bottom:3pt}:is(.mas,.imp)::details-content{display:block;content-visibility:visible}.mas>summary::after{content:none}}`;
