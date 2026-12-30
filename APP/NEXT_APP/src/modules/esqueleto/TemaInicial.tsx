import { getNonce } from "@/lib/nonce";
import { CODIGO_TEMPORADA } from "@/modules/temporadas/calendario";
import { CODIGO_CLIC, CODIGO_ESCRITO } from "@/lib/lo-escrito";
import { CODIGO_PAUSA } from "@/lib/movimiento";

/**
 * Aplica el tema guardado antes del primer pintado, para que no parpadee, y marca el modo ventana del escritorio y la
 * temporada (src/modules/temporadas/calendario.ts).
 * Va en el <head>. El script es en línea y lleva el nonce de la petición (la CSP no admite otro).
 * Solo acepta los dos valores conocidos: cualquier otra cosa guardada se ignora.
 *
 * Sin nada guardado, manda el equipo del visitante si está en oscuro; si no, la hora de Santiago: de día el sitio amanece
 * claro y al ponerse el sol se oscurece. La cuenta del sol va resumida (error de hasta un cuarto de hora; la exacta está en
 * src/lib/sol.ts): mediodía solar a las 16:43 UTC y medio día de 5,0 a 7,2 horas según la fecha.
 */
const CODIGO = `(function(r){var t;try{t=localStorage.getItem("tema")}catch(e){}if(t!=="claro"&&t!=="oscuro"){var d=new Date(),h=d.getUTCHours()+d.getUTCMinutes()/60,n=(d.getTime()-Date.UTC(d.getUTCFullYear(),0,1))/864e5;t=matchMedia("(prefers-color-scheme: dark)").matches||Math.abs(h-16.71)>6.08+1.08*Math.cos((n+10)*.0172)?"oscuro":"claro"}r.dataset.tema=t})(document.documentElement);`
    // Dentro de una ventana del modo escritorio (iframe del mismo origen): la página va sin barra ni pie (esqueleto.css) y
    // se presenta al escritorio antes de pintar, para que sus clics suenen y sus enlaces abran ventanas. Un iframe de otro
    // sitio (/insertar) no llega aquí: leer parent.location lanza un error que se ignora.
    + `try{if(window.self!==window.top&&window.parent.location.origin===location.origin){document.documentElement.setAttribute("data-ventana","");window.parent.__escritorio&&window.parent.__escritorio.enlazar(window)}}catch(e){}`
    // La temporada (Navidad, Halloween…) con la fecha de Chile, después del modo ventana: dentro de una ventana no hay adornos.
    + CODIGO_TEMPORADA
    // El movimiento pausado desde el pie (src/lib/movimiento.ts), antes de pintar: nada alcanza a moverse.
    + CODIGO_PAUSA
    // Lo escrito y lo apretado antes de que la página responda no se pierde (src/lib/lo-escrito.ts).
    + CODIGO_ESCRITO + CODIGO_CLIC;

export async function TemaInicial() {
    const nonce = await getNonce();
    return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: CODIGO }} />;
}
