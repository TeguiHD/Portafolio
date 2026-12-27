// La partida guardada. Aparte de worker.mjs porque «cloudflare:workers» no existe en Node, donde corren las pruebas.
import { DurableObject } from 'cloudflare:workers'
import servicio, { NUEVO, dibujar, jugar } from './worker.mjs'

export class Partida extends DurableObject {
    #estado = null
    async #leer() { return (this.#estado ??= (await this.ctx.storage.get('estado')) ?? NUEVO()) }
    async jugar(c) { this.#estado = jugar(await this.#leer(), c); await this.ctx.storage.put('estado', this.#estado) }
    async imagen(que, tema, c) { return dibujar(await this.#leer(), que, tema, c) }
}
export default servicio
