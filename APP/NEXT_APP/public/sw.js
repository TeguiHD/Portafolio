/// <reference lib="webworker" />

// Portfolio PWA Service Worker
// Handles offline functionality and caching

// v6 (19-11-2026): las cachés se podan (antes crecían con cada despliegue); al activarse borra las anteriores.
// v7 (20-11-2026): íconos ?v=5 (los ?v=4 viejos y pesados seguían en la caché de Cloudflare).
// v9 (18-12-2026): los modelos de IA y sus Workers quedan fuera (al activarse borra las copias que guardó la v8).
// v10 (21-12-2026): las páginas visitadas se abren sin conexión, los avisos se pueden ajustar y se renuevan solos.
// v11 (24-12-2026): el panel es una app aparte y tiene su propia página sin conexión.
// v12 (26-12-2026): el modelo de «Quitar fondo» sale de este sitio; se borran las copias que venían de otro servidor.
// 25-12-2026: los casos de IA que la persona dejó listos sin internet se sirven de su propia caché (src/modules/ia/sin-internet).
const STATIC_CACHE = "portfolio-static-v12";
const DYNAMIC_CACHE = "portfolio-dynamic-v12";
const PAGINAS = "portfolio-paginas-v12";
// La llena la página de cada caso, no este archivo: aquí solo se lee. Sin el prefijo «portfolio-» no se borra al cambiar de versión.
const CASOS_IA = "ia-sin-internet";
// 29-12-2026: /emergencia y /emergencia/kit abren primero desde el equipo. Tampoco lleva el prefijo «portfolio-»: un despliegue no puede dejar a nadie sin ella.
const EMERGENCIA = "emergencia";
const PAGINAS_EMERGENCIA = ["/emergencia", "/emergencia/kit"];
// El manual también: el índice y cada ficha. Lo guarda entero su programa (src/modules/manual/cliente/manual.ts) la primera vez que se abre.
const esManual = (ruta) => /^\/manual(\/[a-z0-9-]+)?$/.test(ruta);
// Entradas máximas por caché: los paquetes de Next cambian de nombre en cada despliegue y sin tope se acumulan.
const MAX_STATIC = 320;
const MAX_DYNAMIC = 40;
const MAX_PAGINAS = 40;

/** Borra las entradas más viejas (cache.keys() devuelve en orden de inserción). */
async function podar(nombre, maximo) {
    const cache = await caches.open(nombre);
    const claves = await cache.keys();
    for (let i = 0; i < claves.length - maximo; i++) await cache.delete(claves[i]);
}

// Lo que se guarda nada más instalar.
//
// Solo rutas públicas y estables. Antes estaban aquí las del panel de finanzas: exigen
// sesión (307) y una de ellas ya ni existe (404). `cache.addAll` rechaza entero si algo
// falla, así que la instalación fallaba siempre y el service worker no llegaba a
// activarse nunca: el PWA no funcionaba. Tampoco tiene sentido guardar páginas privadas
// en una caché del navegador.
const STATIC_ASSETS = [
    "/icon-192.png?v=5",
    "/icon-512.png?v=5",
    "/offline.html",
    "/panel/sin-conexion.html",
    "/panel/icon-192.png?v=1",
];

// API routes to cache with network-first strategy
const API_CACHE_PATTERNS = [
    "/api/pulse/news",
    "/api/pulse/finance",
    "/api/pulse/dev",
    "/api/pulse/context",
];

// Install event - cache static assets
self.addEventListener("install", (event) => {

    event.waitUntil(
        Promise.all([
            caches.open(STATIC_CACHE).then((cache) =>
                // Uno a uno y perdonando fallos: que falte un recurso no puede impedir que
                // el service worker se instale.
                Promise.all(STATIC_ASSETS.map((recurso) => cache.add(recurso).catch(() => undefined)))
            ),
            // Quien ya tenía /emergencia de una versión anterior recibe el kit aquí, en su primera visita: el programa que
            // está viendo es el viejo y no sabe que existe. Al instalar, y no al activar, porque activar frena los pedidos.
            completaEmergencia().catch(() => undefined),
        ])
    );

    // Activate immediately
    self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener("activate", (event) => {

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    // Solo las versiones viejas de las cachés de este service worker: las demás (por ejemplo la de
                    // transformers.js con los modelos de IA) no son suyas (v9).
                    .filter((name) => name.startsWith("portfolio-") && name !== STATIC_CACHE && name !== DYNAMIC_CACHE && name !== PAGINAS)
                    .map((name) => caches.delete(name))
            );
        })
    );

    // Take control of all clients immediately
    self.clients.claim();
});

