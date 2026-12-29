/** De dónde sale lo de todo el mundo, para la lista de fuentes de la página. */
export const DEL_PLANETA = [
    { n: "Lo más grave del mundo", de: [{ n: "GDACS", url: "https://www.gdacs.org/" }], dice: "Lo calcula en forma automática y no reemplaza a la autoridad de cada país. Si no contesta, se usan los sismos del USGS y los ciclones de NASA EONET." },
    { n: "Sismos del mundo", de: [{ n: "USGS", url: "https://earthquake.usgs.gov/earthquakes/map/" }, { n: "EMSC", url: "https://www.emsc-csem.org/" }], dice: "Magnitud 4,5 o más en 7 días. Si sus magnitudes se apartan en 0,3 o más, se muestran las dos. Los datos del EMSC tienen licencia CC BY 4.0." },
    { n: "Avisos de tsunami", de: [{ n: "PTWC y NTWC", url: "https://www.tsunami.gov/" }], dice: "Los centros de alerta de Estados Unidos. En Chile, el aviso oficial es del SHOA y de SENAPRED." },
    { n: "Fuego del mundo", de: [{ n: "NASA FIRMS", url: "https://firms.modaps.eosdis.nasa.gov/map/" }, { n: "NOAA", url: "https://www.ospo.noaa.gov/products/land/fire.html" }], dice: "Focos vistos por satélite. También ven quemas agrícolas, volcanes y gas que arde, y bajo las nubes no ven ninguno." },
    { n: "Tiempo del mundo", de: [{ n: "Pronóstico GFS de la NOAA", url: "https://www.nco.ncep.noaa.gov/pmb/products/gfs/" }], dice: "Pronóstico, no medición, y se calcula cada 6 horas. Una vez lo comparamos con 5.033 estaciones: la mitad de las temperaturas quedó a menos de 1,7 °C y 9 de cada 10, a menos de 5,2 °C." },
    { n: "Nombres de ciudades", de: [{ n: "Natural Earth", url: "https://www.naturalearthdata.com/" }], dice: "Lista de dominio público, revisada para escribir los nombres en español." },
] as const;
