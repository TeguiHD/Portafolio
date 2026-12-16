/*
 * pre.js de OpenTTD para devnico.cl, derivado de os/emscripten/pre.js de OpenTTD 15.3 (GPL-2.0).
 *
 * Cambios respecto del original:
 * - con sonido (controlador SDL) en vez de -snull;
 * - sin red: la página no se conecta a otros sitios (su CSP lo impide), así que se quitan el proxy de WebSockets
 *   de openttd.org y la lista de servidores;
 * - en la primera visita escribe openttd.cfg y private.cfg (los arma la página en Module.cfgInicial y
 *   Module.cfgPrivado) antes de que arranque el juego;
 * - los avisos van a la página (Module.alGuardar, alSalir, alFallar…) en vez de a la plantilla HTML original.
 */
Module.arguments.push('-mnull', '-ssdl', '-vsdl');

Module.preRun.push(function() {
    var personal_dir = '/home/web_user/.openttd';

    FS.mkdir(personal_dir);
    FS.mount(IDBFS, {}, personal_dir);

    Module.addRunDependency('syncfs');
    FS.syncfs(true, function (err) {
        if (err) console.warn('OpenTTD: no se pudieron leer las partidas guardadas', err);
        escribirSiFalta(personal_dir + '/openttd.cfg', Module.cfgInicial);
        escribirSiFalta(personal_dir + '/private.cfg', Module.cfgPrivado);
        Module.removeRunDependency('syncfs');
    });

    function escribirSiFalta(ruta, contenido) {
        if (!contenido || FS.analyzePath(ruta).exists) return;
        FS.writeFile(ruta, contenido);
    }

    window.openttd_syncfs = function(callback) {
        /* Copia el sistema de archivos virtual al almacenamiento del navegador. */
        FS.syncfs(false, function (err) {
            if (err) console.warn('OpenTTD: no se pudo guardar en el navegador', err);
            if (Module.alGuardar) Module.alGuardar(!err);
            if (callback) callback();
        });
    };

    window.openttd_exit = function() {
        window.openttd_syncfs(Module.alSalir);
    };

    window.openttd_abort = function() {
        window.openttd_syncfs(Module.alFallar);
    };

    /* El paquete ya trae OpenGFX: estas tres solo se llaman si faltaran los gráficos base. */
    window.openttd_bootstrap = function() {};
    window.openttd_bootstrap_failed = function() {
        if (Module.alFallar) Module.alFallar();
    };
    window.openttd_bootstrap_reload = function() {
        window.openttd_syncfs(function() { location.reload(); });
    };

    var leftButtonDown = false;
    document.addEventListener("mousedown", function(e) {
        if (e.button == 0) leftButtonDown = true;
    });
    document.addEventListener("mouseup", function(e) {
        if (e.button == 0) leftButtonDown = false;
    });
    window.openttd_open_url = function(url, url_len) {
        var url_string = UTF8ToString(url, url_len);
        function openWindow() {
            document.removeEventListener("mouseup", openWindow);
            window.open(url_string, '_blank', 'noopener');
        }
        /* Abrir el enlace con el botón todavía presionado lo deja pegado: se espera a soltarlo, salvo que ya se
         * haya soltado antes de que el juego registrara el clic. */
        if (leftButtonDown) {
            document.addEventListener("mouseup", openWindow);
        } else {
            openWindow();
        }
    };
});
