/**
 * Lo que se escribe antes de que la página responda. En un teléfono lento el campo se ve y se puede escribir en él varios
 * segundos antes de que React lo tome: al tomarlo, un campo de varias líneas volvía a su ejemplo y uno de una línea se
 * quedaba con lo escrito, pero el resultado seguía siendo el del ejemplo.
 *
 * Va en línea en el <head> (TemaInicial), porque tiene que estar antes que los programas: anota lo último escrito en cada
 * campo y, cuando React ya lo tomó, lo escribe de nuevo como si se tecleara. React se reconoce porque pone su propio
 * `value` en el elemento, y Preact (la versión en Rust), porque deja ahí sus oyentes en `__e`; el aviso espera a que el navegador quede libre, cuando la página terminó de conectarse.
 * Es la misma idea de PrimerToque (src/modules/juegos/PrimerToque.tsx), para el texto.
 */
export const CODIGO_ESCRITO = `(function(){var m=new Map(),n=0,q=window.requestIdleCallback||function(f){setTimeout(f,250)},`
    + `tomado=function(e){return Object.prototype.hasOwnProperty.call(e,"value")||!!e.__e},`
    // Si el campo ya muestra otra cosa (lo escrito con sus puntos de miles), React lo recibió: no hay nada que repetir.
    + `repetir=function(e){var v=m.get(e),a=document.activeElement===e,i,f;m.delete(e);if(v===undefined||!e.isConnected||v===e.defaultValue||(e.value!==v&&e.value!==e.defaultValue))return;try{i=e.selectionStart;f=e.selectionEnd}catch(x){}`
    // El primer cambio pasa por el `value` de React y el segundo no: así React ve la diferencia y avisa a quien escucha.
    + `var igual=e.value===v;e.value=e.defaultValue;Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),"value").set.call(e,v);if(a&&igual&&i!=null)try{e.setSelectionRange(i,f)}catch(x){}e.dispatchEvent(new Event("input",{bubbles:true}))},`
    + `mirar=function(){m.forEach(function(v,e){if(tomado(e))q(function(){repetir(e)},{timeout:1500})});if(m.size&&n++<400)setTimeout(mirar,100);else m.clear()};`
    + `addEventListener("input",function(s){var e=s.target;if(!s.isTrusted||!e||!/^(text|tel|url|email|number|password|search|textarea)$/.test(e.type))return;`
    + `if(tomado(e)){if(m.has(e)&&e.type!=="textarea")m.set(e,e.value);return}var solo=!m.size;m.set(e,e.value);if(solo){n=0;setTimeout(mirar,100)}},true)})();`;

/**
 * Lo mismo para el primer clic en un botón: se veía, se apretaba y no pasaba nada. Se guarda el último y se repite una vez cuando React toma el
 * botón. Si ese mismo clic fue el que lo despertó, React ya lo entregó (`setTimeout` corre después) y no se repite. Los que abren algo por su cuenta
 * (popover, enviar un formulario) y los de los juegos, que tienen lo suyo, no pasan por aquí.
 */
export const CODIGO_CLIC = `(function(){var c=null,n=0,q=window.requestIdleCallback||function(f){setTimeout(f,250)},`
    + `listo=function(e){var k=Object.keys(e).filter(function(k){return k.indexOf("__reactProps$")===0})[0];return k?{hace:!!e[k].onClick}:e.__e?{hace:!!e.__e.onClick}:null},`
    + `mirar=function(){var e=c,l;if(!e)return;if(!e.isConnected||n++>100){c=null;return}if(!(l=listo(e))){setTimeout(mirar,100);return}if(!l.hace){c=null;return}q(function(){if(c===e){c=null;if(e.isConnected&&!e.disabled)e.click()}},{timeout:1000})};`
    + `addEventListener("click",function(s){var e=s.isTrusted&&s.target&&s.target.closest&&s.target.closest("main button");if(!e||e.closest(".jg-escena")||e.type==="submit"&&e.form||e.hasAttribute("popovertarget")||e.hasAttribute("commandfor"))return;`
    + `if(listo(e)){c=null;return}setTimeout(function(){if(listo(e))return;c=e;n=0;mirar()},0)},true)})();`;
