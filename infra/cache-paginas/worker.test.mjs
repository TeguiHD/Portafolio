// Pruebas del Worker con un origen y una caché simulados:  node --test infra/cache-paginas/
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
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

test('los juegos, la IA y el taller 3D se guardan; sus imágenes, una sala por enlace y la investigación no', async () => {
    for (const ruta of ['/juegos', '/juegos/comuna', '/ia', '/ia/voz', '/3d']) {
        assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), 'origen', ruta)
        assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), 'guardada', ruta)
    }
    const n = guardado.size
    for (const ruta of ['/juegos/la-feria.avif', '/juegos/pichanga?sala=abc', '/investigacion', '/3d/esquina.glb', '/iax']) assert.equal((await pedir(ruta)).headers.get('x-cache-paginas'), null, ruta)
    assert.equal(guardado.size, n)
})
