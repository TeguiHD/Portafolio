#!/usr/bin/env node
// Baja todas las páginas del mapa del sitio y las publica como archivos del Worker «espejo».
//   node infra/espejo/publicar.mjs            baja, revisa y publica (después de cada despliegue; lo llama desplegar.sh)
//   node infra/espejo/publicar.mjs --probar   baja y revisa, sin publicar
// La llave se lee de ~/.config/cloudflare/{token,account_id} y nunca se imprime. Si algo falla queda la copia anterior.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { gzipSync } from 'node:zlib'
import { claveEspejo, paraGuardar } from '../cache-paginas/worker.mjs'

const SITIO = 'https://devnico.cl', NOMBRE = 'espejo', A_LA_VEZ = 5
// «x-nextjs-…» hace que cache-paginas pida la página al sitio en vez de entregar su copia.
const CABECERAS = { accept: 'text/html,*/*', 'user-agent': 'Mozilla/5.0 (compatible; cache-paginas; +https://devnico.cl)', 'x-nextjs-espejo': '1' }
const TEXTOS = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/novedades.xml']

const pedir = async (ruta) => {
    for (let i = 0; ; i++) {
        try { const r = await fetch(SITIO + ruta, { headers: CABECERAS, redirect: 'manual', signal: AbortSignal.timeout(20_000) }); if (r.status === 200 || i === 2) return r } catch (e) { if (i === 2) throw e }
        await new Promise((s) => setTimeout(s, 1500 * (i + 1)))
    }
}
const mapa = await (await pedir('/sitemap.xml')).text()
const rutas = [...new Set([...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)), '/escritorio']
const archivos = new Map(), fallas = []; let bruto = 0
async function copiar(ruta) {
    const r = await pedir(ruta), texto = TEXTOS.includes(ruta)
    if (r.headers.get('x-cache-paginas')) return fallas.push(`${ruta}: llegó una copia, no la página`)
    const cabeceras = texto && r.status === 200 ? new Headers({ 'content-type': r.headers.get('content-type'), 'cache-control': 'public, max-age=300' }) : paraGuardar(r)
    if (!cabeceras) return fallas.push(`${ruta}: ${r.status}, no se puede copiar`)
    const cuerpo = Buffer.from(await r.arrayBuffer())
    if (!texto && !cuerpo.includes('</html>')) return fallas.push(`${ruta}: llegó cortada`)
    bruto += cuerpo.length
    archivos.set(claveEspejo(ruta), gzipSync(Buffer.concat([Buffer.from(JSON.stringify([...cabeceras]) + '\n'), cuerpo]), { level: 9 }))
}
const cola = [...rutas, ...TEXTOS]
await Promise.all(Array.from({ length: A_LA_VEZ }, async () => { for (let r; (r = cola.shift()); ) await copiar(r).catch((e) => fallas.push(`${r}: ${e.message}`)) }))
// El sitio frena los pedidos muy seguidos (429). Lo que faltó se vuelve a pedir con calma, de a una.
const faltan = [...rutas, ...TEXTOS].filter((r) => !archivos.has(claveEspejo(r)))
if (faltan.length && faltan.length < 60) {
    fallas.length = 0; await new Promise((s) => setTimeout(s, 15_000))
    for (const r of faltan) { await copiar(r).catch((e) => fallas.push(`${r}: ${e.message}`)); await new Promise((s) => setTimeout(s, 400)) }
}
const pesa = [...archivos.values()].reduce((t, b) => t + b.length, 0)
console.log(`${archivos.size} páginas copiadas, ${(bruto / 1e6).toFixed(0)} MB que quedan en ${(pesa / 1e6).toFixed(1)} MB`)
for (const f of fallas.slice(0, 12)) console.log('  ', f)
if (fallas.length > rutas.length * 0.02 || !archivos.has(claveEspejo('/')) || !archivos.has('/__espejo/robots.txt')) { console.error('Faltan demasiadas: no se publica nada.'); process.exit(1) }
if (process.argv.includes('--probar')) process.exit(0)

const CF = `${homedir()}/.config/cloudflare`, llave = readFileSync(`${CF}/token`, 'utf8').trim()
const API = `https://api.cloudflare.com/client/v4/accounts/${readFileSync(`${CF}/account_id`, 'utf8').trim()}/workers`
const cf = async (ruta, init, con = llave) => {
    const r = await fetch(API + ruta, { ...init, headers: { ...init.headers, authorization: `Bearer ${con}` } }), d = await r.json().catch(() => ({}))
    if (!r.ok || d.success === false) throw new Error(`Cloudflare respondió ${r.status}: ${d.errors?.map((e) => e.message).join('; ') ?? 'sin detalle'}`)
    return d.result
}
const json = { 'content-type': 'application/json' }, porHuella = new Map(), manifiesto = {}
for (const [ruta, b] of archivos) { const hash = createHash('sha256').update(b).digest('hex').slice(0, 32); porHuella.set(hash, b); manifiesto[ruta] = { hash, size: b.length } }
const sesion = await cf(`/scripts/${NOMBRE}/assets-upload-session`, { method: 'POST', headers: json, body: JSON.stringify({ manifest: manifiesto }) })
let recibo = sesion.buckets?.length ? null : sesion.jwt
for (const grupo of sesion.buckets ?? []) {
    const f = new FormData(); for (const h of grupo) f.append(h, new File([porHuella.get(h).toString('base64')], h, { type: 'application/octet-stream' }), h)
    recibo = (await cf('/assets/upload?base64=true', { method: 'POST', body: f }, sesion.jwt))?.jwt ?? recibo
}
if (!recibo) throw new Error('Cloudflare no confirmó los archivos')
const f = new FormData()
f.append('metadata', JSON.stringify({ main_module: 'worker.mjs', compatibility_date: '2026-11-01', assets: { jwt: recibo, config: { html_handling: 'none', not_found_handling: 'none' } } }))
f.append('worker.mjs', new File([readFileSync(new URL('./worker.mjs', import.meta.url))], 'worker.mjs', { type: 'application/javascript+module' }), 'worker.mjs')
await cf(`/scripts/${NOMBRE}`, { method: 'PUT', body: f })
// Sin dirección pública: solo se llega por el enlace entre Workers.
await cf(`/scripts/${NOMBRE}/subdomain`, { method: 'POST', headers: json, body: JSON.stringify({ enabled: false, previews_enabled: false }) })
console.log('Copia publicada.')
