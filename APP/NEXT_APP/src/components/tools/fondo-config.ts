/** De dónde salen el modelo y el ONNX Runtime de «Quitar fondo»: del propio sitio (scripts/modelos-ia.mjs), no del servidor de IMG.LY. */
export const publicPathFondo = (): string => new URL("/ia/relieve/fondo-1.7.0/", self.location.origin).href;
