// Las imágenes del tablero: una por columna, para que cada una sea un enlace, y una con el marcador.
// GitHub las muestra como imagen: sin letra propia, sin programas y con los colores escritos en cada una.
const TEMAS = {
    claro: { tabla: '#1d4ed8', hueco: '#ffffff', visita: '#f59e0b', bot: '#0f172a', ojo: '#5eead4', gana: '#16a34a', texto: '#1f2328', suave: '#59636e' },
    oscuro: { tabla: '#1e3a8a', hueco: '#0d1117', visita: '#ffc65c', bot: '#5eead4', ojo: '#0f172a', gana: '#ffffff', texto: '#f0f6fc', suave: '#9198a1' },
}
export const esTema = (t) => Object.hasOwn(TEMAS, t)
const LADO = 44, FILAS = 6, FLECHA = 26

/** `fichas`: las de la columna de abajo hacia arriba (0 visita, 1 bot). `ultima` y `linea`: filas que se destacan. */
export function columna({ fichas, c, columnas, tema, ultima = null, linea = [], libre = true }) {
    const t = TEMAS[tema], alto = FLECHA + FILAS * LADO + 6, r = 17, x = LADO / 2
    const y = (f) => FLECHA + 3 + (FILAS - 1 - f) * LADO + LADO / 2
    // Las esquinas redondas solo en la primera y la última: entre columnas la tabla sigue de largo.
    const izq = c === 0 ? 10 : 0, der = c === columnas - 1 ? 10 : 0, a = FLECHA, b = alto
    // Los bordes que se tocan con otra columna van sin suavizar: si no, queda una raya entre las imágenes.
    const junta = `<path d="M${c === 0 ? LADO / 2 : 0} ${a}H${c === columnas - 1 ? LADO / 2 : LADO}V${b}H${c === 0 ? LADO / 2 : 0}Z" fill="${t.tabla}" shape-rendering="crispEdges"/>`
    const tabla = `M${izq} ${a}H${LADO - der}${der ? `Q${LADO} ${a} ${LADO} ${a + der}V${b - der}Q${LADO} ${b} ${LADO - der} ${b}` : `V${b}`}H${izq}${izq ? `Q0 ${b} 0 ${b - izq}V${a + izq}Q0 ${a} ${izq} ${a}` : `V${a}`}Z`
    const casillas = Array.from({ length: FILAS }, (_, f) => {
        const ficha = fichas[f], destaca = linea.includes(f)
        if (ficha === undefined) return `<circle cx="${x}" cy="${y(f)}" r="${r}" fill="${t.hueco}"/>`
        const color = ficha ? t.bot : t.visita
        // El bot lleva un ojo: las fichas no se distinguen solo por el color.
        return `<circle cx="${x}" cy="${y(f)}" r="${r}" fill="${color}"/>${ficha ? `<circle cx="${x}" cy="${y(f)}" r="5.5" fill="${t.ojo}"/>` : ''}${destaca || ultima === f ? `<circle cx="${x}" cy="${y(f)}" r="${r + 1}" fill="none" stroke="${destaca ? t.gana : t.hueco}" stroke-width="${destaca ? 4 : 2.5}"/>` : ''}`
    }).join('')
    const flecha = libre ? `<path d="M${x - 7} 9h14l-7 9z" fill="${t.visita}" stroke="${t.visita}" stroke-width="2" stroke-linejoin="round"/>` : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${alto}" viewBox="0 0 ${LADO} ${alto}">${flecha}${junta}<path d="${tabla}" fill="${t.tabla}"/>${casillas}</svg>`
}

/** Dos líneas: qué pasa en la partida y cuántas ha ganado cada lado. */
export function marcador({ tema, aviso, cuenta }) {
    const t = TEMAS[tema], letra = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif" text-anchor="middle"`
    return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="52" viewBox="0 0 320 52" role="img" aria-label="${aviso} ${cuenta}"><text x="160" y="20" ${letra} font-size="17" font-weight="600" fill="${t.texto}">${aviso}</text><text x="160" y="43" ${letra} font-size="14" fill="${t.suave}">${cuenta}</text></svg>`
}
