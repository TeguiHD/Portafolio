/**
 * Lo que se escribe o se elige antes de que la página responda. En un teléfono lento el campo se ve y se puede usar varios segundos antes
 * de que React lo tome. Al tomarlo, un campo de varias líneas volvía a su ejemplo, y en los demás (una línea, casillas, listas, deslizadores)
 * se veía lo elegido con el resultado de antes.
 *
 * Va en línea en el <head> (TemaInicial), porque tiene que estar antes que los programas: anota lo último de cada campo y, cuando React ya lo
 * tomó, lo repite como si se hiciera de nuevo. React se reconoce porque deja sus propiedades en el elemento, y Preact (la versión en Rust),
 * porque deja ahí sus oyentes en `__e`; se espera a que el navegador quede libre, cuando la página terminó de conectarse.
 *
 * Lo que se escribe DESPUÉS de que React tomó el campo ya le llegó entero: se borra la nota. Repetirla era peor que no hacer nada, porque
 * llevaba el texto a medio ordenar («185.0000») y el campo terminaba en 185 en vez de 1.850.000 (30-12-2026). La excepción es el campo que
 * alguien devolvió a su ejemplo antes de la repetición: ahí la letra nueva se suma a lo anotado.
 */
export const CODIGO_ESCRITO = `(function(){var m=new Map(),n=0,q=window.requestIdleCallback||function(f){setTimeout(f,250)},P=Object.prototype.hasOwnProperty,`
    + `tomado=function(e){return P.call(e,"value")||P.call(e,"checked")||!!e.__e||Object.keys(e).some(function(k){return k.indexOf("__reactProps$")===0})},`
    + `avisa=function(e,t){e.dispatchEvent(new Event(t,{bubbles:true}))},`
    + `repetir=function(e){var o=m.get(e),t=e.type,a=document.activeElement===e,v,i,f;m.delete(e);if(!o||!e.isConnected||e.disabled)return;v=o.v;`
    // Una casilla vuelve a como estaba y se aprieta de nuevo; una lista o un archivo solo necesitan el aviso.
    + `if(t==="checkbox"||t==="radio"){e.checked=!v;e.click();return}if(t==="file"){avisa(e,"change");return}if(t==="select-one"){e.value=v;if(e.value===v)avisa(e,"change");return}`
    // Si el campo ya muestra otra cosa (lo escrito con sus puntos de miles), React lo recibió: no hay nada que repetir.
    + `if(v===e.defaultValue||(e.value!==v&&e.value!==e.defaultValue))return;try{i=e.selectionStart;f=e.selectionEnd}catch(x){}`
    // El primer cambio pasa por el `value` de React y el segundo no: así React ve la diferencia y avisa a quien escucha.
    + `var igual=e.value===v;e.value=e.defaultValue;Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),"value").set.call(e,v);if(a&&igual&&i!=null)try{e.setSelectionRange(i,f)}catch(x){}avisa(e,"input")},`
    + `mirar=function(){m.forEach(function(o,e){if(tomado(e))q(function(){repetir(e)},{timeout:1500})});if(m.size&&n++<400)setTimeout(mirar,100);else m.clear()},`
    // Se saca y se vuelve a poner para que quede al final: en un grupo de opciones manda la última elegida.
    + `anota=function(e,v){var solo=!m.size;m.delete(e);m.set(e,{v:v});if(solo){n=0;setTimeout(mirar,100)}};`
    + `addEventListener("input",function(s){var e=s.target,o,d,i,x;if(!s.isTrusted||!e||!/^(text|tel|url|email|number|password|search|textarea|range|date|time|month|week|datetime-local|color)$/.test(e.type))return;`
    + `if(!tomado(e)){anota(e,e.value);return}if(!(o=m.get(e)))return;d=s.data||"";x=e.value;try{i=e.selectionStart}catch(z){}if(i==null)i=x.length;`
    + `if(!o.r&&d&&(x=x.slice(0,i-d.length)+x.slice(i))!==o.v&&x===e.defaultValue)o.r=1;if(o.r)o.v=s.inputType==="deleteContentBackward"?o.v.slice(0,-1):o.v+d;else m.delete(e)},true);`
    + `addEventListener("change",function(s){var e=s.target,t=e&&e.type;if(!s.isTrusted||!/^(checkbox|radio|select-one|file)$/.test(t))return;if(tomado(e))m.delete(e);else anota(e,t==="select-one"?e.value:t==="file"||e.checked)},true)})();`;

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
