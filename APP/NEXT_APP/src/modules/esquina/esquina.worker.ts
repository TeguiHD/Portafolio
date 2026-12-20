/// <reference lib="webworker" />
/**
 * El Worker de la esquina: arma la geometría, hornea la luz y dibuja con WebGL2 en un OffscreenCanvas, lejos del hilo
 * principal. La escena dice cuándo quiere su próximo cuadro: 20 por segundo para lo que vive solo (el volantín, el
 * colectivo, una ventana) y los de la pantalla mientras se la gira o vuelan las partículas. Nada, si no se puede animar.
 */
import { crearEsquina, type Esquina, type Servicio } from "./escena.js";
import type { AlTrabajador, DelTrabajador, Fase, Silueta } from "./protocolo";

const yo = self as unknown as DedicatedWorkerGlobalScope;
let escena: Esquina | null = null, anima = false, reloj = 0, cuadro = 0, saludo = 0, paso = 5, ancho = 1, caida = false;
let fase: Fase = "solida", sobre = -1;

const decir = (m: DelTrabajador, transferir: Transferable[] = []) => yo.postMessage(m, transferir);
const fallar = (motivo: string) => { if (caida) return; caida = true; parar(); escena?.destruir(); escena = null; decir({ t: "falla", motivo }); };
const parar = () => { clearTimeout(reloj); clearTimeout(saludo); if (cuadro) yo.cancelAnimationFrame(cuadro); reloj = cuadro = saludo = 0; };

const servicio = (k: number): -1 | Servicio => (k === 0 || k === 1 || k === 2 ? k : -1);

function avisarFase() {
    const f = escena?.fase() ?? "solida";
    if (f !== fase) { fase = f; decir({ t: "fase", fase }); }
}

/** Un cuadro, y el siguiente cuando la escena lo pida. */
function vuelta() {
    reloj = cuadro = 0;
    if (!escena) return;
    const espera = escena.cuadro(performance.now());
    avisarFase();
    if (espera === 16) cuadro = yo.requestAnimationFrame(vuelta);
    else if (espera) reloj = self.setTimeout(vuelta, espera);
}

/** Hay algo nuevo que mostrar: el próximo cuadro es el de la pantalla, sin esperar el turno de los 50 ms. */
function seguir() {
    if (!escena || cuadro) return;
    clearTimeout(reloj); reloj = 0;
    cuadro = yo.requestAnimationFrame(vuelta);
}

/** El saludo: un empujón corto hacia un lado; al soltarla vuelve sola, como un resorte. */
function saludar() {
    let n = 0;
    const empujar = () => {
        saludo = 0;
        if (!escena || !anima) return;
        if (n++ < 14) { escena.orbitar(ancho * 0.0105, 0); saludo = self.setTimeout(empujar, 16); } else escena.soltar();
        seguir();
    };
    if (!saludo && escena?.fase() === "solida") empujar();
}
/** La persona toma el mando: lo que quede del saludo se suelta. */
function dejarDeSaludar() { if (!saludo) return; clearTimeout(saludo); saludo = 0; escena?.soltar(); }

function senalar(k: number) {
    if (k === sobre) return;
    sobre = k; escena?.senalar(servicio(k)); decir({ t: "sobre", k });
}

/** El centro de la fachada de un local, para cuando se lo toca desde su pestaña. */
function centro(e: Esquina, k: number): [number, number] {
    const p = e.zonas().find((z) => z.servicio === k)?.puntos ?? [0, 0], n = p.length / 2;
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) { x += p[i * 2] / n; y += p[i * 2 + 1] / n; }
    return [x, y];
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
            paso = m.paso; anima = m.anima; ancho = m.ancho;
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
        if (m.t === "medida") { paso = m.paso; ancho = m.ancho; escena.dimensionar(m.ancho, m.alto, m.dpr); medidas(escena, "medida"); }
        else if (m.t === "sel") { escena.seleccionar(servicio(m.k)); decir({ t: "sel", k: m.k }); seguir(); }
        else if (m.t === "anima") { if (!m.si) dejarDeSaludar(); anima = m.si; escena.animar(m.si); avisarFase(); if (m.si) seguir(); }
        else if (m.t === "cursor") {
            // Pausada no se inclina ni levanta el local, pero igual dice qué hay bajo el cursor.
            if (m.punto || sobre >= 0) senalar(m.punto ? escena.tocado(m.punto[0], m.punto[1]) : -1);
            escena.mirar(m.nx, m.ny); seguir();
        }
        else if (m.t === "gira") { dejarDeSaludar(); escena.orbitar(m.dx, m.dy); seguir(); }
        else if (m.t === "suelta") { escena.soltar(); seguir(); }
        else if (m.t === "saluda") saludar();
        else if (m.t === "toque") {
            dejarDeSaludar();
            if (escena.fase() !== "solida") { escena.recomponer(); avisarFase(); seguir(); } else decir({ t: "tocado", k: escena.tocado(m.x, m.y), x: m.x, y: m.y });
        }
        else if (m.t === "estalla") {
            dejarDeSaludar();
            const [x, y] = m.punto ?? centro(escena, m.k);
            if (escena.fase() !== "solida") escena.recomponer(); else escena.estallar({ x, y, destino: m.destino });
            avisarFase(); seguir();
        }
        else if (m.t === "recompone") { escena.recomponer(); avisarFase(); seguir(); }
        else if (m.t === "aspecto") { escena.cambiar({ noche: m.noche, tema: m.tema, temporada: m.temporada }); medidas(escena, "medida"); seguir(); }
    } catch (e) {
        fallar(e instanceof Error ? e.message : String(e));
    }
};
