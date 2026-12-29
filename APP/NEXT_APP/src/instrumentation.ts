/** Corre una vez, al partir el servidor: empieza a medir la máquina y a sellar la auditoría. Durante la compilación no hay nada que medir. */
export async function register() {
    if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || process.env.MUESTRAS_SERVIDOR === "no") return;
    const [{ empezarMuestras }, { esperaConexiones }] = await Promise.all([import("@/services/muestras"), import("@/lib/conexiones")]);
    esperaConexiones();
    empezarMuestras();
    // La UF y la UTM quedan pedidas desde ya: la primera visita a una calculadora las encuentra listas.
    import("@/lib/chile/indicadores.server").then((m) => m.leerIndicadores()).catch(() => { /* se piden con la visita */ });
    // La segunda vuelta solo pide lo que falló en la primera.
    import("@/modules/mapa/servidor/estado").then(async (m) => { await m.despierta(); setTimeout(() => { m.despierta().catch(() => { /* se piden con la visita */ }); }, 15_000).unref(); }).catch(() => { /* se piden con la visita */ });
    // Lo que se registró dentro de otra transacción se sella aquí; lo demás, al escribirse (src/lib/auditoria.server.ts).
    setInterval(() => { import("@/lib/auditoria.server").then((m) => m.sellarPendientes()).catch(() => { /* se intenta en la próxima vuelta */ }); }, 300_000).unref();
}
