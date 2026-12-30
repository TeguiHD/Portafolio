import { createRequire } from "node:module";

/**
 * Un módulo del servidor tal como está en src (una ruta, una página), con algunas piezas cambiadas: «server-only» no se deja importar fuera de Next,
 * y la base, la sesión o Redis no están en una prueba. `falsos` va por el nombre con que se importan.
 */
export async function cargarServidor<T>(entrada: string, falsos: Record<string, unknown> = {}): Promise<T> {
    const { build } = await import("esbuild"), piezas: Record<string, unknown> = { "server-only": {}, ...falsos }, real = createRequire(import.meta.url);
    const { outputFiles } = await build({
        entryPoints: [entrada], bundle: true, write: false, format: "cjs", platform: "node", packages: "external", jsx: "automatic", tsconfig: "tsconfig.json", logLevel: "error", loader: { ".css": "empty" },
        plugins: [{ name: "falsos", setup: (b) => { b.onResolve({ filter: /./ }, ({ path }) => (Object.hasOwn(piezas, path) ? { path: `falso:${path}`, external: true } : undefined)); } }],
    });
    const modulo = { exports: {} };
    new Function("require", "module", "exports", outputFiles[0]!.text)((n: string) => (n.startsWith("falso:") ? piezas[n.slice(6)] : real(n)), modulo, modulo.exports);
    return modulo.exports as T;
}

/** Los contadores de src/lib/redis.ts en memoria. Con `caido`, la conexión no contesta nunca: quien pregunte sin mirar antes se queda esperando. */
export function redisFalso() {
    const cuentas = new Map<string, number>(), estado = { caido: false };
    const checkRateLimit = async (quien: string, tope: number, segundos = 60) => {
        if (estado.caido) return new Promise<never>(() => undefined);
        const n = (cuentas.get(quien) ?? 0) + 1; cuentas.set(quien, n);
        return { allowed: n <= tope, remaining: Math.max(0, tope - n), resetIn: segundos };
    };
    return { cuentas, estado, modulo: { checkRateLimit, isRedisAvailable: async () => !estado.caido } };
}
