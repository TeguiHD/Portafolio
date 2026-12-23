import { esConfigModeloIA } from "./ia-rutas";

/** Lo que piden los rastreadores de vulnerabilidades y este sitio nunca publica. Quien lo pide queda anotado como atacante. */
const TRAMPAS = [
    /\/(backup|dump|export|db|database)\/?$/i,
    /\/\.env/i,
    /\/(config|settings)\.json$/i,
    /\.(php|asp|aspx|jsp)$/i,
    /\/php(my)?admin/i,
    /\/wp-(admin|login|content|includes)/i,
    /\/(actuator|swagger|console)/i,
    /\/\.(git|svn|hg)/i,
    /\/(cgi-bin|scripts|shell)/i,
    /\/(passwd|shadow|\.ssh)/i,
    /\/(aws|secrets)\/?$/i,  // Note: 'credentials' removed - conflicts with NextAuth /api/auth/callback/credentials
    /\/admin\/(backup|config|debug)/i,
];

/** Rutas propias que calzan con una trampa. Sin esto, exportar las finanzas daba 404 y anotaba como atacante a quien administra. */
const PROPIAS = new Set(["/api/finance/export"]);

export function esRutaTrampa(ruta: string): boolean {
    // El config.json de un modelo de IA publicado (src/lib/ia-rutas.ts) es un archivo real; uno de otra carpeta, no.
    return !PROPIAS.has(ruta) && !esConfigModeloIA(ruta) && TRAMPAS.some((t) => t.test(ruta));
}
