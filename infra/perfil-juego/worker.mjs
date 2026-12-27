// Cuatro en línea en el perfil de GitHub: todas las visitas juegan juntas contra el bot. Atiende solo devnico.cl/gh/*.
//
//   GET /gh/columna/3/oscuro.svg   la columna 3 del tablero (0 a 6)
//   GET /gh/marcador/oscuro.svg    de quién es el turno y cuántas ha ganado cada lado
//   GET /gh/jugar/3                deja una ficha en la columna 3 y vuelve al perfil
//
// Un enlace que cambia algo es peligroso con robots y con navegadores que abren enlaces por adelantado: la ficha cae solo si
// la persona tocó el enlace (Sec-Fetch-User: ?1). No se guarda quién jugó. La partida vive en un Durable Object, así que
// dos toques al mismo tiempo se juegan en orden.
import { buscar, legales, nuevaPartida, resultado, soltar } from '../../APP/NEXT_APP/src/modules/juegos/cuatro/motor.ts'
import { columna, esTema, marcador } from './dibujo.mjs'

const COLUMNAS = 7, PERFIL = 'https://github.com/TeguiHD#your-move'
/** Mira cuatro jugadas y a veces no elige la mejor: se le gana, pero hay que pensar. */
const BOT = { profundidad: 4, margen: 2 }
const IMAGEN = {
    'content-type': 'image/svg+xml; charset=utf-8', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
    // GitHub muestra las imágenes a través de su propia copia: sin esto quedaría el tablero de antes.
    'cache-control': 'no-cache, no-store, must-revalidate, max-age=0', expires: '0',
}
const volver = () => new Response(null, { status: 303, headers: { location: PERFIL, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
const noExiste = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })

export const NUEVO = () => ({ partida: nuevaPartida(0), numero: 1, visitas: 0, bot: 0, empates: 0 })

/** Una jugada de la visita y la respuesta del bot. Con la partida terminada, el toque empieza otra (parte quien no partió antes). */
export function jugar(estado, c, azar = Math.random) {
    let e = estado
    if (resultado(e.partida).fin) {
        const empieza = e.partida.empieza === 0 ? 1 : 0
        e = { ...e, numero: e.numero + 1, partida: nuevaPartida(empieza) }
        if (empieza === 1) e.partida = soltar(e.partida, buscar(e.partida, { ...BOT, azar }))
    }
    if (!legales(e.partida).includes(c)) return e
    let partida = soltar(e.partida, c)
    if (!resultado(partida).fin) partida = soltar(partida, buscar(partida, { ...BOT, azar }))
    const r = resultado(partida)
    return { ...e, partida, visitas: e.visitas + (r.fin && r.ganador === 0 ? 1 : 0), bot: e.bot + (r.fin && r.ganador === 1 ? 1 : 0), empates: e.empates + (r.fin && r.ganador === null ? 1 : 0) }
}

const veces = (n) => (n === 1 ? '1 game' : `${n} games`)
export function dibujar(estado, que, tema, c) {
    const { partida } = estado, r = resultado(partida)
    if (que === 'marcador') {
        const aviso = !r.fin ? 'Your move: pick a column' : r.ganador === 0 ? 'Visitors won. Start a new game' : r.ganador === 1 ? 'The bot won. Start a new game' : 'A draw. Start a new game'
        return marcador({ tema, aviso, cuenta: `Visitors have won ${veces(estado.visitas)}, the bot ${estado.bot}` })
    }
    const fichas = partida.jugadas.flatMap((x, i) => (x === c ? [(partida.empieza + i) % 2] : [])), ultima = partida.jugadas.at(-1) === c ? fichas.length - 1 : null
    return columna({ fichas, c, columnas: COLUMNAS, tema, ultima, linea: r.fin && r.linea ? r.linea.filter(([x]) => x === c).map(([, f]) => f) : [], libre: r.fin || legales(partida).includes(c) })
}

export default {
    async fetch(request, env) {
        if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
        const partes = new URL(request.url).pathname.split('/').slice(2), sala = env.PARTIDA.get(env.PARTIDA.idFromName('perfil'))
        if (partes[0] === 'jugar' && partes.length === 2 && /^[0-6]$/.test(partes[1])) {
            const tocado = request.method === 'GET' && request.headers.get('sec-fetch-user') === '?1' && request.headers.get('sec-fetch-mode') === 'navigate'
            if (tocado && (await env.POR_MINUTO.limit({ key: request.headers.get('cf-connecting-ip') ?? 'sin-ip' })).success) await sala.jugar(Number(partes[1]))
            return volver()
        }
        const [que, a, b] = partes, archivo = que === 'marcador' && partes.length === 2 ? a : que === 'columna' && partes.length === 3 && /^[0-6]$/.test(a) ? b : null
        const tema = archivo?.endsWith('.svg') ? archivo.slice(0, -4) : ''
        if (!esTema(tema)) return noExiste()
        return new Response(request.method === 'HEAD' ? null : await sala.imagen(que, tema, que === 'columna' ? Number(a) : 0), { headers: IMAGEN })
    },
}
