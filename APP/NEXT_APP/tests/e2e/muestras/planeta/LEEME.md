# Recortes reales del mundo

Bajados el 29 de diciembre de 2026 entre las 02:15 y las 04:30 UTC. Se quitaron los campos que el lector no usa y la firma del boletín; ningún valor se cambió.

| Archivo | De dónde | Qué quedó |
|---|---|---|
| `usgs.json` | USGS, sismos de 2,5 o más en 7 días | 30 horas |
| `emsc.json` | EMSC (CC BY 4.0), su consulta FDSN | las mismas 30 horas |
| `gdacs.json` | GDACS, eventos naranjos y rojos | entero |
| `eonet.json` | NASA EONET, tormentas y volcanes abiertos | entero |
| `tsunami.xml` | tsunami.gov, Centro de Alerta de Tsunamis del Pacífico | entero, sin la firma |
| `firms-n20.csv`, `firms-modis.csv` | NASA FIRMS, mundo 24 horas | una de cada 166 y de cada 22 líneas |
| `efire-n21.tramos` | NOAA, archivo de focos del NOAA-21 | solo los octetos que lee el lector |
| `lista-efire.xml` | La lista de ese depósito | los 12 primeros archivos |
