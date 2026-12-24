/** Lo generó scripts/estudio-ruido/medir.mjs: no se edita a mano. */
/** Cuánto puede cambiar cada punto, de 0 (nada) a 1 (de negro a blanco). */
export const TOPES = [0,0.05,0.1,0.15,0.2,0.25,0.3];
/** Aciertos (%) en 2000 dígitos que ninguna red vio. Las dos primeras, con el ruido hecho a medida; las otras, con ruido al azar del mismo tamaño. */
export const CURVAS = {"comun":[98.7,56.1,3.5,0,0,0,0],"firme":[97.8,96.4,95,93.2,90.5,82,40.9],"azar":[98.7,98.9,98.6,97.6,95,90.9,80],"azarFirme":[97.8,97.8,97.4,97.7,97.8,95.6,74.6]};
export const DIGITOS = 2000;
