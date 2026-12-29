import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";

/**
 * Node abandona cada intento de conexión a los 250 ms cuando el servidor de destino tiene más de una dirección. A los de Estados Unidos se
 * llega en unos 150: con la red algo lenta los daba por caídos sin haber esperado. Vale para todo lo que el sitio pide afuera.
 */
export const esperaConexiones = () => setDefaultAutoSelectFamilyAttemptTimeout(1500);
