/** Tipos de worker.mjs, para importarlo desde las pruebas de la app (tests/e2e/juegos-redireccion-logica.spec.ts). */
declare const worker: { fetch(peticion: Request): Promise<Response> };
export default worker;
