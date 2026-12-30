import { BASE, LLAMA } from "../emergencia/estilo";

/** Lo propio del manual. Va dentro del HTML, igual que en /emergencia. */
export const ESTILO = `${BASE}
:root{--palo:#b3bfc7}@media(prefers-color-scheme:dark){:root:not([data-tema=claro]){--palo:#46506a}}:root[data-tema=oscuro]{--palo:#46506a}
.cab{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 16px}.cab a{display:inline-flex;align-items:center;min-height:44px}.cab a+a{font-weight:400;text-decoration:underline}
h1{margin-top:10px;font-size:clamp(2rem,8.5vw,3.25rem);hyphens:auto;hyphenate-limit-chars:12 5 5}
h2{margin-top:40px;font-size:1.5rem}
main>p:first-of-type{margin-bottom:0}
.tal{margin:18px 0 0}
ul,ol{margin:0;padding:0;list-style:none}
html:not(.js) .con-js{display:none}
.lleva>li{border-top:1px solid var(--linea)}.lleva>li:last-child{border-bottom:1px solid var(--linea)}
.lleva a{position:relative;display:block;padding:13px 32px 13px 0;color:var(--txt);text-decoration:none;line-height:1.3}
.lleva a::after{content:"";position:absolute;top:50%;right:8px;width:9px;height:9px;margin-top:-5px;border:solid;border-width:2px 2px 0 0;rotate:45deg;opacity:.6}
.lleva b{display:block;font-size:1.25rem;letter-spacing:-.01em;text-wrap:balance}.lleva span{color:var(--mut)}
search{display:block;margin-top:24px}label{display:block;margin:0 0 9px;font-size:1.25rem;font-weight:700;letter-spacing:-.01em}
input[type=search]{appearance:none;width:100%;min-height:56px;padding:12px 16px;border:2px solid var(--mut);border-radius:12px;background:var(--sup);color:var(--txt);font:inherit;font-size:1.25rem}
#salida>*{margin-top:18px}#salida>p{margin-bottom:0}#salida>p+ul{margin-top:10px}
.urge{margin:20px 0 0;padding:16px 18px;border:2px solid var(--dentro);border-radius:14px;background:var(--sup)}.urge li{padding:7px 0;font-weight:600;line-height:1.38}.urge li+li{border-top:1px solid var(--linea)}
.urge.calma{padding:2px 0 0;border:0;border-radius:0;background:none}.urge.calma li{font-weight:400}
.urge a,.pasos a,.puntos a{font-weight:700;white-space:nowrap}.urge a.ficha,.pasos a.ficha,.puntos a.ficha{font-weight:inherit;white-space:normal}
.pasos{counter-reset:p}.pasos li{position:relative;counter-increment:p;padding:14px 0 14px 46px;border-top:1px solid var(--linea)}.pasos li:last-child{border-bottom:1px solid var(--linea)}
.pasos li::before{content:counter(p);position:absolute;top:13px;left:0;width:32px;height:32px;border-radius:50%;background:var(--txt);color:var(--fondo);font-weight:700;line-height:32px;text-align:center}
.pasos b{display:block;font-size:1.25rem;line-height:1.28;letter-spacing:-.01em;text-wrap:pretty}.pasos div>span{display:block;margin-top:3px}.pasos li>span:not(.nudo){display:block;margin-top:3px}
.puntos li{position:relative;padding:6px 0 6px 30px;max-width:62ch}.puntos li::before{content:"";position:absolute;left:5px;top:1.05em;width:7px;height:7px;margin-top:-3px;border-radius:50%;background:currentColor;opacity:.7}
.puntos.no li::before{left:2px;top:.98em;width:15px;height:3px;margin:0;border-radius:2px;opacity:1}
.con{display:flex;flex-wrap:wrap;align-items:start;gap:10px 18px}.con>div{flex:1 1 9.25rem}.puntos .con{padding-block:14px;max-width:none}.puntos .con::before{top:calc(1.05em + 8px)}
.nudo{position:relative;flex:none;max-width:100%;margin:0;padding:0;border:0;background:none;color:inherit}.pasos .nudo{margin:0}.nudo svg{display:block;max-width:100%;height:auto}.nudo path,.nudo ellipse{fill:none}
.nudo .o,.nudo .t{stroke:var(--txt)}.nudo .c{stroke:var(--sup)}.nudo .n{stroke:var(--boton)}.nudo .p{stroke:var(--mut)}.nudo .p,.nudo .f{fill:var(--palo)}
button.nudo{cursor:grab;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}button.nudo:active{cursor:grabbing}
button.nudo::before,button.nudo::after{content:"";position:absolute;right:0;bottom:0;width:30px;height:30px;border-radius:50%;background:var(--txt)}button.nudo::after{right:9px;bottom:9px;width:11px;height:12px;border-radius:0;background:var(--fondo);clip-path:polygon(0 0,100% 50%,0 100%)}
details{border-top:1px solid var(--linea)}details:last-of-type{border-bottom:1px solid var(--linea)}details[open]{padding-bottom:12px}
summary{position:relative;padding:15px 40px 15px 0;list-style:none;cursor:pointer;font-size:1.25rem;font-weight:700;line-height:1.25;letter-spacing:-.01em}summary::-webkit-details-marker{display:none}
summary::after{content:"";position:absolute;top:50%;right:8px;width:10px;height:10px;margin-top:-8px;border:solid;border-width:0 2px 2px 0;rotate:45deg;opacity:.65}details[open]>summary::after{margin-top:-3px;rotate:-135deg}
.mas{margin-top:40px}.citas li{padding:8px 0;max-width:68ch;line-height:1.4}.citas span{color:var(--mut)}
blockquote{margin:0}.dequien{margin:6px 0 0 30px;color:var(--mut);font-size:1rem}.dequien a{color:inherit}blockquote+.dequien+blockquote{margin-top:16px}
.vence{margin:16px 0 0;padding:12px 16px;border-radius:12px;background:var(--sup);font-weight:650}
.az{columns:2 15rem;column-gap:40px}.az li{padding:7px 0;break-inside:avoid;line-height:1.3}.az span{color:var(--mut)}
.pie{padding-top:36px}
${LLAMA}
@media(hover:hover){.lleva a:hover b,summary:hover{text-decoration:underline 1.5px;text-underline-offset:4px}.boton:hover{background:var(--sup)}}
@media print{:root,:root[data-tema],:root:not([data-tema=claro]){--palo:#ddd;--fondo:#fff;--sup:#fff;--txt:#000;--mut:#333;--linea:#999;--enlace:#000;--dentro:#000;color-scheme:light}
@page{margin:14mm}body{font-size:10.5pt;line-height:1.35}main,.pie{width:100%}.cab,.boton,search,.fila,.llama{display:none!important}h1{margin:0;font-size:22pt}h2{margin:12pt 0 3pt;font-size:13pt;break-after:avoid}.urge{margin-top:8pt;padding:6pt 10pt}.urge li{padding:3pt 0}
.pasos li{padding:5pt 0 5pt 28pt;break-inside:avoid}.pasos li::before{top:5pt;width:18pt;height:18pt;border:1pt solid #000;background:none;color:#000;line-height:17pt}.pasos b,summary,.lleva b{font-size:12pt}.puntos li{padding:2pt 0 2pt 20pt;break-inside:avoid}button.nudo::before,button.nudo::after{content:none}.nudo svg{zoom:.62}.pasos:has(.con),.puntos:has(.con){columns:2;column-gap:22pt}.con>div{flex-basis:6rem}.puntos .con{padding-block:3pt}.puntos .con::before{top:.9em}details::details-content{display:block;content-visibility:visible}details{padding-bottom:4pt!important;break-inside:avoid}summary{padding:5pt 0}summary::after{content:none}
.citas{font-size:9pt}.citas li{padding:2pt 0}.pie{padding:10pt 0 0}article+article{break-before:page}}`;
