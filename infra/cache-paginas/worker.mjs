// Caché de las páginas públicas de devnico.cl en el borde de Cloudflare.
//
// El HTML del sitio es igual para todos los visitantes salvo el nonce de la CSP, que el origen crea en cada
// petición. Este Worker guarda una copia por ruta y, en cada visita, cambia ese nonce por uno nuevo en el cuerpo
// y en las cabeceras: ningún visitante recibe el nonce de otro, así que la CSP protege lo mismo que antes.
//
// Qué se guarda: solo GET, sin parámetros, de las rutas de RUTA, pedidas sin sesión y sin cabeceras de Next.
// La copia se pide al origen con una petición limpia (sin cookies ni cabeceras del visitante), y solo se guarda
// un 200 de HTML sin Set-Cookie ni «no-store». Todo lo demás pasa al origen sin tocar.
//
// Vigencia: hasta FRESCO_S se entrega sin consultar; después se entrega y se renueva por detrás; pasada la
// vigencia máxima se pide de nuevo. Tras un despliegue una ruta puede mostrar la versión anterior una vez por
// centro de datos: por eso el servidor conserva los paquetes de las versiones anteriores (ver desplegar.sh).
// Para ver una página sin pasar por la copia basta agregarle un parámetro: https://devnico.cl/?ahora
//
// El plan gratis da 10 ms de CPU por petición. Por eso al renovar no se lee el cuerpo (va directo del origen a la
// caché) y al entregar se trabaja sobre los bytes.

// Sube cuando cambia lo que se guarda: las copias con otro formato dejan de leerse.
const FORMATO = 3
const FRESCO_S = 60
const MAXIMO_S = 24 * 3600
// Páginas con datos del momento (precio en la portada, titulares en el blog).
const MAXIMO_POR_RUTA = { '/': 3600, '/blog': 3600 }
const RUTA = /^\/(?:|(?:blog|herramientas|servicios|indice-web-chilena|escritorio|juegos|ia)(?:\/[a-z0-9][a-z0-9-]*){0,4}|sobre-mi|contacto|terminos|privacidad|como-se-hizo|3d)$/
const COOKIE_DE_SESION = /(?:authjs|next-auth)\./
const CABECERA_QUE_CAMBIA_LA_RESPUESTA = /^(?:rsc|range|next-.*|x-nextjs-.*|x-middleware-.*|x-now-route-matches)$/
// No se copian a la respuesta guardada: son de la conexión, de Cloudflare o propias de cada petición.
const NO_GUARDAR = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive',
    'set-cookie', 'date', 'age', 'server', 'alt-svc', 'nel', 'report-to', 'server-timing', 'x-request-id',
    'cache-control', 'vary', 'expires', 'pragma', 'etag', 'last-modified', 'cf-ray', 'cf-cache-status'])
// Las agrega la caché de Cloudflare al devolver la copia; el origen no las manda.
const NO_ENTREGAR = new Set(['age', 'accept-ranges', 'last-modified', 'etag', 'expires', 'cache-control', 'cf-cache-status'])
const AGENTE = 'Mozilla/5.0 (compatible; cache-paginas; +https://devnico.cl)'
const PRUEBA = 'x-cache-paginas-prueba'

export default {
    async fetch(request, env, ctx) {
        ctx.passThroughOnException()
        const url = new URL(request.url)
        if (!sirve(request, url, env)) return fetch(request)

        const cache = caches.default
        const clave = new Request(`https://${url.hostname}/__cache-paginas/${FORMATO}${url.pathname === '/' ? '/_portada' : url.pathname}`)
        const guardada = await cache.match(clave)
        if (guardada) {
            const edad = (Date.now() - Number(guardada.headers.get('x-cp-guardado'))) / 1000
            if (edad >= 0 && edad < (MAXIMO_POR_RUTA[url.pathname] ?? MAXIMO_S)) {
                const respuesta = entregar(request, guardada.headers, new Uint8Array(await guardada.arrayBuffer()), edad > FRESCO_S ? 'renovando' : 'guardada')
                if (respuesta) {
                    if (edad > FRESCO_S) ctx.waitUntil(renovar(request, url, cache, clave))
                    return respuesta
                }
            }
        }

        // Primera visita: aquí sí se lee el cuerpo, porque hay que entregarlo comprimido y con su propio nonce.
        const origen = await pedir(request, url)
        const cabeceras = paraGuardar(origen)
        if (!cabeceras) return origen
        const bytes = new Uint8Array(await origen.arrayBuffer())
        ctx.waitUntil(cache.put(clave, new Response(bytes.slice(), { headers: cabeceras })))
        return entregar(request, cabeceras, bytes, 'origen') ?? new Response(bytes, { headers: origen.headers })
    },
}

