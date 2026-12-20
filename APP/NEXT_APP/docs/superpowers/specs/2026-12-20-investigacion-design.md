# Investigación

20 de diciembre de 2026. El dueño pidió un espacio de investigación en el sitio: pantallas HMI y PLC de plantas industriales, una parte cerrada con clave (voz, labios, idioma, escritura) y nichos que valga la pena mirar.

## Qué hay

| Ruta | Qué es |
|---|---|
| `/investigacion` | Las preguntas, cada una con su prueba, y cómo se trabaja |
| `/investigacion/hmi` | Experimento: ¿se ve antes una alarma si el color se guarda para ellas? |
| `/investigacion/hmi/planta` | La misma planta andando, con sus fallas y el programa del PLC editable |
| `/investigacion/senales` | Con clave: huellas de un PIN y ritmo de la letra |

## Decisiones

- **Un solo modelo.** El experimento, la planta y el PLC usan `planta.ts`. Los 48 casos del experimento salen de correrla hasta que aparece la alarma, y una prueba revisa que cada uno muestre la que dice.
- **Solo cambia el color.** A y B son el mismo SVG con otra paleta, emparejada en luminancia. Una prueba borra los colores y exige que el resto sea idéntico.
- **Tiempo penalizado.** Equivocarse u omitir cuesta 4 segundos, para no premiar a quien responde rápido y mal.
- **Nada se envía.** Las sesiones quedan en el navegador, con botones para descargarlas y borrarlas. No se publica un resultado colectivo porque no existe.
- **El PLC no ejecuta código.** Un programa es un árbol de contactos validado, con topes de peldaños, ramas y contactos.

## La parte con clave

El servidor guarda el SHA-256 de una clave larga y al azar, y entrega una cookie firmada con su huella: al cambiar la clave, nadie queda dentro. Hay tope de intentos por origen y en total. Sin la clave, el HTML no trae el contenido, no se indexa ni queda en copias.

Adentro se trabaja solo con lo que escribe quien la usa. **Queda fuera leer lo que otra persona escribe o dice sin que lo sepa.** Labios e idioma esperan un modelo que funcione en español, con licencia que lo permita, y se probarán con grabaciones propias o con permiso escrito.

## Después

Reunir sesiones de otras personas necesita un consentimiento claro, un registro mínimo y revisar qué guarda el servidor. Con los supuestos actuales harían falta unas 52 personas para detectar un cuarto de segundo. También quedan los cuatro nichos de la portada.
