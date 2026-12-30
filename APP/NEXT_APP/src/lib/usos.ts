/**
 * Lo que se anota del uso de una herramienta. La lista es una sola para la página y el servidor: cuando eran dos, el servidor rechazaba
 * «process», «copy» y «convert», y abrir un PDF o convertir una imagen no quedaba contado (30-12-2026).
 */
export const USOS = ["view", "use", "generate", "download", "process", "copy", "convert"] as const;
export type Uso = (typeof USOS)[number];
export const esUso = (x: unknown): x is Uso => (USOS as readonly unknown[]).includes(x);
