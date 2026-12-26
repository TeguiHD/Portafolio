/** Tipos de worker.mjs, para importarlo desde las pruebas de la app (tests/e2e/ia-lapiz-worker-logica.spec.ts). */
export declare const MODELO: string;
export declare const MAX_BYTES: number;
export declare function limpiarLectura(t: unknown): string;
export declare function pngValido(b: Uint8Array): boolean;
declare const worker: { fetch(peticion: Request, env: unknown): Promise<Response> };
export default worker;
export declare function origen(ip: string | null): string;
