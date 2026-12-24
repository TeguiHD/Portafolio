# Panel instalable con métricas del sitio y de la máquina

**Para qué.** El dueño quiere abrir el panel como una app y saber de un vistazo si la máquina está saturada, quién entra al
sitio, desde dónde, qué mira, qué juega, si recorre la portada entera, si toca lo 3D y si llega a Contacto.

**No es.** Una herramienta de vigilancia. No se graba lo que la persona escribe, no hay grabación de pantalla, no se manda nada a
terceros y nada sigue a una persona entre días.

## Caminos considerados

1. *Umami o Matomo propios.* Completos, pero otro contenedor (150–400 MB) en un servidor de 1,4 GB, y no entienden lo nuestro (escenas 3D,
   partidas, casos de IA).
2. *Cloudflare Web Analytics.* Gratis y sin carga, pero sin mapa de calor, sin recorridos y con los datos afuera.
3. **Ampliar el registro propio.** Ya cuenta visitas en Postgres. Se suma lo que falta y el panel lo muestra. *Elegido.*

## Qué se mide

- **Cada página:** ruta, sitio de origen, equipo, navegador, sistema, ancho de pantalla, tiempo mirándola, hasta dónde bajó y los
  segundos en cada sección (`section[id]`), si es primera vez o vuelve.
- **Interacciones:** toques (elemento y punto relativo dentro de él), toques que no hicieron nada, insistencias, piezas 3D, partidas,
  uso real de herramientas, IA e investigaciones, y los pasos del formulario de contacto.
- **Lugar:** país, región, ciudad aproximada y red (proveedor u organización), con las bases DB‑IP Lite leídas en el propio servidor.
- **Máquina:** procesador, memoria, disco, espera de disco y presión (PSI) cada minuto; se guarda una fila cada cinco.

## Privacidad

- La IP completa no se guarda. Queda la huella con clave (como hoy) y la dirección recortada (`190.164.23.x`, `2800:300:6a11::`) por 30 días.
- El hilo de una visita es un número al azar en `sessionStorage`: muere con la pestaña.
- Con «No rastrear» o Global Privacy Control solo queda la visita básica de siempre. En /privacidad hay un botón para no contar.
- Zonas sin detalle: panel, acceso, portal de clientes, aprobaciones, amigo secreto y «señales». Los textos de los botones solo se
  guardan donde los escribí yo; nunca dentro de una herramienta.
- Interacciones 6 meses, visitas 13, muestras de la máquina 90 días (`retencion.sh`).

## Piezas

- `src/modules/medidas/`: `reglas.ts` (qué se puede medir y saneo, puro), `medir.ts` (cola liviana), `recolector.ts` (se carga con la
  página quieta), `calor.ts` (selector y punto relativo).
- `src/lib/mmdb.ts` + `src/services/lugar.ts`: lector propio de MaxMind DB que lee del disco lo justo (la base pesa 125 MB y no entra a memoria).
- `src/services/muestras.ts` + `src/instrumentation.ts`: la muestra de la máquina. Un script del servidor escribe el uso por contenedor.
- `/admin/analytics`: Resumen, Personas, Contenido, Recorrido y Mapa de calor. `/admin/servidor`: veredicto, en vivo e historia.
- App: `/panel.webmanifest` con alcance `/admin`, íconos propios, accesos directos, página sin conexión y aviso cuando la máquina se satura.

## Decisiones mías

- El mapa de calor se dibuja sobre la página real en un marco, no sobre una foto: así vale con temporadas, tema y versión nueva.
- Los puntos van pegados al elemento, no al píxel: la portada tiene escenas fijas donde el píxel no dice nada.
- No se cuentan los equipos donde se abrió el panel (se puede cambiar en Visitas) ni los robots.
