/**
 * Lo que se escribe o se elige antes de que la página responda. En un teléfono lento el campo se ve y se puede usar varios segundos antes de que
 * React lo tome. Al tomarlo, React da por hecho que muestra lo que mandó el servidor: uno de varias líneas volvía a su ejemplo, y en los demás
 * (una línea, casillas, listas, deslizadores) se veía lo elegido con el resultado de antes.
 *
 * Va en línea en el <head> (TemaInicial), porque tiene que estar antes que los programas. El campo no se toca nunca: las primeras correcciones lo
 * volvían a escribir, y eso cortaba la palabra a medias del teclado de Android («cancioncanción»), una fecha sin terminar o el cursor
 * (30-12-2026). En vez de eso:
 *  - `cuida`: mientras React no sepa lo escrito, lo que intente poner en el campo no entra, y su registro del campo (`_valueTracker`) contesta con
 *    lo que React cree. Así cualquier aviso, el nuestro o la tecla siguiente, le llega como un cambio. Cuando se entera, todo vuelve a ser suyo.
 *  - `cuenta`: apenas lo tomó se le avisa, y siempre antes de que le llegue otro clic u otra tecla: «Borrar» o «Agregar» encuentran lo escrito.
 *
 * Vale solo para los campos que venían en la página. Uno que crea otro programa, como el del editor de Word, nunca va a ser de React: cuidarlo le
 * trababa los cambios a su dueño (`suyo`).
 *
 * React se reconoce porque deja sus propiedades en el elemento, y Preact, porque deja ahí sus oyentes en `__e` o su árbol en el contenedor (`__k`).
 * Eso no basta para darlo por enterado: si le falta una pieza, React detiene los eventos. `avisa` mira si el aviso llegó al campo, y si no, se repite.
 */
export const CODIGO_ESCRITO = `(function(){var m=new Map(),S=null,n=0,yo=0,marca=/^(checkbox|radio)$/,q=window.requestIdleCallback||function(f){setTimeout(f,250)},`
    + `de=function(e){var k=Object.keys(e).filter(function(k){return k.indexOf("__reactProps$")===0})[0];return k?e[k]:null},`
    + `tomado=function(e){if(e.__e||de(e))return true;while(e=e.parentNode)if(e.__k)return true;return false},`
    + `suyo=function(e){return !tomado(e)&&(!S||S.has(e))},`
    + `cuida=function(e){var p=marca.test(e.type)?"checked":"value",D=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),p),o={w:1,n:0,D:D,k:""+(p==="value"?e.defaultValue:e.defaultChecked)};`
    + `Object.defineProperty(e,p,{configurable:true,enumerable:true,get:function(){return D.get.call(this)},set:function(v){if(o.w&&tomado(e))return;o.k=""+v;D.set.call(this,v)}});`
    + `e._valueTracker={getValue:function(){var r=o.w&&de(e);return r&&r[p]!=null?""+r[p]:o.k},setValue:function(v){o.k=""+v;o.w=0},stopTracking:function(){e._valueTracker=null;delete e[p]}};if(/^(date|time|month|week|datetime-local)$/.test(e.type)){var F=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),"defaultValue");Object.defineProperty(e,"defaultValue",{configurable:true,enumerable:true,get:function(){return F.get.call(this)},set:function(v){if(!(o.w&&tomado(e)))F.set.call(this,v)}})}return o},`
    + `sabe=function(e){return e._valueTracker.getValue()===""+(marca.test(e.type)?e.checked:e.value)},`
    + `suelta=function(e,o){m.delete(e);if(o.w){o.k=e._valueTracker.getValue();o.w=0}},`
    + `avisa=function(e,t){var ok=0,f=function(){ok=1};e.addEventListener(t,f);yo=1;e.dispatchEvent(new Event(t,{bubbles:true}));yo=0;e.removeEventListener(t,f);return ok},`
    // Una opción o una lista sí las puede devolver React al volver a dibujar: se ponen de nuevo. El aviso de clic no es un clic: no cambia la casilla.
    + `cuenta=function(e){var o=m.get(e),t=e.type,ok=1;if(!o)return;if(!e.isConnected||e.disabled&&++o.n>90)return suelta(e,o);if(e.disabled||o.D&&e.validity.badInput&&++o.n<600)return;`
    + `if(!o.D){if(t==="select-one"&&e.value!==o.v){if(![].some.call(e.options,function(x){return x.value===o.v}))return suelta(e,o);e.value=o.v}ok=avisa(e,"change")}`
    + `else{if(marca.test(t)&&e.checked!==o.v)o.D.set.call(e,o.v);if(!sabe(e))(marca.test(t)?["click","input","change"]:["input"]).forEach(function(x){ok=avisa(e,x)&&ok})}`
    // Si React todavía no terminaba de tomarlo, el aviso se pierde: se nota en que sigue sin saberlo, y se repite.
    + `if(ok&&tomado(e)&&(!de(e)||!o.D||sabe(e)||++o.n>30))suelta(e,o)},`
    + `mirar=function(){m.forEach(function(o,e){if(tomado(e))q(function(){cuenta(e)},{timeout:1500})});if(m.size&&n++<3000)setTimeout(mirar,100)},`
    + `anota=function(e){var o=m.get(e),s=!m.size;if(!o)m.set(e,o=/^(select-one|file)$/.test(e.type)?{}:cuida(e));o.v=marca.test(e.type)?e.checked:e.value;if(s){n=0;setTimeout(mirar,100)}},`
    // De un grupo de opciones vale solo la última.
    + `grupo=function(e){m.forEach(function(o,x){if(x===e||e.type==="radio"&&x.type==="radio"&&e.name&&x.name===e.name&&x.form===e.form)suelta(x,o)})};`
    // Preact dibuja después, así que sus avisos van de a uno: juntos, cada campo pisaba al anterior.
    + `["pointerdown","keydown","click","submit"].forEach(function(t){addEventListener(t,function(s){if(yo||!m.size)return;if(t==="click"&&marca.test(s.target.type))grupo(s.target);var l=[];m.forEach(function(o,e){if(e.__e&&l.length)l.push(e);else{l.push(e);cuenta(e)}});l.slice(1).reduce(function(p,e){return p.then(function(){cuenta(e)})},Promise.resolve())},true)});`
    + `addEventListener("input",function(s){var e=s.target;if(!yo&&e&&/^(text|tel|url|email|number|password|search|textarea|range|date|time|month|week|datetime-local|color)$/.test(e.type)&&suyo(e))anota(e)},true);`
    + `addEventListener("change",function(s){var e=s.target;if(!yo&&e&&/^(checkbox|radio|select-one|file)$/.test(e.type)&&suyo(e)){grupo(e);anota(e)}},true);`
    // Una fecha a medias no manda «input»: se anota igual, para que nadie la vacíe mientras se escribe.
    + `addEventListener("keyup",function(s){var e=s.target;if(/^(date|time|month|week|datetime-local)$/.test(e.type)&&e.validity.badInput&&!m.has(e)&&suyo(e))anota(e)},true);`
    // React guarda el foco que llega antes de tiempo y lo repite al despertar: «al entrar, selecciona todo» caía a mitad de la escritura y desordenaba las cifras.
    + `addEventListener("focusin",function(s){var e=s.target;if(e&&/^(INPUT|TEXTAREA)$/.test(e.tagName)&&suyo(e))s.stopPropagation()},true);`
    + `addEventListener("DOMContentLoaded",function(){S=new WeakSet(document.querySelectorAll("input,textarea,select"))})})();`;

