// node --test infra/perfil-juego/worker.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { legales, resultado } from '../../APP/NEXT_APP/src/modules/juegos/cuatro/motor.ts'
import servicio, { NUEVO, dibujar, jugar } from './worker.mjs'

const TOQUE = { 'sec-fetch-user': '?1', 'sec-fetch-mode': 'navigate' }
function montar({ deja = true } = {}) {
    let estado = NUEVO(), jugadas = 0
    const sala = { jugar: async (c) => { jugadas++; estado = jugar(estado, c, () => 0) }, imagen: async (q, t, c) => dibujar(estado, q, t, c) }
    const env = { PARTIDA: { idFromName: (n) => n, get: () => sala }, POR_MINUTO: { limit: async () => ({ success: deja }) } }
    return { pedir: (ruta, headers = {}, method = 'GET') => servicio.fetch(new Request(`https://devnico.cl/gh/${ruta}`, { headers, method }), env), estado: () => estado, jugadas: () => jugadas }
}

test('tocar una columna deja la ficha, responde el bot y vuelve al perfil', async () => {
    const m = montar(), r = await m.pedir('jugar/3', TOQUE)
    assert.equal(r.status, 303); assert.equal(r.headers.get('location'), 'https://github.com/TeguiHD#your-move')
    assert.equal(m.estado().partida.jugadas.length, 2); assert.equal(m.estado().partida.jugadas[0], 3)
})

test('un robot, un enlace abierto por adelantado o quien pasa el tope vuelven sin mover', async () => {
    const m = montar()
    for (const h of [{}, { 'sec-fetch-mode': 'navigate' }, { 'sec-fetch-user': '?1', 'sec-fetch-mode': 'no-cors' }]) assert.equal((await m.pedir('jugar/3', h)).status, 303)
    assert.equal((await m.pedir('jugar/3', TOQUE, 'HEAD')).status, 303); assert.equal(m.jugadas(), 0)
    const lleno = montar({ deja: false }); await lleno.pedir('jugar/3', TOQUE); assert.equal(lleno.jugadas(), 0)
})

test('lo que no existe da 404 y no toca la partida', async () => {
    const m = montar()
    for (const r of ['jugar/7', 'jugar/-1', 'jugar/3/x', 'jugar/', 'columna/3/rosa.svg', 'columna/9/claro.svg', 'columna/3/toString.svg', 'marcador/claro.png', 'marcador/__proto__.svg', '']) assert.equal((await m.pedir(r, TOQUE)).status, 404, r)
    assert.equal((await m.pedir('jugar/3', TOQUE, 'POST')).status, 405); assert.equal(m.jugadas(), 0)
})

test('las imágenes no se guardan en ninguna copia y no traen programas', async () => {
    const m = montar(); await m.pedir('jugar/3', TOQUE)
    for (const r of [...Array.from({ length: 7 }, (_, c) => `columna/${c}/claro.svg`), 'columna/3/oscuro.svg', 'marcador/claro.svg', 'marcador/oscuro.svg']) {
        const x = await m.pedir(r), t = await x.text()
        assert.equal(x.headers.get('content-type'), 'image/svg+xml; charset=utf-8'); assert.match(x.headers.get('cache-control'), /no-store/)
        assert.ok(t.startsWith('<svg ') && t.endsWith('</svg>')); assert.doesNotMatch(t, /undefined|NaN|<script|href/)
    }
})

test('cien partidas: siempre terminan, el marcador cuadra y la siguiente parte con el otro lado', () => {
    let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
    let e = NUEVO(), antes = null
    for (let i = 0; i < 100; i++) {
        let vueltas = 0
        do { const l = resultado(e.partida).fin ? [0, 1, 2, 3, 4, 5, 6] : legales(e.partida); e = jugar(e, l[Math.floor(azar() * l.length)], azar) } while (!resultado(e.partida).fin && ++vueltas < 60)
        assert.ok(resultado(e.partida).fin); assert.equal(e.numero, i + 1); assert.equal(e.visitas + e.bot + e.empates, i + 1)
        if (antes !== null) assert.notEqual(e.partida.empieza, antes)
        antes = e.partida.empieza
        const linea = resultado(e.partida).linea ?? []
        if (linea.length) assert.ok(Array.from({ length: 7 }, (_, c) => dibujar(e, 'columna', 'claro', c)).join('').split('#16a34a').length - 1 >= 4)
    }
})

test('una columna llena no pierde el turno ni cambia nada', () => {
    let e = NUEVO(), i = 0; const azar = () => 0
    while (legales(e.partida).includes(3) && !resultado(e.partida).fin && i++ < 10) e = jugar(e, 3, azar)
    if (!resultado(e.partida).fin) assert.deepEqual(jugar(e, 3, azar), e)
})
