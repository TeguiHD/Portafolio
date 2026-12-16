/**
 * openttd.cfg de la primera visita: idioma, tamaño de la interfaz según la pantalla y manejo táctil.
 * Solo se escribe si el navegador no tiene ya uno guardado; después manda lo que el jugador cambie en el juego.
 */

/**
 * Versión del formato de openttd.cfg de OpenTTD 15 (INIFILE_VERSION). Sin ella OpenTTD trata el archivo como uno
 * antiguo y busca en él lo que hoy va en private.cfg.
 */
export const VERSION_CFG = 7;

/** Minutos entre autoguardados: en el navegador conviene corto, porque cerrar la pestaña no avisa. */
export const MINUTOS_AUTOGUARDADO = 5;

/**
 * Escala de la interfaz en porcentaje (-1 es la automática de OpenTTD). En pantallas táctiles crece con el lado
 * corto, para que los botones se puedan tocar sin que las ventanas dejen de caber; con mouse se deja la normal.
 */
export function escalaInterfaz({ ancho, alto, tactil }) {
    const corto = Math.min(ancho, alto);
    if (tactil) {
        if (corto < 500) return 125;
        if (corto < 800) return 150;
        return 175;
    }
    return Math.max(ancho, alto) < 1400 ? 100 : -1;
}

/**
 * @param {{ ancho: number, alto: number, densidad: number, tactil: boolean }} pantalla  medidas en px CSS
 * @returns {string} contenido de openttd.cfg
 */
export function cfgInicial(pantalla) {
    const lineas = [
        "[version]",
        `ini_version = ${VERSION_CFG}`,
        "",
        "[misc]",
        "language = spanish_MX.lng",
        `gui_scale = ${escalaInterfaz(pantalla)}`,
        "",
        // Para quien juega desde Chile: pueblos latinoamericanos, el signo $ y 1.234,5 en vez de 1,234.5.
        "[game_creation]",
        "town_name = latin",
        "",
        "[locale]",
        "currency = USD",
        'digit_group_separator = "."',
        'digit_group_separator_currency = "."',
        'digit_decimal_separator = ","',
        "",
        "[gui]",
        `autosave_interval = ${MINUTOS_AUTOGUARDADO}`,
    ];
    if (pantalla.tactil) {
        // Un dedo arrastra el mapa (VSM_MAP_LMB) y mantener presionado muestra la ayuda del botón.
        // Tocar un campo de texto abre el teclado propio del juego: en el navegador no hay otro.
        lineas.push("scroll_mode = 3", "hover_delay_ms = 0", "osk_activation = 3");
    }
    return lineas.join("\n") + "\n";
}

/** private.cfg: sin la encuesta de uso (en esta página no podría enviarse) y sin preguntar por ella. */
export const PRIVADO = "[network]\nparticipate_survey = no\n";
