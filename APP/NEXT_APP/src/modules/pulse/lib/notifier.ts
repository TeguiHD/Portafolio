import { getPulseNewsCached } from "@/modules/pulse/lib/news-service";
import { avisarSuscriptores } from "@/modules/pulse/lib/push-service";
import { pushConfigurado } from "@/lib/push";
import { rondaPanel } from "@/services/avisos-panel";

declare global {
  var __pulseNotifierStarted: boolean | undefined;
}

const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;

async function runPulsePushCycle() {
  // Por separado: que fallen las fuentes no deja sin recordatorio una entrevista.
  await Promise.all([
    // Forzada y por la caché compartida: la ronda de feeds que dispara el aviso es la misma que luego sirve el blog
    // (antes eran dos rondas independientes, una del aviso y otra de la página).
    getPulseNewsCached(true).then(({ valor }) => avisarSuscriptores(valor)).catch((e) => console.error("[Avisos] Blog:", e)),
    rondaPanel().catch((e) => console.error("[Avisos] Panel:", e)),
  ]);
}

export function startPulseNotifier() {
  if (globalThis.__pulseNotifierStarted) {
    return;
  }

  if (process.env.PULSE_PUSH_BOOT !== "true" || !pushConfigurado()) {
    return;
  }

  globalThis.__pulseNotifierStarted = true;

  const intervalMs = Number(process.env.PULSE_PUSH_POLL_MS || DEFAULT_INTERVAL_MS);
  console.log(`[Avisos] Una vuelta cada ${intervalMs} ms`);

  void runPulsePushCycle();
  setInterval(() => {
    void runPulsePushCycle();
  }, intervalMs).unref?.();
}
