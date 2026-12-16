/**
 * Marco común de los juegos de devnico.cl: lo que rodea al lienzo de cada juego para que se juegue bien en cualquier
 * pantalla. Cada juego trae su motor; el marco pone el resto:
 *
 * - el lienzo sigue a su contenedor (densidad de píxeles con tope 2, para no ahogar teléfonos de alta densidad);
 * - en teléfonos en vertical pide girar y pausa;
 * - pantalla completa: la API donde existe; si no, dentro de otro sitio abre el juego en su propia pestaña;
 * - pantalla de carga con avance real y peso de la descarga;
 * - pausa al ocultar la pestaña;
 * - avisos, errores y créditos propios, en español (los alert() de los motores pasan por aquí).
 */
import { TEXTOS } from "./textos.mjs";
import { disponible, reservarPartidas } from "./almacen.mjs";

const DENSIDAD_TOPE = 2;
const TELEFONO_VERTICAL = "(pointer: coarse) and (orientation: portrait) and (max-width: 600px)";
const DURACION_AVISO = 6000;

const TRAZOS = {
    ampliar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    reducir: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>',
    girar: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    exportar: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>',
    importar: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19h14"/>',
};

/** Ícono de trazo propio, solo de la lista de arriba: nada de afuera llega a innerHTML. */
export function icono(nombre, tam = 20) {
    return `<svg viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] ?? ""}</svg>`;
}

function crear(etiqueta, atributos = {}, hijos = []) {
    const nodo = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(atributos)) {
        if (clave === "texto") nodo.textContent = valor;
        else if (clave === "html") nodo.innerHTML = valor; // solo con cadenas propias, nunca con datos de afuera
        else nodo.setAttribute(clave, valor);
    }
    nodo.append(...hijos);
    return nodo;
}

/**
 * @param {{
 *   juego: string, nombre?: string, lienzo: HTMLCanvasElement, pesoMB: number,
 *   creditos?: { proyecto: string, licencia: string, fuente: string, sitio: string }[],
 *   acciones?: { etiqueta: string, icono: "exportar" | "importar", alPulsar: () => void }[],
 *   ajustarLienzo?: boolean,
 *   alCambiarTamano?: (t: { ancho: number, alto: number, densidad: number }) => void,
 *   alPausar?: () => void, alReanudar?: () => void,
 * }} opciones
 */