// Fetch event - handle requests
self.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== "GET") {
        return;
    }

    // Skip chrome-extension and other non-http requests
    if (!url.protocol.startsWith("http")) {
        return;
    }

    // Fuera del service worker (v5):
    // - Navegaciones internas de Next (RSC: cabecera «RSC» o parámetro «_rsc»). Guardarlas mostraba contenido viejo y,
    //   tras un despliegue, podían apuntar a paquetes que ya no existen.
    // - Panel, portal de clientes, acceso y APIs privadas: no quedan copias en el dispositivo.
    // - Otros dominios: los maneja el navegador.
    if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;
    if (url.origin !== self.location.origin) return;
    // Del panel no queda ninguna copia; sin señal, se dice en vez de mostrar el error del navegador.
    if (request.mode === "navigate" && /^\/(admin|acceso)(\/|$)/.test(url.pathname)) {
        event.respondWith(fetch(request).catch(async () => (await caches.match("/panel/sin-conexion.html")) ?? Response.error()));
        return;
    }
    if (/^\/(admin|cotizacion|acceso|cambiar-clave|aprobar|unauthorized|forbidden|amigo-secreto|plan|investigacion\/senales)(\/|$)/.test(url.pathname)) return;
    if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/pulse/")) return;
    // El juego del perfil de GitHub: el servidor acepta la jugada solo si llega la marca de que la persona tocó el enlace
    // (Sec-Fetch-User), y esa marca se pierde si el pedido se reenvía desde aquí.
    if (url.pathname.startsWith("/gh/")) return;
    // El manifiesto cambia con la temporada (sus íconos): siempre del servidor, nunca de una copia guardada (v8).
    if (url.pathname === "/manifest.json") return;
    // Emergencia: la copia del equipo sale al tiro y la nueva se deja para la próxima vez. Con mala señal, esperar la red es no abrirla.
    if (url.pathname === "/emergencia" || url.pathname.startsWith("/emergencia/") || esManual(url.pathname) || url.pathname.startsWith("/ia/mapa/evacuacion/")) {
        event.respondWith(emergencia(event, url));
        return;
    }
    // Los modelos de IA (/ia/<caso>/…: decenas de MB, con versión e inmutables) ya quedan en la caché HTTP; otra copia aquí
    // solo duplica el espacio. Los Workers de IA llevan la huella de su contenido en «?v=» (scripts/version-workers.mjs).
    // Si la persona dejó el caso listo sin internet, el modelo sale de esa caché; el Worker, solo cuando no hay red.
    const esWorkerIA = /^\/ia\/[\w-]+\.(?:worker\.js|mjs|pdf)$/.test(url.pathname);
    if (esWorkerIA || /^\/ia\/[\w-]+\//.test(url.pathname)) {
        event.respondWith(casoDeIA(request, url.pathname + url.search, esWorkerIA));
        return;
    }

    // API requests - Network first, fallback to cache
    if (url.pathname.startsWith("/api/")) {
        event.respondWith(networkFirst(request));
        return;
    }

    // Static assets - Cache first
    if (isStaticAsset(url.pathname)) {
        event.respondWith(cacheFirst(request));
        return;
    }

    // HTML pages - Network first
    if (request.headers.get("accept")?.includes("text/html")) {
        event.respondWith(networkFirstWithOffline(request));
        return;
    }

    // Default - Stale while revalidate
    event.respondWith(staleWhileRevalidate(request));
});

// Cache strategies

const casoGuardado = async (ruta) => ((await caches.has(CASOS_IA)) ? (await caches.open(CASOS_IA)).match(ruta, { ignoreVary: true }) : undefined);

async function casoDeIA(request, ruta, esWorker) {
    const guardado = await casoGuardado(ruta).catch(() => undefined);
    if (guardado && !esWorker) return guardado;
    if (!guardado) return fetch(request);
    try {
        const r = await fetch(request);
        return r.ok ? r : guardado;
    } catch {
        return guardado;
    }
}

