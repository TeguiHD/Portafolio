/**
 * La dirección del service worker. Cambiar la consulta estrena clave de caché: los navegadores piden el archivo nuevo sin esperar a que caduque el que
 * guardó Cloudflare. v12: casos de IA sin internet. v11: el panel es una app aparte. v10: páginas sin conexión y avisos ajustables. v9: sin modelos de IA
 * ni sus Workers. v7: íconos ?v=5. v6: cachés con poda (v5: sin RSC, panel, portal ni APIs privadas).
 */
export const RUTA_SW = "/sw.js?v12";
