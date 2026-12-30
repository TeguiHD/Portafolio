/** Los archivos que se entregan, por nombre exacto: nada de lo que venga en la dirección llega a otra carpeta. */
const PERMITIDOS = [
    /^planeta\.gz$/,
    /^(lugar|reciente)\/(\d|[1-3]\d|4[0-4])-(\d|[1-8]\d)\.gz$/,
    /^mapa\/(temperatura|lluvia)-decadas\.gz$/,
    /^paisaje\/1[89]-\d{4,6}-\d{7}\.gz$/,
    /^completo\/(temperatura|lluvia|sismos|estaciones|pozos|agua|fuego)\.zip$/,
];
export const esArchivo = (ruta: string): boolean => PERMITIDOS.some((r) => r.test(ruta));
