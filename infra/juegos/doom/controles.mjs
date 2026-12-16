/**
 * Controles de Freedoom fuera del teclado y el mouse: los táctiles (palanca, arrastre para girar y botones) y el mando.
 *
 * Todo llega al motor por las funciones que exporta (parche 05):
 * - teclas de Doom, para avanzar y retroceder, el mapa, el menú y cambiar de arma;
 * - un joystick, para disparar, usar y desplazarse a los lados: en los menús Chocolate Doom lo trata como a un mando,
 *   así que disparar acepta, usar vuelve atrás y guardar una partida no pide teclado. El desplazamiento va por el eje
 *   lateral, que los menús ignoran (una tecla de letra saltaría a la opción que empieza con ella);
 * - un giro como de mouse, proporcional al arrastre.
 */

/** Códigos de tecla de Doom (doomkeys.h). */
export const TECLA = Object.freeze({
    arriba: 0xad,
    abajo: 0xaf,
    izquierda: 0xac,
    derecha: 0xae,
    armaAnterior: 0x5b, // [
    armaSiguiente: 0x5d, // ]
    mapa: 0x09,
    menu: 0x1b,
});

/** Botones del joystick de Chocolate Doom, con su asignación por omisión (joyb_fire 0, joyb_speed 2, joyb_use 3). */
export const BOTON = Object.freeze({ disparar: 1 << 0, correr: 1 << 2, usar: 1 << 3 });

/** Giro táctil: el mouse de Doom da la vuelta completa en 8192 unidades, así que 1 px de arrastre gira unos 0,35°. */
export const UNIDADES_POR_PX = 8;
/** Giro con la palanca derecha del mando, a fondo: unos 260° por segundo. */
const UNIDADES_MANDO_POR_SEGUNDO = 6000;
/** Lo mínimo que se mantiene presionado un botón: dos tics del motor, para que lo vean el menú y los intermedios. */
const TOQUE_MINIMO_MS = 60;
const ZONA_MUERTA = 0.25;
const RADIO_PALANCA = 56;

/**
 * Dirección de la palanca en teclas. Cada tecla abarca 135° del círculo, así que en diagonal se avanza y se desplaza
 * a la vez, y casi en vertical solo se avanza.
 * @param {number} dx de -1 (izquierda) a 1 (derecha)
 * @param {number} dy de -1 (arriba) a 1 (abajo)
 */
export function palancaATeclas(dx, dy, zonaMuerta = ZONA_MUERTA) {
    if (Math.hypot(dx, dy) < zonaMuerta) return { arriba: false, abajo: false, izquierda: false, derecha: false };
    const angulo = (Math.atan2(-dy, dx) * 180) / Math.PI;
    return {
        arriba: angulo > 22.5 && angulo < 157.5,
        abajo: angulo < -22.5 && angulo > -157.5,
        izquierda: Math.abs(angulo) > 112.5,
        derecha: Math.abs(angulo) < 67.5,
    };
}

/**
 * Convierte un arrastre horizontal en giro, sin perder las fracciones de los movimientos lentos.
 * @param {(unidades: number) => void} girar
 */
export function crearGiro(girar, unidadesPorPx = UNIDADES_POR_PX) {
    let ultimo = null;
    let resto = 0;
    return {
        empezar(x) {
            ultimo = x;
            resto = 0;
        },
        mover(x) {
            if (ultimo === null) return;
            const total = (x - ultimo) * unidadesPorPx + resto;
            const entero = Math.trunc(total);
            resto = total - entero;
            ultimo = x;
            if (entero) girar(entero);
        },
        terminar() {
            ultimo = null;
        },
    };
}

/**
 * Junta lo que piden las distintas fuentes (botones táctiles, palanca, mando) y le envía al motor solo los cambios:
 * una tecla que piden dos fuentes se presiona una vez y se suelta cuando ninguna la pide. Lo que se suelta antes de
 * TOQUE_MINIMO_MS se suelta un poco después.
 * @param {{
 *   tecla: (t: number, abajo: boolean) => void,
 *   mando: (botones: number, lateral: -1 | 0 | 1) => void,
 *   giro: (dx: number) => void,
 * }} motor
 */
