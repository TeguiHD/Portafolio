// web-push 4 es ESM y solo exporta por nombre (sin exportación por defecto).
declare module "web-push" {
  export interface PushSubscription {
    endpoint: string;
    expirationTime?: number | null;
    keys: {
      p256dh: string;
      auth: string;
    };
  }
  export interface RequestOptions {
    /** Segundos que el servicio guarda el aviso si el equipo está apagado. */
    TTL?: number;
    urgency?: "very-low" | "low" | "normal" | "high";
    /** Un aviso pendiente con el mismo tema se reemplaza (base64url, hasta 32). */
    topic?: string;
    timeout?: number;
  }

  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(subscription: PushSubscription, payload?: string, options?: RequestOptions): Promise<unknown>;
}
