/** Corre una vez, al partir el servidor: empieza a medir la máquina. Durante la compilación no hay nada que medir. */
export async function register() {
    if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || process.env.MUESTRAS_SERVIDOR === "no") return;
    const { empezarMuestras } = await import("@/services/muestras");
    empezarMuestras();
}