export function crearEntrada(motor, reloj = { ahora: () => performance.now(), programar: (fn, ms) => setTimeout(fn, ms) }) {
    const teclasPorFuente = new Map();
    const botonesPorFuente = new Map();
    const lateralPorFuente = new Map();
    const teclasAbajo = new Map(); // tecla → desde cuándo
    const botonesDesde = new Map(); // bit → desde cuándo
    const esperando = new Set();
    let botonesEnviados = 0;
    let lateralEnviado = 0;

    /** true si ya pasó el mínimo; si no, deja programada otra revisión. */
    function puedeSoltar(clave, desde, revisar) {
        const falta = desde + TOQUE_MINIMO_MS - reloj.ahora();
        if (falta <= 0) return true;
        if (!esperando.has(clave)) {
            esperando.add(clave);
            reloj.programar(() => {
                esperando.delete(clave);
                revisar();
            }, falta);
        }
        return false;
    }

    function revisarTeclas(forzar = false) {
        const pedidas = new Set();
        for (const lista of teclasPorFuente.values()) for (const t of lista) pedidas.add(t);
        for (const t of pedidas) {
            if (teclasAbajo.has(t)) continue;
            teclasAbajo.set(t, reloj.ahora());
            motor.tecla(t, true);
        }
        for (const [t, desde] of teclasAbajo) {
            if (pedidas.has(t) || !(forzar || puedeSoltar(`t${t}`, desde, revisarTeclas))) continue;
            teclasAbajo.delete(t);
            motor.tecla(t, false);
        }
    }

    /** Botones y eje lateral viajan juntos, en un mismo evento de joystick. */
    function revisarBotones(forzar = false) {
        let pedidos = 0;
        for (const m of botonesPorFuente.values()) pedidos |= m;
        let nuevos = botonesEnviados;
        for (const bit of Object.values(BOTON)) {
            const pedido = (pedidos & bit) !== 0;
            const enviado = (botonesEnviados & bit) !== 0;
            if (pedido && !enviado) {
                nuevos |= bit;
                botonesDesde.set(bit, reloj.ahora());
            } else if (!pedido && enviado && (forzar || puedeSoltar(`b${bit}`, botonesDesde.get(bit), revisarBotones))) {
                nuevos &= ~bit;
            }
        }
        let lateral = 0;
        for (const l of lateralPorFuente.values()) lateral += l;
        lateral = Math.sign(lateral);
        if (nuevos === botonesEnviados && lateral === lateralEnviado) return;
        botonesEnviados = nuevos;
        lateralEnviado = lateral;
        motor.mando(nuevos, lateral);
    }

    return {
        /** Las teclas que pide ahora una fuente (reemplaza lo que pedía antes). */
        teclas(fuente, lista) {
            teclasPorFuente.set(fuente, lista);
            revisarTeclas();
        },
        /** Los botones que pide ahora una fuente, como máscara de BOTON. */
        botones(fuente, mascara) {
            botonesPorFuente.set(fuente, mascara);
            revisarBotones();
        },
        /** Hacia dónde se desplaza una fuente: -1 izquierda, 0 nada, 1 derecha. */
        lateral(fuente, valor) {
            lateralPorFuente.set(fuente, valor);
            revisarBotones();
        },
        giro(dx) {
            if (dx) motor.giro(dx);
        },
        /** Suelta todo de inmediato: al pausar, para que nada quede presionado. */
        soltarTodo() {
            teclasPorFuente.clear();
            botonesPorFuente.clear();
            lateralPorFuente.clear();
            revisarTeclas(true);
            revisarBotones(true);
        },
    };
}

const BOTONES_MANDO = [
    [0, { boton: BOTON.disparar }], // A: dispara y, en los menús, acepta
    [7, { boton: BOTON.disparar }], // gatillo derecho
    [1, { boton: BOTON.usar }], // B: usa y, en los menús, vuelve
    [2, { boton: BOTON.usar }], // X
    [6, { boton: BOTON.correr }], // gatillo izquierdo
    [3, { tecla: TECLA.armaSiguiente }], // Y
    [5, { tecla: TECLA.armaSiguiente }], // botón superior derecho
    [4, { tecla: TECLA.armaAnterior }], // botón superior izquierdo
    [8, { tecla: TECLA.mapa }], // Select / Vista
    [9, { tecla: TECLA.menu }], // Start / Menú
    [12, { tecla: TECLA.arriba }], // cruceta
    [13, { tecla: TECLA.abajo }],
    [14, { tecla: TECLA.izquierda }],
    [15, { tecla: TECLA.derecha }],
];

