/** De dónde sale lo que va debajo de los datos y qué no cuenta. Las fichas completas, con licencia y escala, están en capas/terreno.json. */
export const FONDOS: { n: string; quien: string; url: string; dice: string }[] = [
    { n: "Relieve, altura y pendiente", quien: "Copernicus DEM GLO-30", url: "https://registry.opendata.aws/copernicus-dem/", dice: "© DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, provisto por la Unión Europea y la ESA. En bosque cerrado y entre edificios mide las copas y los techos. Comparada con 43 estaciones, 41 quedaron a 20 m o menos." },
    { n: "Árboles", quien: "ESA WorldCover 2021", url: "https://esa-worldcover.org/en/data-access", dice: "Cuántos árboles hay lo dice el satélite; de qué tipo son, el catastro de CONAF, que en cada región es de otro año." },
    { n: "Dónde vive la gente", quien: "INE, Censo 2024", url: "https://censo2024.ine.gob.cl/resultados/", dice: "Estimación propia sobre la cartografía del censo y WorldPop. Cuenta dónde vive la gente, no dónde trabaja. Esta capa se puede reutilizar con licencia CC BY-SA 4.0." },
    { n: "Evacuación por tsunami", quien: "SENAPRED", url: "https://geoportal.cl/geoportal/catalog/35413/amenaza-por-tsunami", dice: "Lo que piden evacuar los planes de 98 comunas. No es una alerta." },
    { n: "Áreas protegidas", quien: "Servicio de Biodiversidad y Áreas Protegidas", url: "https://geoportal.sbap.gob.cl/", dice: "Las 246 vigentes, con el contorno simplificado." },
    { n: "Relaves", quien: "SERNAGEOMIN, catastro de 2026", url: "https://geoportal.cl/geoportal/catalog/44150/catastro-de-depositos-de-relaves", dice: "Con el volumen autorizado, que no es lo que hay depositado." },
];
