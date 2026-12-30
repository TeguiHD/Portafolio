/** Tipos de worker.mjs, para importarlo desde las pruebas de la app (tests/e2e/ia-lapiz-worker-logica.spec.ts). */
export declare const MODELO: string;
export declare const MAX_BYTES: number;
export declare const POR_DIA: { casa: number; todas: number };
interface Almacen { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<void>; setAlarm(t: number): Promise<void>; deleteAll(): Promise<void> }
export declare class Cupo {
    constructor(ctx: { storage: Almacen; blockConcurrencyWhile(f: () => Promise<void>): Promise<void> });
    fetch(peticion: Request): Promise<Response>;
    alarm(): Promise<void>;
}
export declare function limpiarLectura(t: unknown): string;
export declare function pngValido(b: Uint8Array): boolean;
declare const worker: { fetch(peticion: Request, env: unknown): Promise<Response> };
export default worker;
export declare function origen(ip: string | null): string;