/**
 * Lo que pide un mando con la distribución estándar del navegador: teclas, botones, desplazamiento lateral y giro (de
 * -1 a 1, con curva para apuntar fino cerca del centro).
 * @param {Gamepad} mando
 */
export function leerMando(mando, zonaMuerta = ZONA_MUERTA) {
    const teclas = new Set();
    let botones = 0;
    const palanca = palancaATeclas(mando.axes[0] ?? 0, mando.axes[1] ?? 0, zonaMuerta);
    if (palanca.arriba) teclas.add(TECLA.arriba);
    if (palanca.abajo) teclas.add(TECLA.abajo);
    for (const [indice, accion] of BOTONES_MANDO) {
        const b = mando.buttons[indice];
        if (!b || !(b.pressed || b.value > 0.5)) continue;
        if (accion.boton) botones |= accion.boton;
        else teclas.add(accion.tecla);
    }
    const x = mando.axes[2] ?? 0;
    const giro = Math.abs(x) < zonaMuerta ? 0 : Math.sign(x) * ((Math.abs(x) - zonaMuerta) / (1 - zonaMuerta)) ** 2;
    const lateral = palanca.derecha ? 1 : palanca.izquierda ? -1 : 0;
    return { teclas: [...teclas], botones, lateral, giro };
}

/**
 * Lee el mando mientras haya uno conectado. Los navegadores lo muestran recién cuando se presiona un botón.
 * @param {ReturnType<typeof crearEntrada>} entrada
 * @param {() => void} [alConectar]
 */
export function escucharMando(entrada, alConectar) {
    let cuadro = 0;
    let anterior = 0;
    let resto = 0; // fracción de giro que queda para el cuadro siguiente

    function leer(ahora) {
        const mando = [...navigator.getGamepads()].find((m) => m?.connected);
        if (!mando) {
            entrada.teclas("mando", []);
            entrada.botones("mando", 0);
            entrada.lateral("mando", 0);
            cuadro = 0;
            return;
        }
        const l = leerMando(mando);
        entrada.teclas("mando", l.teclas);
        entrada.botones("mando", l.botones);
        entrada.lateral("mando", l.lateral);
        const dt = anterior ? Math.min(100, ahora - anterior) : 0;
        anterior = ahora;
        const unidades = (l.giro * UNIDADES_MANDO_POR_SEGUNDO * dt) / 1000 + resto;
        resto = unidades - Math.trunc(unidades);
        entrada.giro(Math.trunc(unidades));
        cuadro = requestAnimationFrame(leer);
    }

    const conectado = () => {
        alConectar?.();
        if (cuadro) return;
        anterior = 0;
        resto = 0;
        cuadro = requestAnimationFrame(leer);
    };
    window.addEventListener("gamepadconnected", conectado);
    return () => {
        window.removeEventListener("gamepadconnected", conectado);
        cancelAnimationFrame(cuadro);
        cuadro = 0;
    };
}

