/**
 * Lo que se escribe antes de que la página responda. En un teléfono lento el campo se ve y se puede escribir en él varios
 * segundos antes de que React lo tome: al tomarlo, un campo de varias líneas volvía a su ejemplo y uno de una línea se
 * quedaba con lo escrito, pero el resultado seguía siendo el del ejemplo.
 *
 * Va en línea en el <head> (TemaInicial), porque tiene que estar antes que los programas: anota lo último escrito en cada
 * campo y, cuando React ya lo tomó, lo escribe de nuevo como si se tecleara. React se reconoce porque pone su propio
 * `value` en el elemento; el aviso espera a que el navegador quede libre, cuando la página terminó de conectarse.
 * Es la misma idea de PrimerToque (src/modules/juegos/PrimerToque.tsx), para el texto.
 */
export const CODIGO_ESCRITO = `(function(){var m=new Map(),n=0,q=window.requestIdleCallback||function(f){setTimeout(f,250)},`
    + `tomado=function(e){return Object.prototype.hasOwnProperty.call(e,"value")},`
    // Si el campo ya muestra otra cosa (lo escrito con sus puntos de miles), React lo recibió: no hay nada que repetir.
    + `repetir=function(e){var v=m.get(e),a=document.activeElement===e,i,f;m.delete(e);if(v===undefined||!e.isConnected||v===e.defaultValue||(e.value!==v&&e.value!==e.defaultValue))return;try{i=e.selectionStart;f=e.selectionEnd}catch(x){}`
    // El primer cambio pasa por el `value` de React y el segundo no: así React ve la diferencia y avisa a quien escucha.
    + `var igual=e.value===v;e.value=e.defaultValue;Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),"value").set.call(e,v);if(a&&igual&&i!=null)try{e.setSelectionRange(i,f)}catch(x){}e.dispatchEvent(new Event("input",{bubbles:true}))},`
    + `mirar=function(){m.forEach(function(v,e){if(tomado(e))q(function(){repetir(e)},{timeout:1500})});if(m.size&&n++<400)setTimeout(mirar,100);else m.clear()};`
    + `addEventListener("input",function(s){var e=s.target;if(!s.isTrusted||!e||!/^(text|tel|url|email|number|password|search|textarea)$/.test(e.type))return;`
    + `if(tomado(e)){if(m.has(e)&&e.type!=="textarea")m.set(e,e.value);return}var solo=!m.size;m.set(e,e.value);if(solo){n=0;setTimeout(mirar,100)}},true)})();`;
