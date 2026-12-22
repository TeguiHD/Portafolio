/// <reference lib="webworker" />
/**
 * El Worker de la esquina: arma la geometría, hornea la luz y dibuja con WebGL2 en un OffscreenCanvas, lejos del hilo
 * principal. La escena dice cuándo quiere su próximo cuadro: 20 por segundo para lo que vive solo (el volantín, el
 * colectivo, una ventana) y los de la pantalla mientras se la gira o vuelan las partículas. Nada, si no se puede animar.
 */
import { crearEsquina, type Esquina, type Servicio } from "./escena.js";
import type { AlTrabajador, DelTrabajador, Fase, Silueta } from "./protocolo";

const yo = self as unknown as DedicatedWorkerGlobalScope;
let escena: Esquina | null = null, anima = false, reloj = 0, cuadro = 0, saludo = 0, paso = 5, ancho = 1, alto = 1, dpr = 1, caida = false;
let fase: Fase = "solida", sobre = -1, encima: string | null = null, lienzo: OffscreenCanvas | null = null;

const decir = (m: DelTrabajador, transferir: Transferable[] = []) => yo.postMessage(m, transferir);
const fallar = (motivo: string) => { if (caida) return; caida = true; parar(); escena?.destruir(); escena = null; decir({ t: "falla", motivo }); };
const parar = () => { clearTimeout(reloj); clearTimeout(saludo); if (cuadro) yo.cancelAnimationFrame(cuadro); reloj = cuadro = saludo = 0; };

const servicio = (k: number): -1 | Servicio => (k === 0 || k === 1 || k === 2 ? k : -1);

function avisarFase() {
    const f = escena?.fase() ?? "solida";
    if (f !== fase) { fase = f; decir({ t: "fase", fase }); }
}

/**
 * ¿La gráfica ya terminó el cuadro anterior? Sin esto, un equipo que dibuja más lento de lo que se le pide los va acumulando:
 * la maqueta se atrasa cada vez más y la página entera se pega.
 */
