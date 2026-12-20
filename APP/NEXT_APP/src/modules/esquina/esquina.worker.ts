/// <reference lib="webworker" />
/**
 * El Worker de la esquina: arma la geometría, hornea la luz y dibuja con WebGL2 en un OffscreenCanvas, lejos del hilo
 * principal. Quieta no dibuja nada; lo que se mueve (una ventana, el volantín, la transición al elegir un local) pide
 * cuadros a 20 por segundo como máximo, y solo mientras la portada dice que se puede animar.
 */
import { crearEsquina, type Esquina, type Servicio } from "./escena.js";
import type { AlTrabajador, DelTrabajador, Silueta } from "./protocolo";

const yo = self as unknown as DedicatedWorkerGlobalScope;
const CUADRO_MS = 50;
let escena: Esquina | null = null, anima = false, reloj = 0, paso = 5, caida = false;

const decir = (m: DelTrabajador, transferir: Transferable[] = []) => yo.postMessage(m, transferir);
const fallar = (motivo: string) => { if (caida) return; caida = true; parar(); escena?.destruir(); escena = null; decir({ t: "falla", motivo }); };
const parar = () => { clearTimeout(reloj); reloj = 0; };

const servicio = (k: number): -1 | Servicio => (k === 0 || k === 1 || k === 2 ? k : -1);

/** Avanza lo animado mientras haga falta. La transición de un local corre aunque no se anime lo demás. */
function seguir() {
    if (reloj || !escena) return;
    const paso1 = () => {
        reloj = 0;
        if (!escena) return;
        if (escena.cuadro(performance.now())) reloj = self.setTimeout(paso1, CUADRO_MS);
    };
    reloj = self.setTimeout(paso1, CUADRO_MS);
}

function silueta(e: Esquina): Silueta {
    const s = e.silueta(paso);
    return { x: s.x, y: s.y, marca: s.marca, n: s.n };
}

function medidas(e: Esquina, t: "lista" | "medida") {
    const s = silueta(e), zonas = e.zonas(), transferir = [s.x.buffer, s.y.buffer, s.marca.buffer];
    if (t === "lista") decir({ t, silueta: s, zonas, triangulos: e.medidas().triangulos }, transferir);
    else decir({ t, silueta: s, zonas }, transferir);
}

yo.onmessage = (ev: MessageEvent<AlTrabajador>) => {
    const m = ev.data;
    if (caida) return;
    try {
        if (m.t === "iniciar") {
            paso = m.paso; anima = m.anima;
            escena = crearEsquina(m.lienzo, {
                ancho: m.ancho, alto: m.alto, dpr: m.dpr, noche: m.noche, tema: m.tema, temporada: m.temporada, modesto: m.modesto,
                alPerder: () => fallar("contexto perdido"),
            });
            escena.seleccionar(servicio(m.sel));
            escena.animar(anima);
            escena.pintar();
            medidas(escena, "lista");
            seguir();
            return;
        }
        if (!escena) return;
        if (m.t === "medida") { paso = m.paso; escena.dimensionar(m.ancho, m.alto, m.dpr); medidas(escena, "medida"); }
        else if (m.t === "sel") { escena.seleccionar(servicio(m.k)); decir({ t: "sel", k: m.k }); seguir(); }
        else if (m.t === "anima") { anima = m.si; escena.animar(m.si); if (m.si) seguir(); }
        else if (m.t === "aspecto") { escena.cambiar({ noche: m.noche, tema: m.tema, temporada: m.temporada }); medidas(escena, "medida"); seguir(); }
    } catch (e) {
        fallar(e instanceof Error ? e.message : String(e));
    }
};
