/**
 * Pantalla de inicio de Freedoom: elegir Fase 1 o Fase 2 antes de descargar nada, con los controles a mano según el
 * dispositivo. Recuerda la última fase elegida.
 */

export const FASES = [
    { wad: "freedoom1.wad", nombre: "Fase 1", detalle: "Cuatro episodios de nueve niveles." },
    { wad: "freedoom2.wad", nombre: "Fase 2", detalle: "32 niveles seguidos, con más armas y enemigos." },
];

const CLAVE = "freedoom-fase";

// Cada control: la acción y cómo se hace; entre llaves, una tecla.
const CONTROLES = {
    teclado: [
        ["Moverse", "{W} {A} {S} {D} o las flechas"],
        ["Apuntar y disparar", "mouse y clic"],
        ["Abrir puertas y usar", "{Espacio} o clic derecho"],
        ["Cambiar de arma", "{1} a {7}, la rueda o {[} {]}"],
        ["Mapa y menú", "{Tab} y {Esc}"],
    ],
    tactil: [
        ["Moverse", "palanca a la izquierda"],
        ["Girar", "arrastra en la mitad derecha"],
        ["En los menús", "Disparar acepta y Usar vuelve"],
    ],
};

function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto) nodo.textContent = texto;
    return nodo;
}

function listaDeControles(filas) {
    const lista = crear("dl", "freedoom-inicio-controles");
    for (const [accion, como] of filas) {
        const valor = crear("dd");
        for (const trozo of como.split(/(\{[^}]+\})/)) {
            if (trozo.startsWith("{")) valor.append(crear("kbd", "", trozo.slice(1, -1)));
            else if (trozo) valor.append(trozo);
        }
        lista.append(crear("dt", "", accion), valor);
    }
    return lista;
}

/**
 * Muestra la elección de fase en `raiz` y resuelve con el WAD elegido.
 * @param {HTMLElement} raiz
 * @returns {Promise<string>}
 */
export function elegirFase(raiz) {
    const tactil = matchMedia("(pointer: coarse)").matches;
    let recordada = null;
    try { recordada = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento: se elige cada vez */ }

    const seccion = crear("section", "freedoom-inicio");
    seccion.setAttribute("aria-labelledby", "freedoom-inicio-titulo");
    const marca = crear("p", "marco-marca");
    marca.setAttribute("aria-hidden", "true");
    marca.append("n", crear("span", "", "."));
    const titulo = crear("h1", "", "Freedoom");
    titulo.id = "freedoom-inicio-titulo";
    const bajada = crear("p", "freedoom-inicio-bajada", "Shooter clásico en primera persona, libre y en español. Elige por dónde empezar:");

    const fases = crear("div", "freedoom-fases");
    const botones = FASES.map((f) => {
        const b = crear("button", "freedoom-fase");
        b.type = "button";
        b.dataset.wad = f.wad;
        b.append(crear("strong", "", f.nombre), crear("span", "", f.detalle));
        fases.append(b);
        return b;
    });

    const ayuda = crear("details", "freedoom-inicio-ayuda");
    ayuda.append(crear("summary", "", "Controles"), listaDeControles(tactil ? CONTROLES.tactil : CONTROLES.teclado),
        crear("p", "marco-nota", "También se puede jugar con mando."));
    ayuda.open = !tactil;

    seccion.append(marca, titulo, bajada, fases, ayuda);
    raiz.append(seccion);
    (botones.find((b) => b.dataset.wad === recordada) ?? botones[0]).focus({ preventScroll: true });

    return new Promise((resolver) => {
        fases.addEventListener("click", (e) => {
            const boton = e.target.closest(".freedoom-fase");
            if (!boton) return;
            try { localStorage.setItem(CLAVE, boton.dataset.wad); } catch { /* no importa */ }
            seccion.remove();
            resolver(boton.dataset.wad);
        });
    });
}