/** El HTML nombra sus programas (la ficha de los nudos trae dos): primero se guardan ellos y después la página, para no dejarla a medias. */
async function guardaEmergencia(cache, clave, r) {
    for (const programa of new Set((await r.clone().text()).match(/\/emergencia\/[a-z]+\.js\?v=\w+/g))) {
        if (await cache.match(programa)) continue;
        await cache.add(programa); for (const k of await cache.keys()) { const u = new URL(k.url); if (u.pathname === programa.split("?")[0] && u.pathname + u.search !== programa) await cache.delete(k); }
    }
    await cache.put(clave, r);
}
/** Las dos páginas se guardan juntas: si el equipo tiene una, baja la que falta. A quien no tiene ninguna no se le baja nada. */
async function completaEmergencia() {
    if (!(await caches.has(EMERGENCIA))) return;
    const cache = await caches.open(EMERGENCIA), faltan = [];
    for (const p of PAGINAS_EMERGENCIA) if (!(await cache.match(p, { ignoreVary: true }))) faltan.push(p);
    if (faltan.length === PAGINAS_EMERGENCIA.length) return;
    for (const p of faltan) { const r = await fetch(p, { signal: AbortSignal.timeout(20_000) }); if (r.ok && r.type === "basic" && !r.redirected) await guardaEmergencia(cache, p, r); }
}

async function emergencia(event, url) {
    const cache = await caches.open(EMERGENCIA), pagina = PAGINAS_EMERGENCIA.includes(url.pathname) || esManual(url.pathname), clave = pagina ? url.pathname : url.pathname + url.search;
    const nueva = async () => {
        const r = await fetch(event.request);
        // Una ficha retirada no se sigue mostrando desde la copia.
        if (r.status === 404 && esManual(url.pathname)) await cache.delete(clave);
        if (!r.ok || r.type !== "basic" || r.redirected) return r;
        const copia = r.clone();
        // Si no se puede guardar (equipo lleno), la página que ya llegó se entrega igual.
        await (pagina ? guardaEmergencia(cache, clave, copia) : cache.put(clave, copia)).catch(() => undefined);
        return r;
    };
    const guardada = await cache.match(clave, { ignoreVary: true });
    // Sin copia y sin red se dice qué hay guardado, en vez de dejar el error del navegador.
    if (!guardada) return pagina ? nueva().catch(() => sinConexion()) : nueva();
    // Lo que lleva versión en la dirección no cambia: solo la página se vuelve a pedir.
    if (pagina) event.waitUntil(nueva().then(completaEmergencia).catch(() => undefined));
    return guardada;
}

async function cacheFirst(request) {
    const cached = await caches.match(request);
    if (cached) {
        return cached;
    }

    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, response.clone()).then(() => podar(STATIC_CACHE, MAX_STATIC));
        }
        return response;
    } catch {
        console.error("[SW] Cache first fetch failed");
        return new Response("Offline", { status: 503 });
    }
}

async function networkFirst(request) {
    try {
        const response = await fetch(request);

        // Cache successful API responses
        if (response.ok && shouldCacheAPI(request.url)) {
            const cache = await caches.open(DYNAMIC_CACHE);
            cache.put(request, response.clone()).then(() => podar(DYNAMIC_CACHE, MAX_DYNAMIC));
        }

        return response;
    } catch {
        const cached = await caches.match(request);
        if (cached) {
            return cached;
        }

        // Return offline JSON response for API
        return new Response(
            JSON.stringify({
                error: "Sin conexión",
                offline: true,
            }),
            {
                status: 503,
                headers: { "Content-Type": "application/json" },
            }
        );
    }
}

/**
 * Páginas: siempre de la red; si no hay, la última copia que se abrió. La copia guarda su HTML con sus cabeceras (el nonce
 * de la CSP es el mismo en los dos), así que sus scripts corren. Al recuperar la señal se vuelve a leer de la red.
 */
async function networkFirstWithOffline(request) {
    const ruta = new URL(request.url).pathname;
    try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic" && !response.redirected) {
            const copia = response.clone();
            caches.open(PAGINAS).then(async (c) => { await c.delete(ruta); await c.put(ruta, copia); await podar(PAGINAS, MAX_PAGINAS); }).catch(() => undefined);
        }
        return response;
    } catch {
        const guardada = (await (await caches.open(PAGINAS)).match(ruta)) ?? (await casoGuardado(ruta).catch(() => undefined));
        return guardada ?? sinConexion();
    }
}

