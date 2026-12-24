/** Sube al regenerar las láminas de la historia (scripts/viaje-laminas.mjs): Cloudflare guarda lo estático 30 días por dirección. */
export const VERSION = 2;
export const ANCHOS = { ancha: [1200, 1920], alta: [560, 860] } as const;
export const srcset = (paso: string, forma: keyof typeof ANCHOS) => ANCHOS[forma].map((w) => `/historia/${paso}-${forma}-${w}.avif?v=${VERSION}`);