function sirve(request, url, env) {
    if (env.MODO !== 'activo' && !(env.MODO === 'prueba' && env.CLAVE_PRUEBA && request.headers.get(PRUEBA) === env.CLAVE_PRUEBA)) return false
    if (request.method !== 'GET' || url.search !== '' || !RUTA.test(url.pathname)) return false
    if (COOKIE_DE_SESION.test(request.headers.get('cookie') ?? '')) return false
    for (const nombre of request.headers.keys()) if (CABECERA_QUE_CAMBIA_LA_RESPUESTA.test(nombre)) return false
    return true
}

// Petición limpia: lo que se guarda no depende de nada que mande el visitante. La IP sí viaja (Cloudflare copia
// x-real-ip a CF-Connecting-IP en las peticiones a la misma zona): los límites del origen siguen siendo por visitante.
function pedir(request, url) {
    const cabeceras = { accept: 'text/html', 'user-agent': AGENTE }
    const ip = request.headers.get('cf-connecting-ip')
    if (ip) cabeceras['x-real-ip'] = ip
    return fetch(url.origin + url.pathname, { headers: cabeceras, redirect: 'manual' })
}

// Cabeceras con que se guarda la respuesta, o null si no es una página pública normal. No lee el cuerpo.
function paraGuardar(respuesta) {
    if (respuesta.status !== 200) return null
    if (!(respuesta.headers.get('content-type') ?? '').startsWith('text/html')) return null
    if (respuesta.headers.has('set-cookie')) return null
    const cc = respuesta.headers.get('cache-control') ?? ''
    if (/no-store/i.test(cc)) return null
    const nonce = /'nonce-([A-Za-z0-9+/=_-]{16,})'/.exec(respuesta.headers.get('content-security-policy') ?? '')?.[1]
    if (!nonce) return null
    const cabeceras = new Headers()
    for (const [nombre, valor] of respuesta.headers) if (!NO_GUARDAR.has(nombre) && !nombre.startsWith('x-cp-')) cabeceras.set(nombre, valor)
    cabeceras.set('x-cp-guardado', String(Date.now()))
    cabeceras.set('x-cp-nonce', nonce)
    cabeceras.set('x-cp-cache-control', cc)
    cabeceras.set('x-cp-vary', (respuesta.headers.get('vary') ?? '').split(',').map(v => v.trim()).filter(v => v && !/^accept-encoding$/i.test(v)).join(', '))
    cabeceras.set('cache-control', `public, max-age=${MAXIMO_S}`)
    return cabeceras
}

async function renovar(request, url, cache, clave) {
    const origen = await pedir(request, url)
    const cabeceras = paraGuardar(origen)
    if (cabeceras) return cache.put(clave, new Response(origen.body, { headers: cabeceras }))
    await origen.body?.cancel()
    // La página ya no existe o ahora redirige: la copia no debe seguir saliendo. Con otros errores (el origen caído,
    // un 429) se conserva la copia hasta que venza.
    if ([301, 302, 307, 308, 404, 410].includes(origen.status)) return cache.delete(clave)
}

// Escribe un nonce nuevo sobre el guardado, en el cuerpo y en las cabeceras.
function entregar(request, guardadas, bytes, estado) {
    const viejo = guardadas.get('x-cp-nonce')
    if (!viejo || bytes.length > 2_000_000) return null
    const nuevo = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(Math.ceil(viejo.length * 3 / 4))))).replaceAll('=', '').slice(0, viejo.length).padEnd(viejo.length, 'A')
    const codificar = new TextEncoder()
    const antes = codificar.encode(viejo), ahora = codificar.encode(nuevo)
    for (let i = bytes.indexOf(antes[0]); i !== -1; i = bytes.indexOf(antes[0], i + 1)) {
        let j = 1
        while (j < antes.length && bytes[i + j] === antes[j]) j++
        if (j === antes.length) { bytes.set(ahora, i); i += antes.length - 1 }
    }
    const cabeceras = new Headers()
    for (const [nombre, valor] of guardadas) if (!nombre.startsWith('x-cp-') && !NO_ENTREGAR.has(nombre)) cabeceras.set(nombre, valor.replaceAll(viejo, nuevo))
    cabeceras.set('cache-control', guardadas.get('x-cp-cache-control') || 'private, no-cache, no-transform')
    const vary = guardadas.get('x-cp-vary')
    cabeceras.set('vary', vary ? `${vary}, Accept-Encoding` : 'Accept-Encoding')
    cabeceras.set('x-request-id', [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''))
    cabeceras.set('x-cache-paginas', estado)
    // «no-transform» impide que Cloudflare toque el HTML (ver nginx.conf del servidor), y con eso tampoco lo comprime en
    // el borde. Con Content-Encoding puesto, el propio entorno del Worker comprime el cuerpo al enviarlo (gzip, como
    // hace nginx en el origen). Brotli desde aquí se midió y gasta el doble de CPU: 5,5 ms contra 2,8.
    const acepta = request.cf?.clientAcceptEncoding ?? request.headers.get('accept-encoding') ?? ''
    if (/\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(acepta)) cabeceras.set('content-encoding', 'gzip')
    return new Response(bytes, { headers: cabeceras })
}
