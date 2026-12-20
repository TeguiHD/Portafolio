export type Tema = 'oscuro' | 'claro'
export type Temporada = null | 'navidad' | 'anio-nuevo' | 'san-valentin' | 'pascua' | 'fiestas-patrias' | 'halloween'
export type Servicio = 0 | 1 | 2
export type Fase = 'solida' | 'estallando' | 'figura' | 'volviendo'

export interface Ambiente {
  noche: boolean
  tema: Tema
  temporada: Temporada
}
export interface Opciones extends Ambiente {
  ancho: number
  alto: number
  dpr: number
  modesto: boolean
  alPerder: () => void
}
/** Puntos en píxeles CSS desde el centro, con Y hacia abajo. */
export interface Silueta {
  x: Float32Array
  y: Float32Array
  /** Un valor distinto de cero pide el color de acento. */
  marca: Uint8Array
  n: number
}
export interface Estallido {
  /** Impacto en píxeles CSS desde la esquina superior izquierda. */
  x: number
  y: number
  destino: Silueta
}
export interface Zona {
  servicio: Servicio
  /** Contorno convexo en pares x, y desde arriba a la izquierda, en píxeles CSS. */
  puntos: number[]
}
export interface Medidas {
  triangulos: number
  particulas: number
  llamadas: number
  msConstruir: number
  msHornear: number
}
export interface Esquina {
  pintar(): void
  /** Tiempo absoluto en ms. Devuelve la espera sugerida o false para parar. */
  cuadro(ms: number): 16 | 50 | false
  /** Desplazamiento desde el último evento, en píxeles CSS. */
  orbitar(dx: number, dy: number): void
  /**
   * Deja la vista fija (giro desde el frente y altura, en radianes) en torno a un punto de la maqueta, con `ancho`
   * metros a lo ancho del lienzo. Al cambiar la proporción del lienzo hay que volver a pedirla.
   */
  encuadrar(giro: number, alto: number, centro: readonly [number, number, number], ancho: number): void
  /** Termina el arrastre y vuelve a la vista inicial. */
  soltar(): void
  /** Inclinación suave entre −1 y 1 por eje. El centro es (0, 0). */
  mirar(nx: number, ny: number): void
  /** Local visible en píxeles CSS desde arriba a la izquierda, o −1. */
  tocado(x: number, y: number): -1 | Servicio
  /** Eleva un local o baja todos con −1. */
  senalar(k: -1 | Servicio): void
  /** Devuelve false si está en pausa, en vuelo o sin destino. */
  estallar(op: Estallido): boolean
  /** Adelanta la vuelta desde la posición actual. */
  recomponer(): void
  fase(): Fase
  seleccionar(k: -1 | Servicio): void
  /** En pausa queda el giro manual, sin inercia ni estallido. */
  animar(si: boolean): void
  dimensionar(ancho: number, alto: number, dpr: number): void
  cambiar(ambiente: Partial<Ambiente>): void
  /** Vista en reposo, con separación en píxeles CSS. */
  silueta(paso: number): Silueta
  /** Contornos en la pose actual. En solapes, usar tocado. */
  zonas(): Zona[]
  medidas(): Medidas
  destruir(): void
}

// También compila con lib.webworker, donde solo se declara OffscreenCanvas.
type Lienzo = OffscreenCanvas | (typeof globalThis extends {
  HTMLCanvasElement: { prototype: infer Canvas }
} ? Canvas : never)

export function crearEsquina(lienzo: Lienzo, op: Opciones): Esquina
