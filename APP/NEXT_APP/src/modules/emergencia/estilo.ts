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
export const LLAMA = `.llama{position:fixed;inset:auto 0 0;display:grid;grid-template-columns:repeat(3,1fr);gap:1px;border-top:1px solid var(--linea);background:var(--linea);padding-bottom:env(safe-area-inset-bottom)}
.llama a{display:grid;place-items:center;min-height:60px;padding:8px 4px;background:var(--sup);color:var(--txt);text-align:center;text-decoration:none;font-size:1rem;line-height:1.2}.llama b{font-size:1.25rem}
.llama a:focus-visible{outline-offset:-4px}
@media(min-width:900px){.llama{display:none}.pie{padding-bottom:48px}}`;
export const ESTILO = `${BASE}
details{border-top:1px solid var(--linea)}details:last-of-type{border-bottom:1px solid var(--linea)}
summary{position:relative;padding:16px 40px 16px 0;list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}
summary::after{content:"";position:absolute;top:26px;right:8px;width:10px;height:10px;border:solid;border-width:0 2px 2px 0;rotate:45deg;opacity:.65}
details[open]>summary::after{rotate:-135deg;top:32px}
summary span{display:block;color:var(--mut)}summary b{display:block;font-size:1.5rem;line-height:1.2;letter-spacing:-.015em;text-wrap:balance}
details ul{margin:0;padding:0 0 4px;list-style:none}details li{position:relative;padding:0 0 10px 30px;max-width:62ch}
li::before{content:"";position:absolute;left:4px;top:.35em;width:6px;height:11px;border:solid;border-width:0 2.5px 2.5px 0;rotate:45deg}
li.no::before{left:2px;top:.68em;width:14px;height:0;border-width:0 0 2.5px;rotate:0deg}
details p{padding-left:30px}.fuente{color:var(--mut);font-size:1rem;padding-bottom:6px}
.res{margin:18px 0 0}.res>h3{margin:0 0 8px;font-size:1.5rem;line-height:1.2;letter-spacing:-.015em;text-wrap:balance}.res>h3.dentro{color:var(--dentro)}
.res h4{margin:22px 0 4px;font-size:1.125rem}
.plano{display:block;width:100%;aspect-ratio:1;max-height:62svh;margin:16px 0 8px;border-radius:12px;background:var(--sup)}
.plano .area{fill:#e6394626;stroke:#e63946;stroke-width:1.5}.plano .via{fill:none;stroke:#fff;stroke-width:6}.plano .via.az{stroke:#005ce6;stroke-width:3}.plano .error{fill:#1f8fff33;stroke:#1f8fff}.plano .yo{fill:#1f8fff;stroke:#fff;stroke-width:3}
.plano .pe{fill:#348c36;stroke:#fff;stroke-width:1.5}.plano text{font:700 11px system-ui,sans-serif;fill:#fff;text-anchor:middle}.plano .esc{fill:var(--txt);text-anchor:start;font-size:12px}.plano .regla{stroke:var(--txt);stroke-width:2;fill:none}
.clave{display:flex;flex-wrap:wrap;gap:4px 18px;margin:0 0 12px;padding:0;list-style:none;color:var(--mut);font-size:1rem}.clave li{display:flex;align-items:center;gap:8px;padding:0}.clave li::before{position:static;rotate:0deg;border:0;width:14px;height:14px;border-radius:50%;background:var(--c)}.clave li.c::before{border-radius:3px}.clave li.l::before{height:4px;border-radius:2px}.clave li.a::before{border-radius:3px;background:#e6394640;outline:1.5px solid #e63946}
label{display:block;margin:14px 0 6px;font-weight:650}select{width:100%;max-width:26rem;min-height:48px;padding:10px 12px;border:1.5px solid var(--linea);border-radius:10px;background:var(--sup);color:var(--txt);font:inherit}
.pts{margin:0 0 14px;padding:0;list-style:none}.pts li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:10px 0;border-top:1px solid var(--linea)}.pts li:last-child{border-bottom:1px solid var(--linea)}.pts li::before{content:none}.pts p{margin:0}.pts .fila{margin:0}.pts .boton{padding-inline:14px}
${LLAMA}
@media(forced-colors:active){.plano .area{fill:none}}
@media print{.llama,.boton,select,label{display:none}details>*{display:block!important}}`;
