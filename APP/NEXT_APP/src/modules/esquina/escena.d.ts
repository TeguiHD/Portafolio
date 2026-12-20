export type Tema = 'oscuro' | 'claro'
export type Temporada = null | 'navidad' | 'anio-nuevo' | 'san-valentin' | 'pascua' | 'fiestas-patrias' | 'halloween'
export type Servicio = 0 | 1 | 2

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
export interface Silueta {
  x: Float32Array
  y: Float32Array
  marca: Uint8Array
  n: number
}
export interface Zona {
  servicio: Servicio
  /** Pares x, y en píxeles CSS desde la esquina superior izquierda. */
  puntos: number[]
}
export interface Medidas {
  triangulos: number
  llamadas: number
  msConstruir: number
  msHornear: number
}
export interface Esquina {
  pintar(): void
  /** Recibe el tiempo absoluto en ms de requestAnimationFrame. */
  cuadro(ms: number): boolean
  seleccionar(k: -1 | Servicio): void
  /** Al pausar, la selección se resuelve de inmediato. */
  animar(si: boolean): void
  dimensionar(ancho: number, alto: number, dpr: number): void
  cambiar(ambiente: Partial<Ambiente>): void
  /** La separación y las coordenadas respecto al centro están en píxeles CSS. */
  silueta(paso: number): Silueta
  zonas(): Zona[]
  medidas(): Medidas
  destruir(): void
}

// También compila con lib.webworker, donde solo se declara OffscreenCanvas.
type Lienzo = OffscreenCanvas | (typeof globalThis extends {
  HTMLCanvasElement: { prototype: infer Canvas }
} ? Canvas : never)

export function crearEsquina(lienzo: Lienzo, op: Opciones): Esquina
