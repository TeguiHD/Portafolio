# Cuatro entregas: portada, blog, IA e investigación, juegos y panel

Pedido del 23-12-2026. Que el sitio sirva para que lo elijan: cada pieza muestra algo que sabe hacer. Se decide sin preguntar.

## Lo que se encontró mirando el sitio

- **Portada, «Alguien quiere flores».** Donde no hay 3D (equipo lento o menos movimiento) la historia usa láminas, y las láminas solo existen con girasoles: elegir rosas o lirios no cambia la imagen. Y en ningún equipo elegir lleva a algo: hay que adivinar que se sigue bajando.
- **Portada, pasos 3 a 5.** El ticket, el visto bueno y la entrega dependen solo del scroll y duran una décima de paso: al leer el texto ya terminaron.
- **Clima.** El panel mide 410 × 640 px: no cabe en una pantalla de 768.
- **Noticias.** La ficha muestra 220 caracteres y un botón de salida.
- **Radar.** Dos de cuatro lecturas son «sin dirección clara» casi siempre, y las otras dos repiten el primer titular de la lista de más arriba.
- **Señales.** La tarjeta manda a una puerta con clave y no explica qué hay detrás.
- **GitHub.** Perfil, biografía y repositorios apuntan a nicoholas.dev, que vence.

## Entrega 1: portada, blog y GitHub

1. Láminas por ramo en los pasos donde se ve el ramo. Botón «Hacer el pedido»: la página baja sola al paso siguiente mientras el pedido viaja. Con el teclado y sin movimiento, salta.
2. Escenas que corren con el tiempo y no con el scroll, al llegar a cada paso, y que se repiten al tocar la pieza:
   - pedido: llega a la tableta, el pago queda aprobado, la impresora saca el ticket por tramos y lo corta;
   - venta hecha: el ticket con «Pagado» y quien atiende arma el ramo flor por flor, con papel y cinta;
   - puerta: timbre, puerta, portón, entrega y unos pétalos.
   Donde el equipo no da, queda el cuadro final (lámina).
3. Clima: ficha compacta de 320 px, sin desplazarse en 768 px de alto.
4. Ficha de noticia: extracto más largo del propio medio, puntos clave si la IA los puede sacar fielmente, relacionadas y lo último de esa fuente.
5. Radar nuevo: «¿Te afecta?». Se eligen los programas que uno usa (quedan en el navegador) y dice qué falla en uso los toca, con plazo y qué hacer, y qué versión se queda sin soporte. Además, qué cambió desde la última visita.
6. GitHub: dominio, cifras y textos al día en perfil, biografía y repositorios.

## Entrega 2: IA e investigación

- `/ia/recorta`: tocar algo en una foto y sacarlo (segmentación).
- `/ia/titere`: la cara mueve a un personaje en 3D.
- `/investigacion/aprende`: entrenar un modelo de lenguaje desde cero en el navegador y ver cómo pasa del ruido a las palabras.
- `/investigacion/huella`: «¿Qué entregamos sin darnos cuenta?», abierta, con lo que el navegador cuenta de quien mira. La parte con clave sigue con clave y su puerta explica qué hay.
- `/investigacion/calibracion`: ¿sabes cuánto sabes? La curva propia contra lo que publican los laboratorios.
- Lecturas: artículos recientes de Anthropic, OpenAI y otros, leídos y comprobados, con lo que cambian para quien construye.

## Entrega 3: juegos

- **Turno de noche**: un servidor caído y una consola para arreglarlo (SSH, permisos tras una subida por SFTP, disco lleno, cron de Moodle detenido, certificado vencido). Juego y muestra de oficio a la vez.
- **Guerra de agua**: el grifo abierto en la calle, en 3D, de dos a seis por enlace o contra bots.
- **Carioca**: el naipe de la familia, de dos a cuatro, por enlace o contra bots.
- Las salas corren en Cloudflare: la máquina virtual solo entrega archivos.

## Entrega 4: panel

Revisión con capturas de cada sección en teléfono y escritorio; jerarquía, transiciones, atajos, estados vacíos y seguridad de la sesión.

## Terminado cuando

La prueba de cada pieza pasa, la suite completa queda en verde, las capturas se ven bien en teléfono y escritorio, claro y oscuro, y la portada mide 97 o más en Lighthouse móvil.