export function iniciarMarco(opciones) {
    const { juego, lienzo, pesoMB, creditos = [], acciones = [], ajustarLienzo = true } = opciones;
    const nombre = opciones.nombre ?? juego;
    document.body.classList.add("marco");
    document.body.dataset.juego = juego;
    lienzo.tabIndex = -1;
    const escena = lienzo.parentElement;

    // Carga.
    const progreso = crear("progress", { max: "1", "aria-label": TEXTOS.preparando });
    const estado = crear("p", { class: "marco-carga-estado", role: "status", texto: TEXTOS.preparando });
    const carga = crear("section", { class: "marco-carga", "aria-label": TEXTOS.preparando }, [
        crear("p", { class: "marco-marca", "aria-hidden": "true", html: "n<span>.</span>" }),
        crear("h1", { texto: nombre }),
        progreso,
        estado,
    ]);

    // Aviso para girar.
    const girar = crear("div", { class: "marco-girar", role: "alert", hidden: "" }, [
        crear("span", { class: "marco-girar-icono", html: icono("girar", 44) }),
        crear("p", { texto: TEXTOS.girar }),
    ]);

    // Avisos breves.
    const aviso = crear("p", { class: "marco-aviso", role: "status", "aria-live": "polite" });

    // Error.
    const errorTexto = crear("p");
    const errorRecargar = crear("button", { type: "button", class: "marco-boton marco-boton--principal", texto: TEXTOS.recargar });
    const errorCerrar = crear("button", { type: "button", class: "marco-boton", texto: TEXTOS.cerrar });
    const dialogoError = crear("dialog", { class: "marco-dialogo" }, [errorTexto, crear("div", { class: "marco-dialogo-pie" }, [errorCerrar, errorRecargar])]);
    errorRecargar.addEventListener("click", () => location.reload());
    errorCerrar.addEventListener("click", () => dialogoError.close());

    // Créditos.
    const lista = crear("ul", { class: "marco-creditos" }, creditos.map((c) => crear("li", {}, [
        crear("strong", { texto: c.proyecto }),
        crear("span", { class: "marco-licencia", texto: c.licencia }),
        crear("span", { class: "marco-enlaces" }, [
            crear("a", { href: c.fuente, download: "", texto: TEXTOS.codigoFuente }),
            crear("a", { href: c.sitio, target: "_blank", rel: "noopener", texto: TEXTOS.sitioProyecto }),
        ]),
    ])));
    const idCreditos = `marco-creditos-${juego}`;
    const creditosCerrar = crear("button", { type: "button", class: "marco-boton", texto: TEXTOS.cerrar });
    const dialogoCreditos = crear("dialog", { class: "marco-dialogo", "aria-labelledby": idCreditos }, [
        crear("h2", { id: idCreditos, texto: TEXTOS.tituloCreditos }),
        lista,
        crear("p", { class: "marco-nota", texto: TEXTOS.noAfiliado }),
        crear("div", { class: "marco-dialogo-pie" }, [creditosCerrar]),
    ]);
    creditosCerrar.addEventListener("click", () => dialogoCreditos.close());

    // Barra: acciones del juego, pantalla completa y créditos.
    const barra = crear("nav", { class: "marco-barra", "aria-label": `Controles de ${nombre}` });
    const boton = (etiqueta, nombreIcono, alPulsar) => {
        const b = crear("button", { type: "button", class: "marco-icono", "aria-label": etiqueta, title: etiqueta, html: icono(nombreIcono) });
        b.addEventListener("click", alPulsar);
        barra.append(b);
        return b;
    };
    for (const a of acciones) boton(a.etiqueta, a.icono, a.alPulsar);

    const enOtroSitio = window.self !== window.top;
    const conApi = Boolean(document.fullscreenEnabled && Element.prototype.requestFullscreen);
    if (conApi) {
        const b = boton(TEXTOS.pantallaCompleta, "ampliar", () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => abrirAparte());
        });
        document.addEventListener("fullscreenchange", () => {
            const dentro = Boolean(document.fullscreenElement);
            const etiqueta = dentro ? TEXTOS.salirPantallaCompleta : TEXTOS.pantallaCompleta;
            b.setAttribute("aria-label", etiqueta);
            b.title = etiqueta;
            b.innerHTML = icono(dentro ? "reducir" : "ampliar");
        });
    } else if (enOtroSitio) {
        boton(TEXTOS.pantallaCompleta, "ampliar", () => abrirAparte());
    }
    boton(TEXTOS.creditos, "info", () => dialogoCreditos.showModal());

    function abrirAparte() {
        window.open(location.href, "_blank", "noopener");
    }

    document.body.append(barra, carga, girar, aviso, dialogoError, dialogoCreditos);

    // Tamaño del lienzo.
    new ResizeObserver(([entrada]) => {
        const { width: ancho, height: alto } = entrada.contentRect;
        if (!ancho || !alto) return;
        const densidad = Math.min(window.devicePixelRatio || 1, DENSIDAD_TOPE);
        if (ajustarLienzo) {
            lienzo.width = Math.round(ancho * densidad);
            lienzo.height = Math.round(alto * densidad);
        }
        opciones.alCambiarTamano?.({ ancho, alto, densidad });
    }).observe(escena);

    // Pausa: pestaña oculta o teléfono en vertical.
    let pausado = false;
    const vertical = matchMedia(TELEFONO_VERTICAL);
    const revisarPausa = () => {
        girar.hidden = !vertical.matches;
        const debe = document.hidden || vertical.matches;
        if (debe === pausado) return;
        pausado = debe;
        (debe ? opciones.alPausar : opciones.alReanudar)?.();
    };
    vertical.addEventListener("change", revisarPausa);
    document.addEventListener("visibilitychange", revisarPausa);
    revisarPausa();

    // Primer gesto: los navegadores no dejan sonar nada antes.
    const primerGesto = () => {
        document.dispatchEvent(new Event("marco:primer-gesto"));
        const contexto = globalThis.Module?.SDL2?.audioContext;
        if (contexto?.state === "suspended") contexto.resume();
    };
    document.addEventListener("pointerdown", primerGesto, { once: true, capture: true });
    document.addEventListener("keydown", primerGesto, { once: true, capture: true });

    // Errores del motor.
    lienzo.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        mostrarError(TEXTOS.contextoPerdido, true);
    });
    window.alert = (mensaje) => mostrarError(String(mensaje ?? TEXTOS.errorGeneral), true);

    function mostrarError(mensaje, recargable = true) {
        errorTexto.textContent = mensaje;
        errorRecargar.hidden = !recargable;
        if (!dialogoError.open) dialogoError.showModal();
    }

    let temporizadorAviso;
    function avisar(texto) {
        aviso.textContent = texto;
        aviso.classList.add("marco-aviso--visible");
        clearTimeout(temporizadorAviso);
        temporizadorAviso = setTimeout(() => aviso.classList.remove("marco-aviso--visible"), DURACION_AVISO);
    }

    disponible().then((hay) => { if (!hay) avisar(TEXTOS.sinGuardar); });

    return {
        progreso(fraccion) {
            const f = Math.min(1, Math.max(0, fraccion));
            progreso.value = f;
            estado.textContent = TEXTOS.descargando(Math.round(f * pesoMB), pesoMB);
        },
        listo() {
            carga.classList.add("marco-carga--fuera");
            const ocultar = () => { carga.hidden = true; };
            if (matchMedia("(prefers-reduced-motion: reduce)").matches) ocultar();
            else { carga.addEventListener("transitionend", ocultar, { once: true }); setTimeout(ocultar, 600); }
            lienzo.focus({ preventScroll: true });
        },
        error: mostrarError,
        avisar,
        /** Espera a tener las partidas para esta pestaña sola (ver reservarPartidas), con el aviso en la carga. */
        async reservarPartidas() {
            await reservarPartidas(juego, () => { estado.textContent = TEXTOS.otraPestana; });
            estado.textContent = TEXTOS.preparando;
        },
    };
}
