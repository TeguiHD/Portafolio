// Pruebas del Worker con un origen y una caché simulados:  node --test infra/cache-paginas/
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import worker from './worker.mjs'

const N0 = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+/'
let guardado, alOrigen, respuestaOrigen, pendientes, ahora
const pagina = (nonce = N0, extra = {}, antes = '') => new Response(`<html>${antes}<script nonce="${nonce}">1</script><p>hola</p><script nonce="${nonce}">2</script></html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-cache, no-transform',
        'content-security-policy': `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`, link: `</a.woff2>; rel=preload; nonce="${nonce}"`,
        vary: 'rsc, Accept-Encoding', 'x-frame-options': 'DENY', 'x-request-id': 'del-origen', ...extra } })
const ctx = { passThroughOnException() {}, waitUntil(p) { pendientes.push(p) } }
const pedir = async (ruta, cabeceras = {}, env = { MODO: 'activo' }, init = {}) => {
    const r = await worker.fetch(new Request('https://devnico.cl' + ruta, { headers: cabeceras, ...init }), env, ctx)
    await Promise.all(pendientes.splice(0))
    return r
}
const nonceDe = r => /'nonce-([^']+)'/.exec(r.headers.get('content-security-policy'))[1]

beforeEach(() => {
    guardado = new Map(); alOrigen = []; pendientes = []; ahora = 1_800_000_000_000
    respuestaOrigen = () => pagina()
    Date.now = () => ahora
    globalThis.caches = { default: {
        async match(k) { const g = guardado.get(k.url); return g && new Response(g.cuerpo, { headers: g.cabeceras }) },
        async put(k, r) { guardado.set(k.url, { cuerpo: Buffer.from(await r.arrayBuffer()), cabeceras: [...r.headers] }) },
        async delete(k) { return guardado.delete(k.url) },
    } }
    globalThis.fetch = async (entrada, init) => { alOrigen.push({ entrada, init }); return respuestaOrigen() }
})

test('la primera visita va al origen con una petición limpia y queda una copia', async () => {
    const r = await pedir('/blog', { cookie: 'tema=oscuro', 'user-agent': 'x', 'x-forwarded-host': 'malo.example', 'x-real-ip': '6.6.6.6', 'cf-connecting-ip': '203.0.113.7' })
    assert.equal(r.headers.get('x-cache-paginas'), 'origen')
    assert.equal(alOrigen[0].entrada, 'https://devnico.cl/blog')
    assert.deepEqual(alOrigen[0].init.headers, { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (compatible; cache-paginas; +https://devnico.cl)', 'x-real-ip': '203.0.113.7' })
    assert.equal(guardado.size, 1)
    assert.ok([...guardado.values()][0].cuerpo.toString().includes(N0))
})

test('cada visita recibe su propio nonce, nunca el guardado, y las siguientes no tocan el origen', async () => {
    const primera = await pedir('/blog'); const a = await pedir('/blog'); const b = await pedir('/blog')
    assert.equal(a.headers.get('x-cache-paginas'), 'guardada')
    assert.equal(alOrigen.length, 1)
    assert.equal(new Set([N0, nonceDe(primera), nonceDe(a), nonceDe(b)]).size, 4)
    for (const r of [primera, a, b]) {
        const n = nonceDe(r), html = await r.text()
        assert.equal(html.split(`nonce="${n}"`).length, 3)
        assert.ok(!html.includes(N0))
        assert.ok(r.headers.get('link').includes(n) && !r.headers.get('link').includes(N0))
        assert.equal(r.headers.get('cache-control'), 'private, no-cache, no-transform')
        assert.equal(r.headers.get('vary'), 'rsc, Accept-Encoding')
        assert.equal(r.headers.get('x-frame-options'), 'DENY')
        assert.notEqual(r.headers.get('x-request-id'), 'del-origen')
        assert.equal([...r.headers.keys()].filter(k => k.startsWith('x-cp-')).length, 0)
    }
})

test('pide gzip al entorno solo si el visitante lo acepta, y el cuerpo va completo aunque haya acentos antes del nonce', async () => {
    respuestaOrigen = () => pagina(N0, {}, '<p>ñandú — acentos antes del nonce</p>')
    await pedir('/')
    for (const [acepta, tipo] of [['gzip, deflate, br, zstd', 'gzip'], ['br, gzip;q=0.8', 'gzip'], ['gzip;q=0, br', null], ['br', null], ['identity', null]]) {
        const r = await pedir('/', { 'accept-encoding': acepta })
        assert.equal(r.headers.get('content-encoding'), tipo, acepta)
        const html = await r.text()
        assert.ok(html.includes(`nonce="${nonceDe(r)}"`) && html.includes('ñandú — acentos') && html.endsWith('</html>') && !html.includes(N0), acepta)
    }
})

test('pasan al origen sin tocar: sesión, cabeceras de Next, parámetros, otros métodos y rutas privadas', async () => {
    const casos = [['/blog', { cookie: 'a=1; __Secure-authjs.session-token=x' }], ['/blog', { rsc: '1' }], ['/blog', { 'next-router-prefetch': '1' }],
        ['/blog', { range: 'bytes=0-9' }], ['/blog?pagina=2', {}], ['/admin', {}], ['/api/health', {}], ['/cotizacion/x', {}], ['/blog/', {}],
        ['/Blog', {}], ['/blog/a.css', {}], ['/blog/%2e%2e/admin', {}],
        // La zona privada del amigo secreto: cada respuesta es de una persona.
        ['/amigo-secreto', {}], ['/amigo-secreto/entrar', {}], ['/amigo-secreto/abc2345678', {}]]
    for (const [ruta, cabeceras] of casos) {
        const r = await pedir(ruta, cabeceras)
        assert.equal(r.headers.get('x-cache-paginas'), null, ruta + JSON.stringify(cabeceras))
        assert.ok(alOrigen.at(-1).entrada instanceof Request, ruta)
    }
    await pedir('/contacto', {}, { MODO: 'activo' }, { method: 'POST', body: 'x' })
    assert.ok(alOrigen.at(-1).entrada instanceof Request)
    assert.equal(guardado.size, 0)
})

test('no se guarda lo que no es una página pública normal', async () => {
    for (const hacer of [() => pagina(N0, { 'set-cookie': 'a=1' }), () => pagina(N0, { 'cache-control': 'no-store' }),
        () => new Response('no', { status: 404, headers: { 'content-type': 'text/html' } }), () => new Response(null, { status: 308, headers: { location: '/x' } }),
        () => new Response('{}', { headers: { 'content-type': 'application/json' } }), () => new Response('<p>', { headers: { 'content-type': 'text/html' } })]) {
        respuestaOrigen = hacer
        const r = await pedir('/sobre-mi')
        assert.equal(r.headers.get('x-cache-paginas'), null)
    }
    assert.equal(guardado.size, 0)
})

test('pasado un minuto se entrega la copia y se renueva por detrás; pasada la vigencia se pide de nuevo', async () => {
    await pedir('/herramientas/qr')
    ahora += 61_000; respuestaOrigen = () => pagina('BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB')
    const r = await pedir('/herramientas/qr')
    assert.equal(r.headers.get('x-cache-paginas'), 'renovando')
    assert.equal(alOrigen.length, 2)
    assert.ok([...guardado.values()][0].cuerpo.toString().includes('BBBB'))
    ahora += 25 * 3600_000
    assert.equal((await pedir('/herramientas/qr')).headers.get('x-cache-paginas'), 'origen')
    ahora += 3601_000 // la portada vence en una hora
    await pedir('/'); ahora += 3601_000
    assert.equal((await pedir('/')).headers.get('x-cache-paginas'), 'origen')
})

test('si al renovar la página ya no existe se borra la copia; si el origen falla se conserva', async () => {
    await pedir('/blog/nota'); ahora += 61_000
    respuestaOrigen = () => new Response('caído', { status: 502 })
    await pedir('/blog/nota'); assert.equal(guardado.size, 1)
    respuestaOrigen = () => new Response('no', { status: 404, headers: { 'content-type': 'text/html' } })
    await pedir('/blog/nota'); assert.equal(guardado.size, 0)
})

test('en modo prueba solo actúa con la clave; apagado no actúa nunca', async () => {
    const env = { MODO: 'prueba', CLAVE_PRUEBA: 'secreta' }
    assert.equal((await pedir('/blog', {}, env)).headers.get('x-cache-paginas'), null)
    assert.equal((await pedir('/blog', { 'x-cache-paginas-prueba': 'otra' }, env)).headers.get('x-cache-paginas'), null)
    assert.equal((await pedir('/blog', { 'x-cache-paginas-prueba': 'secreta' }, env)).headers.get('x-cache-paginas'), 'origen')
    assert.equal((await pedir('/blog', { 'x-cache-paginas-prueba': 'secreta' }, { MODO: 'apagado', CLAVE_PRUEBA: 'secreta' })).headers.get('x-cache-paginas'), null)
    assert.equal((await pedir('/blog', { 'x-cache-paginas-prueba': '' }, { MODO: 'prueba' })).headers.get('x-cache-paginas'), null)
})

test('la página de crear un amigo secreto es igual para todos y sí se guarda', async () => {
    const r = await pedir('/herramientas/amigo-secreto')
    assert.notEqual(r.headers.get('x-cache-paginas'), null)
    assert.equal(guardado.size, 1)
})

test('los juegos, la IA y el taller 3D se guardan; sus imágenes y una sala por enlace no', async () => {
    for (const ruta of ['/juegos', '/juegos/comuna', '/ia', '/ia/voz', '/3d']) {
        assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), 'origen', ruta)
        assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), 'guardada', ruta)
    }
    const n = guardado.size
    for (const ruta of ['/juegos/la-feria.avif', '/juegos/pichanga?sala=abc', '/3d/esquina.glb', '/iax']) assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), null, ruta)
    assert.equal(guardado.size, n)
})

// ——— Con el origen caído ———
const copia = ruta => new Response(gzipSync(JSON.stringify([['content-type', 'text/html; charset=utf-8'], ['content-security-policy', `script-src 'nonce-${N0}'`], ['x-cp-nonce', N0], ['x-cp-cache-control', 'private, no-cache, no-transform'], ['x-cp-vary', 'rsc']]) + `\n<html><script nonce="${N0}">1</script><p>copia de ${ruta}, ñandú</p></html>`))
const conEspejo = (rutas, vistas = []) => ({ MODO: 'activo', ESPEJO: { async fetch(u) { const ruta = decodeURIComponent(new URL(u).pathname); vistas.push(ruta); const hay = rutas.find(r => ruta === `/__espejo${r}`); return hay ? copia(hay) : new Response('no', { status: 404 }) } } })
const caido = (estado = 530) => () => new Response('error code: 1033', { status: estado })

test('con el origen caído se entrega la copia de respaldo, con su propio nonce y como 200', async () => {
    for (const estado of [502, 504, 521, 530]) {
        guardado.clear(); respuestaOrigen = caido(estado)
        const r = await pedir('/blog', {}, conEspejo(['/blog'])), html = await r.text(), n = nonceDe(r)
        assert.equal(r.status, 200); assert.equal(r.headers.get('x-cache-paginas'), 'espejo'); assert.ok(html.includes('copia de /blog, ñandú')); assert.ok(html.includes(`nonce="${n}"`) && !html.includes(N0))
        assert.equal(guardado.size, 0, 'la copia de respaldo no se guarda como si fuera del origen')
    }
    respuestaOrigen = () => { throw new Error('sin conexión') }
    assert.equal((await pedir('/', {}, conEspejo(['/_portada']))).headers.get('x-cache-paginas'), 'espejo')
})

test('también cubre lo que no pasa por la caché: un enlace de Facebook, una sesión, la investigación, robots y el mapa del sitio', async () => {
    respuestaOrigen = caido()
    assert.equal((await pedir('/blog?fbclid=x', { accept: 'text/html' }, conEspejo(['/blog']))).status, 200)
    assert.equal((await pedir('/blog', { cookie: '__Secure-authjs.session-token=1' }, conEspejo(['/blog']))).status, 200)
    assert.equal((await pedir('/investigacion/veneno', {}, conEspejo(['/investigacion/veneno']))).status, 200)
    const robots = await pedir('/robots.txt', {}, { MODO: 'activo', ESPEJO: { fetch: async () => new Response(gzipSync(JSON.stringify([['content-type', 'text/plain; charset=utf-8']]) + '\nUser-agent: *\nAllow: /')) } })
    assert.equal(robots.status, 200); assert.equal(await robots.text(), 'User-agent: *\nAllow: /'); assert.match(robots.headers.get('content-type'), /^text\/plain/)
})

test('las páginas de emergencia tienen copia de respaldo y nunca salen de la caché', async () => {
    for (const ruta of ['/emergencia', '/emergencia/kit']) {
        guardado.clear(); respuestaOrigen = caido(); const r = await pedir(ruta, {}, conEspejo([ruta])); assert.equal(r.status, 200, ruta); assert.equal(r.headers.get('x-cache-paginas'), 'espejo')
        respuestaOrigen = () => pagina(); assert.equal((await pedir(ruta, {}, conEspejo([ruta]))).headers.get('x-cache-paginas'), null, 'con el sitio arriba, sale la del sitio'); assert.equal(guardado.size, 0)
    }
    respuestaOrigen = caido(); assert.equal((await pedir('/emergencia/kit.js', {}, conEspejo(['/emergencia/kit.js']))).status, 530, 'el programa no está en la copia: la página se lee igual sin él')
})

test('la copia no tapa nada más: un 404, un 429 o un 500 del sitio, un POST, un dato de Next o el panel salen tal cual', async () => {
    const vistas = [], env = conEspejo(['/blog', '/admin'], vistas)
    for (const e of [404, 429, 500, 503]) { guardado.clear(); respuestaOrigen = caido(e); assert.equal((await pedir('/blog', {}, env)).status, e) }
    respuestaOrigen = caido()
    assert.equal((await pedir('/blog', {}, env, { method: 'POST' })).status, 530)
    assert.equal((await pedir('/blog?_rsc=1', { rsc: '1' }, env)).status, 530)
    assert.equal((await pedir('/admin', {}, env)).status, 530)
    assert.deepEqual(vistas, [])
    assert.equal((await pedir('/blog/otra', {}, env)).status, 530, 'sin copia, el error del origen')
    assert.equal((await pedir('/blog', {}, { MODO: 'activo' })).status, 530, 'sin espejo conectado, como antes')
})

test('una copia vencida con el origen caído no deja a nadie sin página', async () => {
    await pedir('/blog'); ahora += 25 * 3600 * 1000; respuestaOrigen = caido()
    assert.equal((await pedir('/blog', {}, conEspejo(['/blog']))).headers.get('x-cache-paginas'), 'espejo')
})

test('la caída se puede simular solo con la clave de prueba', async () => {
    respuestaOrigen = () => pagina()
    const env = { ...conEspejo(['/blog']), CLAVE_PRUEBA: 'k1' }, caida = { 'x-cache-paginas-caida': '1' }
    assert.equal((await pedir('/blog', { ...caida, 'x-cache-paginas-prueba': 'k1' }, env)).headers.get('x-cache-paginas'), 'espejo')
    assert.equal((await pedir('/contacto', { ...caida, 'x-cache-paginas-prueba': 'k1' }, env)).status, 530, 'sin copia se ve el error')
    for (const c of [caida, { ...caida, 'x-cache-paginas-prueba': 'otra' }]) { guardado.clear(); assert.equal((await pedir('/blog', c, env)).headers.get('x-cache-paginas'), 'origen') }
    guardado.clear(); assert.equal((await pedir('/blog', { ...caida, 'x-cache-paginas-prueba': 'undefined' }, conEspejo(['/blog']))).headers.get('x-cache-paginas'), 'origen', 'sin clave puesta no hay simulación')
})

test('la investigación y las páginas en inglés se guardan; «señales», que cambia con su clave, no pasa por la caché', async () => {
    guardado.clear(); respuestaOrigen = () => pagina()
    for (const r of ['/investigacion', '/investigacion/veneno', '/investigacion/hmi/planta', '/en/poisoning', '/en', '/en/incidents', '/fallas', '/decisiones']) assert.equal((await pedir(r)).headers.get('x-cache-paginas'), 'origen', r)
    for (const r of ['/investigacion/senales', '/investigacion/senales/x']) assert.equal((await pedir(r, { cookie: 'llave=1' })).headers.get('x-cache-paginas'), null, r)
    respuestaOrigen = caido()
    assert.equal((await pedir('/novedades.xml', {}, conEspejo(['/novedades.xml']))).status, 200)
})