/**
 * Lo mismo para el primer clic en un botón: se veía, se apretaba y no pasaba nada. Se guarda el último y se repite una vez cuando React toma el
 * botón. Si ese mismo clic fue el que lo despertó, React ya lo entregó y no se repite. Quien escribe después de apretar ya siguió con otra cosa: el
 * clic guardado se bota, porque podía ser «Borrar». Los que abren algo por su cuenta (popover, enviar un formulario) y los de los juegos, que
 * tienen lo suyo, no pasan por aquí.
 */
export const CODIGO_CLIC = `(function(){var c=null,p=null,ok=0,n=0,q=window.requestIdleCallback||function(f){setTimeout(f,250)},`
    + `listo=function(e){var k=Object.keys(e).filter(function(k){return k.indexOf("__reactProps$")===0})[0];return k?{hace:!!e[k].onClick}:e.__e?{hace:!!e.__e.onClick}:null},`
    + `mirar=function(){var e=c,l;if(!e)return;if(!e.isConnected||n++>100){c=null;return}if(!(l=listo(e))){setTimeout(mirar,100);return}if(!l.hace){c=null;return}q(function(){if(c!==e)return;c=null;if(!e.isConnected||e.disabled)return;ok=0;e.addEventListener("click",llego);e.click();e.removeEventListener("click",llego);if(!ok){c=e;setTimeout(mirar,150)}},{timeout:1000})},`
    + `llego=function(){ok=1},guarda=function(){var e=p;p=null;if(!e)return;e.removeEventListener("click",llego);if(!ok||!listo(e)){c=e;n=0;mirar()}};`
    + `addEventListener("click",function(s){var e=s.isTrusted&&s.target&&s.target.closest&&s.target.closest("main button");if(!e||e.closest(".jg-escena")||e.type==="submit"&&e.form||e.hasAttribute("popovertarget")||e.hasAttribute("commandfor"))return;`
    // Se mira al terminar el recorrido del clic, cuando React ya tuvo su turno, y no un instante después: si despertaba justo ahí, el clic se perdía.
    + `c=null;p=e;ok=0;e.addEventListener("click",llego);setTimeout(guarda,0)},true);addEventListener("click",guarda);`
    + `addEventListener("input",function(s){if(s.isTrusted)c=null},true)})();`;
