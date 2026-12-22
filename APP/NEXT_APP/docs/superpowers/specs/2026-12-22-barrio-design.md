# El barrio: rediseño 2027, más 3D, herramientas de PDF y juegos nuevos

Pedido del dueño (22-12-2026, sin poder responder: «toma las decisiones tú»): más diseños 3D, optimización, ciberseguridad, más
juegos, más herramientas inspiradas en lo que existe en el mercado, una propuesta de valor completa y un rediseño «más moderno,
más 2027 y no como cualquier otro portafolio más». Todo desplegado y probado al terminar.

## Idea

La esquina 3D es lo único del sitio que nadie más tiene. Hasta hoy vivía sola en el héroe y el resto de la portada era un
portafolio oscuro corriente: brillos difusos, una fila de logos, tres cifras grandes y nubes de partículas que pasaban por encima
de los títulos. Ahora **el sitio es un barrio** y bajar por la página es recorrerlo:

| Parada | Lugar en 3D | Qué se toca |
|---|---|---|
| Inicio | La esquina (ya existe) | sus once cosas |
| Proyectos | capturas reales, sin 3D | |
| Herramientas | La ferretería | cada cajón es una familia de herramientas |
| Índice | El mirador, con su ascensor de cerro y su telescopio | el telescopio busca una institución |
| Blog | El kiosko, con los titulares del día | cada diario colgado es una nota |
| Juegos | La plaza: cancha, mesa de ajedrez, volantines | cada cosa abre su juego |
| Contacto | La puerta, con citófono y buzón | el citófono lleva al formulario; al enviar, la carta entra al buzón |

## Decisiones

- **Un motor nuevo y chico** (`src/modules/barrio/`): el `kit` de modelado sale de la esquina (caja biselada, tubo, bola, viga,
  rótulo a pincel, oclusión horneada) pero sin DOM ni WebGL, así también corre en Node para sacar las láminas fijas y los GLB.
  La esquina de la portada no se toca: funciona y está probada.
- **Un solo contexto WebGL para todas las maquetas**, en un Worker. Cada maqueta se dibuja y se pasa a su lienzo con
  `transferToImageBitmap`. Se dibuja solo lo que está a la vista.
- **Lámina primero**: cada maqueta es una imagen AVIF (de día y de noche). El 3D vivo la reemplaza cuando el equipo puede y la
  sección está cerca. Sin JavaScript, con ahorro de datos o en un reloj queda la lámina.
- **El cielo de Santiago manda en el color.** De noche, azul de hora azul con ventanas miel; de día, cemento claro y cielo. Fuera
  los brillos difusos. El turquesa queda para la marca y los enlaces; la acción principal es una ventana encendida (miel).
- **Letra de letrero:** Archivo variable, con eje de ancho. Los títulos se abren o se aprietan para llenar su línea, como los
  letreros de recorrido de las micros. Reemplaza a Inter en el sitio público.
- **La línea del recorrido:** un trazo vertical con paraderos y un colectivo que avanza al bajar. Es la navegación de la portada.
- **Las partículas** quedan solo donde son la gracia (la esquina que se deshace y la firma del cierre).
- El titular dice lo que gana quien contrata, no lo que hago yo.
- Nada de precios ni plazos (el dueño no los ha dado) ni de afirmaciones que no se puedan comprobar en el mismo sitio.

## Etapas

1. Kit, motor y cinco maquetas. 2. Portada nueva. 3. El lenguaje nuevo en las demás páginas públicas. 4. `/3d` como galería, con
descarga. 5. Mesa de PDF (unir, ordenar y dividir, comprimir, firmar, imágenes a PDF, PDF a imágenes), grabar pantalla, imagen a
texto, comparar textos, crédito hipotecario. 6. Juegos: Comuna (del día), La Feria (fusión) y Pool en 3D. 7. Seguridad: llaves de
acceso en el panel, caché versionada por compilación (sin depender del token de Cloudflare) y revisión. 8. Suite, Lighthouse
móvil ≥ 97 y despliegue antes de las 23:00 del 22-12 (el token de Cloudflare vence a las 23:59).

## Límites

Móvil: una sola maqueta viva a la vez y densidad ≤ 1,25. Con «menos movimiento» no hay giro ni animación. Todo lo que se toca en
3D existe también como enlace o botón normal al lado: el lienzo es un adorno para el lector de pantalla.
