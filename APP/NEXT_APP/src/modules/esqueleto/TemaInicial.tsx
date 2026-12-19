import { getNonce } from "@/lib/nonce";
import { CODIGO_TEMPORADA } from "@/modules/temporadas/calendario";
import { CODIGO_PAUSA } from "@/lib/movimiento";

/**
 * Aplica el tema guardado antes del primer pintado, para que no parpadee, y marca el modo ventana del escritorio y la
 * temporada (src/modules/temporadas/calendario.ts).
 * Va en el <head>. El script es en línea y lleva el nonce de la petición (la CSP no admite otro).
 * Solo acepta los dos valores conocidos: cualquier otra cosa guardada se ignora.
 */
const CODIGO = `try{var t=localStorage.getItem("tema");if(t==="claro"||t==="oscuro")document.documentElement.dataset.tema=t}catch(e){}`
    // Dentro de una ventana del modo escritorio (iframe del mismo origen): la página va sin barra ni pie (esqueleto.css) y
    // se presenta al escritorio antes de pintar, para que sus clics suenen y sus enlaces abran ventanas. Un iframe de otro
    // sitio (/insertar) no llega aquí: leer parent.location lanza un error que se ignora.
    + `try{if(window.self!==window.top&&window.parent.location.origin===location.origin){document.documentElement.setAttribute("data-ventana","");window.parent.__escritorio&&window.parent.__escritorio.enlazar(window)}}catch(e){}`
    // La temporada (Navidad, Halloween…) con la fecha de Chile, después del modo ventana: dentro de una ventana no hay adornos.
    + CODIGO_TEMPORADA
    // El movimiento pausado desde el pie (src/lib/movimiento.ts), antes de pintar: nada alcanza a moverse.
    + CODIGO_PAUSA;

export async function TemaInicial() {
    const nonce = await getNonce();
    return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: CODIGO }} />;
}