const textoPlano = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** offline.html con la lista de lo que sí se puede abrir: las páginas guardadas, por su título. */
async function sinConexion() {
    const base = await caches.match("/offline.html");
    if (!base) return new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    try {
        const cache = await caches.open(PAGINAS), claves = (await cache.keys()).reverse().slice(0, 12), filas = [];
        for (const k of claves) {
            const titulo = (await (await cache.match(k)).text()).match(/<title>([^<]{1,140})<\/title>/)?.[1];
            if (titulo) filas.push(`<li><a href="${textoPlano(new URL(k.url).pathname)}">${titulo.split(" | ")[0]}</a></li>`);
        }
        if (await caches.match("/manual")) filas.unshift('<li><a href="/manual">Manual: qué hacer sin luz, señal ni ayuda</a></li>');
        if (await caches.match("/emergencia/kit")) filas.unshift('<li><a href="/emergencia/kit">Kit de emergencia: qué necesita tu casa</a></li>');
        if (await caches.match("/emergencia")) filas.unshift('<li><a href="/emergencia">Emergencia: qué hacer ahora</a></li>');
        if (!filas.length) return base;
        const html = (await base.text()).replace("<!-- guardadas -->", `<section class="guardadas"><h2>Lo que tienes guardado</h2><ul>${filas.join("")}</ul></section>`);
        return new Response(html, { headers: base.headers });
    } catch {
        return caches.match("/offline.html");
    }
}

async function staleWhileRevalidate(request) {
    const cached = await caches.match(request);

    const fetchPromise = fetch(request)
        .then((response) => {
            if (response.ok) {
                const cache = caches.open(DYNAMIC_CACHE);
                const copia = response.clone();
                cache.then((c) => c.put(request, copia)).then(() => podar(DYNAMIC_CACHE, MAX_DYNAMIC));
            }
            return response;
        })
        .catch(() => cached);

    return cached || fetchPromise;
}

// Helpers

function isStaticAsset(pathname) {
    const extensions = [".js", ".css", ".png", ".jpg", ".jpeg", ".svg", ".ico", ".woff", ".woff2"];
    return extensions.some((ext) => pathname.endsWith(ext));
}

function shouldCacheAPI(url) {
    return API_CACHE_PATTERNS.some((pattern) => url.includes(pattern));
}

// Avisos --------------------------------------------------------------------
// La carga la arma src/modules/pulse/lib/avisos.ts (tipo Carga).
self.addEventListener("push", (event) => {
    let d = {};
    try { d = event.data?.json() ?? {}; } catch { /* sin contenido legible: igual hay que mostrar algo */ }
    const opciones = {
        body: d.cuerpo || "Hay novedades en devnico.cl",
        icon: "/icon-192.png?v=5",
        badge: "/badge-72.png?v=5",
        tag: d.etiqueta || "devnico",
        // Con la misma etiqueta el aviso nuevo reemplaza al anterior en vez de amontonarse; esto hace que igual suene.
        renotify: true,
        lang: "es-CL",
        data: { url: d.url || "/blog" },
        actions: [{ action: "abrir", title: "Leer" }, ...(d.ajustar ? [{ action: "ajustar", title: "Ajustar avisos" }] : [])],
        ...(d.imagen ? { image: d.imagen } : {}),
    };
    event.waitUntil(Promise.all([
        self.registration.showNotification(d.titulo || "devnico.cl", opciones),
        d.globo && self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => undefined) : undefined,
    ]));
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const destino = new URL(event.action === "ajustar" ? "/blog?avisos=1" : event.notification.data?.url || "/blog", self.location.origin);
    event.waitUntil((async () => {
        // Lo del propio sitio reutiliza una ventana que ya esté en esa página; lo de afuera siempre abre una nueva.
        if (destino.origin === self.location.origin) {
            for (const c of await self.clients.matchAll({ type: "window" })) {
                if (new URL(c.url).pathname === destino.pathname && "focus" in c) { await c.focus(); if (c.url !== destino.href) await c.navigate(destino.href).catch(() => undefined); return; }
            }
        }
        await self.clients.openWindow(destino.href);
    })());
});

// El navegador puede cambiar la dirección de avisos por su cuenta: sin esto dejaban de llegar y nadie se enteraba.
self.addEventListener("pushsubscriptionchange", (event) => {
    event.waitUntil((async () => {
        const antes = event.oldSubscription;
        const nueva = event.newSubscription ?? (antes?.options ? await self.registration.pushManager.subscribe(antes.options) : null);
        if (!antes || !nueva) return;
        await fetch("/api/pulse/push/renovar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ anterior: antes.endpoint, nueva: nueva.toJSON() }) });
    })().catch(() => undefined));
});

// Cede el mando en cuanto la página lo pide (barra de «hay una versión nueva»).
self.addEventListener("message", (event) => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});
