/// <reference lib="webworker" />

// Portfolio PWA Service Worker
// Handles offline functionality and caching

// v6 (19-11-2026): las cachés se podan (antes crecían con cada despliegue); al activarse borra las anteriores.
// v7 (20-11-2026): íconos ?v=5 (los ?v=4 viejos y pesados seguían en la caché de Cloudflare).
// v9 (18-12-2026): los modelos de IA y sus Workers quedan fuera (al activarse borra las copias que guardó la v8).
const CACHE_NAME = "portfolio-pwa-v9";
const STATIC_CACHE = "portfolio-static-v9";
const DYNAMIC_CACHE = "portfolio-dynamic-v9";
// Entradas máximas por caché: los paquetes de Next cambian de nombre en cada despliegue y sin tope se acumulan.
const MAX_STATIC = 150;
const MAX_DYNAMIC = 40;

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
    "/",
    "/blog",
    "/herramientas",
    "/icon-192.png?v=5",
    "/icon-512.png?v=5",
    "/offline.html",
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
    console.log("[SW] Installing service worker...");

    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) =>
            // Uno a uno y perdonando fallos: que falte un recurso no puede impedir que
            // el service worker se instale.
            Promise.all(STATIC_ASSETS.map((recurso) => cache.add(recurso).catch(() => undefined)))
        )
    );

    // Activate immediately
    self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener("activate", (event) => {
    console.log("[SW] Activating service worker...");

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    // Solo las versiones viejas de las cachés de este service worker: las demás (por ejemplo la de
                    // transformers.js con los modelos de IA) no son suyas (v9).
                    .filter((name) => name.startsWith("portfolio-") && name !== STATIC_CACHE && name !== DYNAMIC_CACHE && name !== CACHE_NAME)
                    .map((name) => {
                        console.log("[SW] Deleting old cache:", name);
                        return caches.delete(name);
                    })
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
    // - Otros dominios: los maneja el navegador, salvo el modelo de quitar fondo (URL versionada → caché primero).
    if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;
    if (url.origin !== self.location.origin) {
        if (url.hostname === "staticimgly.com") event.respondWith(cacheFirst(request));
        return;
    }
    if (/^\/(admin|cotizacion|acceso|cambiar-clave|aprobar|amigo-secreto|investigacion\/senales)(\/|$)/.test(url.pathname)) return;
    if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/pulse/")) return;
    // El manifiesto cambia con la temporada (sus íconos): siempre del servidor, nunca de una copia guardada (v8).
    if (url.pathname === "/manifest.json") return;
    // Los modelos de IA (/ia/<caso>/…: decenas de MB, con versión e inmutables) ya quedan en la caché HTTP; otra copia aquí
    // solo duplica el espacio. Los Workers de IA no llevan versión en el nombre: una copia guardada no se actualizaría (v9).
    if (/^\/ia\/[\w-]+\//.test(url.pathname) || /^\/ia\/[\w-]+\.worker\.js$/.test(url.pathname)) return;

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
        console.log("[SW] Network first failed, trying cache:", request.url);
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

async function networkFirstWithOffline(request) {
    try {
        return await fetch(request);
    } catch {
        console.log("[SW] Network failed for HTML, trying cache");

        // Return offline page only; avoid serving stale HTML with outdated headers.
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

// Background sync for offline transactions
self.addEventListener("sync", (event) => {
    console.log("[SW] Background sync:", event.tag);

    if (event.tag === "sync-transactions") {
        event.waitUntil(syncPendingTransactions());
    }
});

async function syncPendingTransactions() {
    try {
        // Get pending transactions from IndexedDB
        const pending = await getPendingTransactions();

        for (const transaction of pending) {
            try {
                const response = await fetch("/api/finance/transactions", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(transaction),
                });

                if (response.ok) {
                    await removePendingTransaction(transaction.id);
                    console.log("[SW] Synced transaction:", transaction.id);
                }
            } catch (error) {
                console.error("[SW] Failed to sync transaction:", error);
            }
        }
    } catch (error) {
        console.error("[SW] Sync failed:", error);
    }
}

// IndexedDB helpers for offline transactions
const DB_NAME = "finance-offline";
const STORE_NAME = "pending-transactions";

async function getPendingTransactions() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onerror = () => reject(request.error);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };

        request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);
            const getAllRequest = store.getAll();

            getAllRequest.onsuccess = () => resolve(getAllRequest.result || []);
            getAllRequest.onerror = () => reject(getAllRequest.error);
        };
    });
}

async function removePendingTransaction(id) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onerror = () => reject(request.error);

        request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            store.delete(id);

            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        };
    });
}

// Push notifications
self.addEventListener("push", (event) => {
    console.log("[SW] Push received:", event.data?.text());

    const data = event.data?.json() || {};

    const options = {
        body: data.body || "Tienes una nueva notificación",
        icon: data.icon || "/icon-192.png?v=5",
        badge: data.badge || "/badge-72.png?v=5",
        image: data.image || "/icon-512.png?v=5",
        tag: data.tag || "digital-pulse-news",
        renotify: true,
        vibrate: [100, 50, 100],
        data: {
            url: data.url || "/blog",
        },
        actions: [
            { action: "open", title: "Ver" },
            { action: "dismiss", title: "Cerrar" },
        ],
    };

    event.waitUntil(
        self.registration.showNotification(data.title || "Digital Pulse", options)
    );
});

self.addEventListener("notificationclick", (event) => {
    console.log("[SW] Notification clicked:", event.action);

    event.notification.close();

    if (event.action === "dismiss") {
        return;
    }

    const urlToOpen = event.notification.data?.url || "/blog";

    event.waitUntil(
        self.clients.matchAll({ type: "window" }).then((clients) => {
            // Focus existing window if available
            for (const client of clients) {
                if (client.url === urlToOpen && "focus" in client) {
                    return client.focus();
                }
            }

            // Open new window
            if (self.clients.openWindow) {
                return self.clients.openWindow(urlToOpen);
            }
        })
    );
});

console.log("[SW] Service worker loaded");

// Cede el mando en cuanto la página lo pide (barra de «hay una versión nueva»).
self.addEventListener("message", (event) => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});
