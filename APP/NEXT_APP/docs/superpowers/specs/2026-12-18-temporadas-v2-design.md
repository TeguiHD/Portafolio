# Temporadas v2: más personalidad, mismo diseño

Fecha: 18-12-2026. Pedido del dueño: «Me gusta entre la A y la B… una adaptación con respecto al diseño que ya
tenemos… no solamente de Navidad… toma las decisiones tú… en base a un análisis previo con respecto a cómo
personalizan las páginas las otras empresas». Decisiones mías (el dueño no quiso más preguntas). Parte de
`2026-12-18-temporadas-juegos-ia-design.md`, que sigue vigente: detalles sutiles, nada tapa texto ni el formulario,
cada temporada se descarga solo en sus días, todo quieto con «reducir movimiento», botón para apagar.

## Qué hacen otros (investigación del 18-12)

| Quién | Qué hace | Qué tomamos |
|---|---|---|
| Google | El logo cambia (Doodles); en Año Nuevo un matasuegra que se toca y lanza confeti; «let it snow» nevaba sobre los resultados | La marca reacciona al tocarla; un matasuegra en Año Nuevo |
| Bing | 31 sorpresas, una por día de diciembre; nieve, luces y una chimenea que se encienden a gusto; un pavo que cruza la pantalla | Algo nuevo cada día (calendario de adviento); un personaje que cruza |
| Discord | Tema y sonidos de temporada, con interruptor; los sonidos por defecto molestaron y pasaron a ser opcionales | Interruptor (ya está) y **sin sonido** |
| Duolingo | El ícono de la app se viste según la campaña | Ícono de la app y favicon por temporada (ya está) |
| Steam | Una recompensa diaria durante la oferta de invierno | Volver cada día tiene premio (adviento) |
| GitHub | En Halloween la gráfica de contribuciones cambia de verde a naranjo | La paleta de detalles cambia (selección de texto) |
| Google Doodles de Chile | Volantines, cueca, huemul, araucaria el 18 | Volantines y comisión el 18 |

Fuentes: seroundtable.com (confeti de Año Nuevo 2026, fuegos de Bing), tidbits.com («let it snow»),
searchengineland.com (31 sorpresas de Bing), pcgamer.com (sonidos de Discord), ghacks.net (íconos de Duolingo),
comicbook.com (stickers diarios de Steam), dev.to/github (gráfica de Halloween), doodles.google (Chile 2017–2024).

## Diseño

Cuatro capas por temporada, sobre lo que ya existe:

1. **Ambiente con profundidad** detrás del contenido: tres planos (lejos chico y lento, cerca grande y escaso).
2. **Horizonte del pie**: el suelo en perspectiva del pie es un escenario; en su horizonte vive una escena chica
   (en el celular, sobre la línea del pie). Es la parte «acogedora» y no estorba el camino al formulario.
3. **La marca reacciona** al pasar el mouse (el punto de «devnico.cl», que ya tiene la forma de la temporada).
4. **Una sorpresa** con fecha: algo que pasa una vez por visita o en el día clave.

Y en el pie, una cuenta de días hasta el día clave («Faltan 7 días para Navidad.»), antes de «Adornos de… Apagar».
La selección de texto toma el color de la temporada.

| Temporada | Ambiente | Horizonte del pie | Marca al pasar | Sorpresa |
|---|---|---|---|---|
| Navidad | Nieve en tres planos | Pueblito: casas, iglesia y pinos con nieve en los techos; de noche en Santiago se encienden ventanas | La esfera se mece | Ampolleta del día (1–26 dic): una ampolleta dorada en la guirnalda abre el regalo del día, un rincón del sitio. La guirnalda cambia de secuencia cada rato. El trineo del Viejito Pascuero cruza el cielo una vez por visita y la noche del 24 más seguido |
| Año Nuevo | Chispas doradas que suben | Cerros de Valparaíso con casas de colores y ventanas encendidas | La chispa gira y brilla | Matasuegra en el pie que lanza confeti (como Google). Siguen la cuenta del 31 y los fuegos |
| San Valentín | Corazones en tres planos | — | El corazón late fuerte | — (la cuenta de días) |
| Pascua | Hojas secas de otoño (en Chile es otoño) | Un conejo asoma tras el horizonte; tocarlo lo esconde | El huevito se tambalea | Siguen los cinco huevitos |
| Fiestas Patrias | Un volantín lejano que se mece todo el rato | — | La estrella gira | El 18 y el 19, una comisión: un volantín le corta el hilo a otro, que se va a la deriva |
| Halloween | Niebla baja | Ojos que parpadean en la oscuridad del horizonte | La calabaza se enciende | La noche del 31 (20:00–24:00 de Chile) la página se oscurece un instante, una vez por visita |

### Reglas

- Solo `opacity`, `translate`, `rotate` y `scale` (las mueve el compositor), sin `filter: blur` animado.
- Lo del pie anima solo mientras se ve (IntersectionObserver).
- La ampolleta del día es un botón de verdad (teclado y lector de pantalla); el resto es decorativo (`aria-hidden`).
- El regalo del día se abre en un `popover` (se cierra con Escape o tocando fuera). Lleva un texto corto y un enlace a una
  página real del sitio.
- Fechas siempre de Chile (`America/Santiago`).
- Sin sonidos.
- Con «reducir movimiento»: nada cruza ni cae; la guirnalda y el pueblito quedan quietos; el regalo del día sigue.
- El motor de partículas no se toca: la estrella sobre la figura queda fuera (el motor es el camino crítico de la
  portada y la temporada ya tiñe su acento).

## Fuera de esto

Juegos cooperativos y juegos nuevos (siguiente proyecto, con su propia conversación). SEO/GEO/AEO, más herramientas y
seguridad: proyectos aparte.
