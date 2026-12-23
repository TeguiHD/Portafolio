import { getNonce } from "@/lib/nonce";

/**
 * En un equipo lento la página se ve antes de responder, y el primer toque en «Empezar» o en una opción se perdía. Esto lo anota mientras el
 * juego llega; registro.ts lo repite apenas está listo. Va antes de la escena, en línea y con el nonce de la petición.
 */
const CODIGO = `(function(){var b=null,f=function(e){b=e.target.closest&&e.target.closest(".jg-escena button,.jg-escena input[type=radio]")||b};addEventListener("click",f,true);window.__juegoListo=function(){removeEventListener("click",f,true);return b}})()`;

export async function PrimerToque() {
    return <script nonce={await getNonce()} dangerouslySetInnerHTML={{ __html: CODIGO }} />;
}