const ICONOS = {
    disparar: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
    usar: '<path d="M5 21h14M7 21V3.5h10V21"/><path d="M7 3.5 13 5.5V21"/><path d="M11 12.5v1"/>',
    arma: '<path d="m17 2.5 3 3-3 3"/><path d="M4 11v-1.5a4 4 0 0 1 4-4h12"/><path d="m7 21.5-3-3 3-3"/><path d="M20 13v1.5a4 4 0 0 1-4 4H4"/>',
    mapa: '<path d="m3 6.5 6-3 6 3 6-3v14l-6 3-6-3-6 3z"/><path d="M9 3.5v14M15 6.5v14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};

function svg(nombre) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[nombre]}</svg>`;
}

/**
 * Pone los controles táctiles en `raiz`. Se ven solo con `(pointer: coarse)` (lo decide controles.css).
 * @param {HTMLElement} raiz
 * @param {ReturnType<typeof crearEntrada>} entrada
 * @returns {() => void} quita los controles
 */
export function montarControles(raiz, entrada) {
    const capa = document.createElement("div");
    capa.className = "freedoom-controles";

    // Palanca: aparece donde se apoya el pulgar, en la mitad izquierda.
    const zonaPalanca = document.createElement("div");
    zonaPalanca.className = "freedoom-zona freedoom-zona--palanca";
    const palanca = document.createElement("div");
    palanca.className = "freedoom-palanca";
    const perilla = document.createElement("div");
    perilla.className = "freedoom-perilla";
    palanca.append(perilla);
    zonaPalanca.append(palanca);

    // Giro: arrastrar en la mitad derecha.
    const zonaGiro = document.createElement("div");
    zonaGiro.className = "freedoom-zona freedoom-zona--giro";

    const boton = (clase, etiqueta, icono, alPresionar, alSoltar) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `freedoom-boton freedoom-boton--${clase}`;
        b.setAttribute("aria-label", etiqueta);
        b.innerHTML = svg(icono); // solo íconos propios de ICONOS, nunca datos de afuera
        seguirDedo(b, {
            inicio: () => { b.classList.add("freedoom-boton--activo"); alPresionar(); },
            fin: () => { b.classList.remove("freedoom-boton--activo"); alSoltar(); },
        });
        return b;
    };
    const tecla = (t) => [() => entrada.teclas(`boton-${t}`, [t]), () => entrada.teclas(`boton-${t}`, [])];
    const disparar = boton("disparar", "Disparar", "disparar", () => {
        entrada.botones("disparar", BOTON.disparar);
        navigator.vibrate?.(10);
    }, () => entrada.botones("disparar", 0));
    const usar = boton("usar", "Usar o abrir", "usar", () => entrada.botones("usar", BOTON.usar), () => entrada.botones("usar", 0));
    const arma = boton("arma", "Arma siguiente", "arma", ...tecla(TECLA.armaSiguiente));
    const mapa = boton("mapa", "Mapa", "mapa", ...tecla(TECLA.mapa));
    const menu = boton("menu", "Menú", "menu", ...tecla(TECLA.menu));

    // Los botones van después de las zonas, así quedan encima de ellas.
    capa.append(zonaPalanca, zonaGiro, menu, mapa, arma, usar, disparar);
    raiz.append(capa);

    seguirDedo(zonaPalanca, {
        inicio(e) {
            const caja = zonaPalanca.getBoundingClientRect();
            palanca.style.left = `${e.clientX - caja.left}px`;
            palanca.style.top = `${e.clientY - caja.top}px`;
            palanca.classList.add("freedoom-palanca--activa");
            this.x = e.clientX;
            this.y = e.clientY;
        },
        mover(e) {
            let dx = (e.clientX - this.x) / RADIO_PALANCA;
            let dy = (e.clientY - this.y) / RADIO_PALANCA;
            const largo = Math.hypot(dx, dy);
            if (largo > 1) { dx /= largo; dy /= largo; }
            perilla.style.translate = `${dx * RADIO_PALANCA}px ${dy * RADIO_PALANCA}px`;
            const p = palancaATeclas(dx, dy);
            entrada.teclas("palanca", p.arriba ? [TECLA.arriba] : p.abajo ? [TECLA.abajo] : []);
            entrada.lateral("palanca", p.derecha ? 1 : p.izquierda ? -1 : 0);
        },
        fin() {
            palanca.classList.remove("freedoom-palanca--activa");
            palanca.style.left = palanca.style.top = perilla.style.translate = "";
            entrada.teclas("palanca", []);
            entrada.lateral("palanca", 0);
        },
    });

    const giro = crearGiro((u) => entrada.giro(u));
    seguirDedo(zonaGiro, {
        inicio: (e) => giro.empezar(e.clientX),
        mover: (e) => giro.mover(e.clientX),
        fin: () => giro.terminar(),
    });

    capa.addEventListener("contextmenu", (e) => e.preventDefault());
    return () => {
        entrada.soltarTodo();
        capa.remove();
    };
}

/**
 * Sigue un dedo desde que toca el elemento hasta que se levanta, aunque salga de él. Cancelar el pointerdown evita
 * los eventos de mouse de compatibilidad, que el motor tomaría como clics.
 */
function seguirDedo(elemento, { inicio, mover, fin }) {
    const estado = {};
    let dedo = null;
    elemento.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (dedo !== null) return;
        dedo = e.pointerId;
        elemento.setPointerCapture(e.pointerId);
        inicio.call(estado, e);
    });
    if (mover) {
        elemento.addEventListener("pointermove", (e) => {
            if (e.pointerId === dedo) mover.call(estado, e);
        });
    }
    elemento.addEventListener("lostpointercapture", (e) => {
        if (e.pointerId !== dedo) return;
        dedo = null;
        fin.call(estado, e);
    });
}