let gl: WebGL2RenderingContext | null = null, marca: WebGLSync | null = null;
function libre(): boolean {
    if (!gl || !marca) return true;
    const e = gl.clientWaitSync(marca, 0, 0);
    if (e === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(marca); marca = null;
    return true;
}

/** Si varios cuadros seguidos salen tarde, se dibuja con menos píxeles: más vale un poco menos nítida que a tirones. */
let esperas = 0, lentos = 0, calidad = 1, capaPedida: number | null = null;
const densidad = () => dpr * calidad;
function cuidar(e: Esquina) {
    lentos = esperas >= 5 ? lentos + 1 : Math.max(0, lentos - 1);
    esperas = 0;
    if (lentos < 4 || calidad <= 0.5) return;
    calidad = calidad === 1 ? 0.7 : 0.5; lentos = 0;
    e.dimensionar(ancho, alto, densidad());
}

/** Un cuadro, y el siguiente cuando la escena lo pida. */
function vuelta() {
    reloj = cuadro = 0;
    if (!escena) return;
    if (!libre()) { esperas++; reloj = self.setTimeout(vuelta, 8); return; }
    cuidar(escena);
    if (capaPedida !== null) { escena.capa(capaPedida); capaPedida = null; }
    const espera = escena.cuadro(performance.now());
    if (gl) { marca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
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

function senalar(k: number, id: string | null) {
    if (k === sobre && id === encima) return;
    if (k !== sobre) escena?.senalar(servicio(k));
    sobre = k; encima = id; decir({ t: "sobre", k, id });
}

/** Lo más chico de la maqueta: en un teléfono mide menos que la yema del dedo. */
const CHICAS = new Set(["grifo", "aves", "volantin", "farol", "llave", "flores", "colectivo"]);
const DEDO = 15;
/** Ancho de la imagen que se descarga, sea cual sea la pantalla. */
const FOTO_PX = 2000;
function piezaEn(e: Esquina, x: number, y: number, dedo: boolean): string | null {
    const id = e.objeto(x, y);
    if (!dedo || (id && !id.startsWith("ventana"))) return id;
    for (const d of [DEDO / 2, DEDO]) for (let i = 0; i < 8; i++) {
        const otra = e.objeto(x + Math.cos(i * Math.PI / 4) * d, y + Math.sin(i * Math.PI / 4) * d);
        if (otra && CHICAS.has(otra)) return otra;
    }
    return id;
}

function enfocar(e: Esquina, k: number) {
    if (e.enfoque() === servicio(k)) return;
    e.enfocar(servicio(k)); decir({ t: "enfoque", k: e.enfoque() });
}

/** Tocar algo de un local también elige su pestaña; lo de la calle no es de ninguno. */
const localDe = (id: string) => (id === "toldo" || id === "flores" ? 0 : id.startsWith("ventana") ? 1 : id === "cortina" || id === "llave" ? 2 : -1);
function accionar(e: Esquina, id: string, punto?: { x: number; y: number }) {
    if (e.accionar(id, punto)) decir({ t: "accion", id, k: localDe(id) });
}

function tocar(e: Esquina, x: number, y: number, dedo: boolean) {
    if (e.fase() !== "solida") { e.recomponer(); return; }
    const id = piezaEn(e, x, y, dedo);
    if (id) { accionar(e, id, { x, y }); return; }
    // Una fachada libre: entrar a ese local; la misma otra vez, o la calle, vuelve a la esquina completa.
    const k = e.tocado(x, y);
    enfocar(e, k === e.enfoque() ? -1 : k);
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

async function entregar(e: Esquina, que: "malla" | "foto" | "objetos") {
    if (que === "malla") { const malla = e.exportar(); decir({ t: "malla", malla }, [malla.posiciones.buffer, malla.normales.buffer, malla.colores.buffer, malla.indices.buffer]); }
    else if (que === "objetos") decir({ t: "objetos", lista: e.objetos().map((o) => ({ ...o, estado: e.estadoDe(o.id) })) });
    else if (lienzo) {
        // La copia se toma en el momento de pedirla: en la misma vuelta se agranda, se copia y se vuelve al tamaño de la pantalla.
        e.dimensionar(ancho, alto, Math.max(dpr, FOTO_PX / ancho));
        const copia = lienzo.convertToBlob({ type: "image/png" });
        e.dimensionar(ancho, alto, densidad());
        decir({ t: "foto", blob: await copia });
    }
}

yo.onmessage = (ev: MessageEvent<AlTrabajador>) => {
    const m = ev.data;
    if (caida) return;
    try {
        if (m.t === "iniciar") {
            ({ paso, anima, ancho, alto, dpr, lienzo } = m);
            escena = crearEsquina(m.lienzo, {
                ancho: m.ancho, alto: m.alto, dpr: m.dpr, noche: m.noche, tema: m.tema, temporada: m.temporada, modesto: m.modesto,
                alPerder: () => fallar("contexto perdido"),
                alCambiarHora: (noche) => decir({ t: "hora", noche }),
            });
            gl = m.lienzo.getContext("webgl2");
            escena.seleccionar(servicio(m.sel));
            escena.animar(anima);
            escena.pintar();
            medidas(escena, "lista");
            seguir();
            return;
        }
        if (!escena) return;
        if (m.t === "medida") { ({ paso, ancho, alto, dpr } = m); escena.dimensionar(ancho, alto, densidad()); medidas(escena, "medida"); }
        else if (m.t === "sel") { escena.seleccionar(servicio(m.k)); decir({ t: "sel", k: m.k }); seguir(); }
        else if (m.t === "anima") { if (!m.si) dejarDeSaludar(); anima = m.si; escena.animar(m.si); avisarFase(); if (m.si) seguir(); }
        else if (m.t === "cursor") {
            // Pausada no se inclina ni levanta el local, pero igual dice qué hay bajo el cursor.
            if (m.punto) senalar(escena.tocado(m.punto[0], m.punto[1]), escena.objeto(m.punto[0], m.punto[1])); else if (sobre >= 0 || encima) senalar(-1, null);
            escena.mirar(m.nx, m.ny); seguir();
        }
        else if (m.t === "gira") { dejarDeSaludar(); escena.orbitar(m.dx, m.dy); seguir(); }
        else if (m.t === "suelta") { escena.soltar(); seguir(); }
        else if (m.t === "saluda") saludar();
        else if (m.t === "toque") { dejarDeSaludar(); tocar(escena, m.x, m.y, m.dedo); avisarFase(); seguir(); }
        else if (m.t === "acciona") { dejarDeSaludar(); accionar(escena, m.id); seguir(); }
        else if (m.t === "enfoca") { dejarDeSaludar(); enfocar(escena, m.k); seguir(); }
        else if (m.t === "estalla") {
            dejarDeSaludar();
            if (escena.fase() === "solida") escena.estallar({ x: ancho / 2, y: alto / 2, destino: m.destino });
            avisarFase(); seguir();
        }
        else if (m.t === "rotula") { escena.rotular(m.texto); escena.pintar(); seguir(); }
        else if (m.t === "capa") { capaPedida = m.v; seguir(); }
        else if (m.t === "pide") void entregar(escena, m.que);
        else if (m.t === "aspecto") { escena.cambiar({ noche: m.noche, tema: m.tema, temporada: m.temporada }); medidas(escena, "medida"); seguir(); }
    } catch (e) {
        fallar(e instanceof Error ? e.message : String(e));
    }
};
