// Pruebas de navegador de los juegos. Corren contra un servidor estático local de esta carpeta, o contra
// JUEGOS_URL (por ejemplo https://juegos.devnico.cl) para probar lo publicado.
// Se usa el Chrome instalado: el Chromium propio de Playwright no está descargado en este PC.
const local = "http://127.0.0.1:4173";
export default {
    testDir: ".",
    testMatch: /.*\.spec\.mjs$/,
    testIgnore: /node_modules|\.trabajo/,
    timeout: 90_000,
    workers: 1,
    reporter: "line",
    use: { baseURL: process.env.JUEGOS_URL ?? local, channel: "chrome", headless: true, locale: "es-CL" },
    webServer: process.env.JUEGOS_URL ? undefined : {
        command: "python3 -m http.server 4173 --bind 127.0.0.1",
        url: `${local}/`,
        reuseExistingServer: true,
        timeout: 30_000,
    },
};
