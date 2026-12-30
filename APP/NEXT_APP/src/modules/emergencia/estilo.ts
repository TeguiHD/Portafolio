/** Los estilos de /emergencia van dentro del HTML: con una red lenta, pedir una hoja aparte cuesta más que leerla. Los colores son los de tokens.css. */
const CLARO = "--fondo:#e4edef;--sup:#f6fafa;--linea:#14233b2e;--txt:#14233b;--mut:#465872;--enlace:#075a94;--dentro:#b3103a;color-scheme:light";
const OSCURO = "--fondo:#0f1a31;--sup:#1a2a4a;--linea:#ffffff2e;--txt:#f3efe4;--mut:#adb9d0;--enlace:#8cc4ff;--dentro:#ff8f9c;color-scheme:dark";
/** Lo que comparten /emergencia y /emergencia/kit. */
export const BASE = `:root{${CLARO};--boton:#ffbf47;--tinta:#2b1a02}
@media(prefers-color-scheme:dark){:root:not([data-tema=claro]){${OSCURO}}}
:root[data-tema=oscuro]{${OSCURO}}
*{box-sizing:border-box}
html{background:var(--fondo);-webkit-text-size-adjust:100%;text-size-adjust:100%;scroll-padding:1rem 0 6rem}
body{margin:0;color:var(--txt);font:400 1.0625rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
main,.cab,.pie{width:min(720px,100% - 40px);margin-inline:auto}
.cab{padding-top:18px}.cab a{color:var(--txt);font-weight:700;text-decoration:none}
h1{margin:18px 0 0;font-size:clamp(2.125rem,9vw,3.25rem);line-height:1.02;letter-spacing:-.03em}
h2{margin:52px 0 10px;font-size:1.625rem;line-height:1.15;letter-spacing:-.02em;text-wrap:balance}
p{margin:0 0 12px;max-width:62ch;text-wrap:pretty}
main>p:first-of-type{margin:12px 0 24px}
a{color:var(--enlace);text-underline-offset:3px}
:focus-visible{outline:3px solid var(--txt);outline-offset:3px;border-radius:4px}
.boton{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border:1.5px solid var(--linea);border-radius:10px;background:none;color:var(--txt);font-family:inherit;font-size:1.0625rem;font-weight:650;line-height:1.25;text-decoration:none;cursor:pointer}
.boton.lleno{border-color:transparent;background:var(--boton);color:var(--tinta)}
.fila{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
[hidden]{display:none!important}
.tel{margin:0;padding:0;list-style:none}.tel li{border-top:1px solid var(--linea)}.tel li:last-child{border-bottom:1px solid var(--linea)}.tel li::before{content:none}
.tel a{display:flex;align-items:baseline;gap:16px;min-height:56px;padding:13px 0;color:var(--txt);text-decoration:none}.tel b{min-width:2.4em;font-size:1.5rem;line-height:1.2;font-variant-numeric:tabular-nums}.tel span span{color:var(--mut)}
.voz{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.pie{padding:28px 0 112px;color:var(--mut)}.pie p{margin-bottom:8px}`;
/** Los tres teléfonos, siempre a mano en el celular. */
export const LLAMA = `.llama{position:fixed;inset:auto 0 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;border-top:1px solid var(--linea);background:var(--linea);padding-bottom:env(safe-area-inset-bottom)}
.llama a{display:grid;place-items:center;min-height:60px;padding:8px 4px;background:var(--sup);color:var(--txt);text-align:center;text-decoration:none;font-size:min(1rem,5vw);line-height:1.2}.llama b{font-size:1.25em}
.llama a:focus-visible{outline-offset:-4px}
@media(min-width:900px){.llama{display:none}.pie{padding-bottom:48px}}`;
/** Los dibujos para tocar y lo que abre cada uno, sin JavaScript: también los usa el índice del manual. */
export const LOSETAS = `.que{display:grid;grid-template-columns:repeat(auto-fit,minmax(max(5.6rem,30%),1fr));gap:6px;margin:14px -8px 20px}
.que a{display:flex;flex-direction:column;align-items:center;padding:6px 2px 10px;border-radius:14px;color:var(--txt);text-align:center;text-decoration:none;font-weight:650;line-height:1.2}
.que img{display:block;width:100%;height:auto}.que img{transition:translate .2s cubic-bezier(.2,.8,.3,1)}
.que a:active{background:var(--sup)}@media(hover:hover){.que a:hover{background:var(--sup)}.que a:hover img{translate:0 -4px}}
.guia{display:none;scroll-margin-top:-12px}.guia:target{display:block}main:has(.guia:target) .inicio{display:none}
.vuelve{margin:6px 0 0}.vuelve a{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--txt);font-weight:650;text-decoration:none}.vuelve a::before{content:"";width:9px;height:9px;border:solid;border-width:0 0 2.5px 2.5px;rotate:45deg}`;
export const ESTILO = `${BASE}
main{width:min(1040px,100% - 40px)}.cab,.pie{width:min(1040px,100% - 40px)}
h1{margin-top:10px;font-size:clamp(1.625rem,7.4vw,2.75rem);line-height:1.1}.guia h2{margin:4px 0 16px;font-size:clamp(1.5rem,6.4vw,2.25rem)}
${LOSETAS}
.foto img{display:block;width:100%;height:auto}
.pasos{margin:0;padding:0;list-style:none;display:grid;gap:28px}.pasos li{position:relative}.pasos li::before{content:none}
.foto{position:relative;max-width:420px;margin-inline:auto}
.pasos p{margin:8px 0 12px;font-size:1.375rem;font-weight:650;line-height:1.25;letter-spacing:-.01em;text-wrap:balance}.pasos li:first-child p{font-size:clamp(1.75rem,8vw,2.25rem);line-height:1.1;letter-spacing:-.025em}
.no .foto::after{content:"";position:absolute;top:4%;right:4%;width:68px;height:68px;border:9px solid #d2281e;border-radius:50%;background:linear-gradient(45deg,transparent calc(50% - 4.5px),#d2281e calc(50% - 4.5px) calc(50% + 4.5px),transparent calc(50% + 4.5px))}
.boton span{font-weight:450}.llamar{gap:8px;border-color:transparent;background:#b3103a;color:#fff;flex:1 1 9rem;max-width:420px}
.mando{position:sticky;bottom:calc(61px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:0 10px;margin:0 -20px;padding:0 20px 12px;background:var(--fondo)}.tramos{flex:1 0 100%;display:flex;gap:6px;margin:0;padding:0}.mando .lleno{flex:1 0 auto}
.tramos button{flex:1;min-width:24px;height:44px;padding:0;border:0;background:none;cursor:pointer}.tramos button::before{content:"";display:block;height:6px;border-radius:3px;background:var(--linea)}.tramos button[aria-current]::before{background:var(--txt)}
.mando .boton[aria-disabled=true]{opacity:.45}.texto{min-height:44px;padding:0;border:0;background:none;color:var(--enlace);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@media(max-width:899.98px){
.js .pasos:not(.lista){display:flex;gap:0;margin-inline:-20px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none}.js .pasos::-webkit-scrollbar{display:none}
.js .pasos:not(.lista)>li{flex:0 0 100%;padding-inline:20px;scroll-snap-align:start;scroll-snap-stop:always}
.js .pasos:not(.lista) .foto{max-width:min(420px,38svh)}
}
@media(min-width:900px){
.que{grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.abajo{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:64px}.abajo h2:first-child{margin-top:36px}
.guia>.tel{display:grid;grid-template-columns:1fr 1fr;column-gap:48px}.guia>.tel li:nth-last-child(2):nth-child(odd){border-bottom:1px solid var(--linea)}
.pasos{grid-template-columns:repeat(3,1fr);gap:36px 32px;margin-bottom:28px;counter-reset:p}.pasos li{counter-increment:p}.pasos li:first-child p{font-size:1.75rem}
.mando,.texto{display:none}
}
@media(prefers-reduced-motion:no-preference){.js .pasos{scroll-behavior:smooth}.guia:target{animation:entra .22s cubic-bezier(.2,.8,.3,1)}@keyframes entra{from{scale:.965}}}
.fuente{color:var(--mut);font-size:1rem}.manda{color:var(--mut)}
.elige{display:flex;gap:8px;margin:10px 0}.elige button[aria-pressed=true]{border-color:var(--txt);background:var(--txt);color:var(--fondo)}
.cercano{margin:18px 0;padding:0;list-style:none}.cercano li{padding:12px 0;border-top:1px solid var(--linea)}.cercano li:last-child{border-bottom:1px solid var(--linea)}.cercano li::before{content:none}.cercano b{display:block}.cercano span{color:var(--mut)}
.res{margin:18px 0 0}.res>h3{margin:0 0 8px;font-size:1.5rem;line-height:1.2;letter-spacing:-.015em;text-wrap:balance}.res>h3.dentro{color:var(--dentro)}
.res h4{margin:22px 0 4px;font-size:1.125rem}
.plano{display:block;width:100%;aspect-ratio:1;max-height:62svh;margin:16px 0 8px;border-radius:12px;background:var(--sup)}
.plano .area{fill:#e6394626;stroke:#e63946;stroke-width:1.5}.plano .via{fill:none;stroke:#fff;stroke-width:6}.plano .via.az{stroke:#005ce6;stroke-width:3}.plano .error{fill:#1f8fff33;stroke:#1f8fff}.plano .yo{fill:#1f8fff;stroke:#fff;stroke-width:3}
.plano .pe{fill:#348c36;stroke:#fff;stroke-width:1.5}.plano text{font:700 11px system-ui,sans-serif;fill:#fff;text-anchor:middle}.plano .esc{fill:var(--txt);text-anchor:start;font-size:12px}.plano .regla{stroke:var(--txt);stroke-width:2;fill:none}
.clave{display:flex;flex-wrap:wrap;gap:4px 18px;margin:0 0 12px;padding:0;list-style:none;color:var(--mut);font-size:1rem}.clave li{display:flex;align-items:center;gap:8px;padding:0}.clave li::before{content:"";width:14px;height:14px;border-radius:50%;background:var(--c)}.clave li.c::before{border-radius:3px}.clave li.l::before{height:4px;border-radius:2px}.clave li.a::before{border-radius:3px;background:#e6394640;outline:1.5px solid #e63946}
label{display:block;margin:14px 0 6px;font-weight:650}select{width:100%;max-width:26rem;min-height:48px;padding:10px 12px;border:1.5px solid var(--linea);border-radius:10px;background:var(--sup);color:var(--txt);font:inherit}
.pts{margin:0 0 14px;padding:0;list-style:none}.pts li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:10px 0;border-top:1px solid var(--linea)}.pts li:last-child{border-bottom:1px solid var(--linea)}.pts li::before{content:none}.pts p{margin:0}.pts .fila{margin:0}.pts .boton{padding-inline:14px}
${LLAMA}
@media(forced-colors:active){.plano .area{fill:none}}
@media print{.llama,.boton,select,label,.mando,.vuelve,.que{display:none}.guia,.inicio{display:block!important}}`;
