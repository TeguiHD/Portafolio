# Salas de juegos, seguridad, empleos y un juego cooperativo

26 de diciembre de 2026.

## Por qué

- Al entrar a un juego desde otra página, la sala se veía mal y al recargar se arreglaba.
- El panel pedía dos pasos obligatorios; tenían que ser una opción.
- La búsqueda de empleo y el editor de CV vivían separados, y el radar del blog solo seguía los programas de una lista.
- Faltaba un juego donde todos ganan o pierden juntos.

## Qué se decidió

**Estilos que no se cruzan.** Al navegar sin recargar, los estilos de la página anterior siguen cargados. Dos secciones con la misma clase se pisan. Se separaron las repetidas y `estilos-logica.spec.ts` impide que vuelva a pasar. La tarjeta de la sala se mide con la gente conectada de verdad, en cinco tamaños (`salas-tarjeta.spec.ts`).

**Seguridad.** Referencias: NIST SP 800‑63B‑4, OWASP ASVS y la guía de CISA sobre autenticación. Los dos pasos son opcionales, con cualquier app de códigos; sin ellos la sesión dura un día y lo delicado pide la clave de nuevo. Los registros sellados no se cambian ni se borran, tampoco desde la base. La web entra a la base con una cuenta que no puede alterar tablas ni tocar esos registros.

**Empleos y CV.** Una oferta llega por el buscador, por un enlace pegado o compartida desde el teléfono. El calce sale de reglas, no de la IA, y cita de qué parte del CV viene cada cosa. Lo que el CV no dice queda como faltante: nada lo agrega solo. LinkedIn, Computrabajo y otros portales no se copian en masa: sus términos no lo permiten, así que se abren con la búsqueda armada y se importa la oferta que elija la persona.

**Radar.** Acepta cualquier programa por su nombre y consulta fuentes oficiales de una lista fija (repositorios, catálogos de fallas y avisos). El servidor no visita direcciones que escriba la gente.

**Herramienta liberada: comparar tu CV con un aviso.** Es la parte de Postulaciones que sirve a cualquiera. Corre entera en el navegador, no pide cuenta y no guarda nada. Una suscripción queda fuera por ahora: obliga a tener cuentas, cobros, boletas y términos, y a cuidar datos personales de otras personas.

## El juego: «Se cortó la luz»

Una persona está frente al tablero eléctrico de una casa y las demás tienen el manual. Nadie ve lo de los otros, así que hay que hablarse. Cinco casas; en cada una el tablero le toca a otra persona. Equivocarse cuesta quince segundos.

- **Con cuántos:** de dos a cuatro por enlace. A solas se ven las dos cosas, para aprender.
- **Sin chat:** se juega juntos o por teléfono. Hay cuatro señales fijas para cuando no se escucha.
- **Quién manda:** el equipo que crea la sala lleva la partida y difunde el estado; los toques se numeran y se repiten hasta que los confirma. Un toque vale solo si viene de quien está frente a ese tablero.
- **Si alguien se va:** a los seis segundos sus hojas pasan a los demás, y si tenía el tablero, cambia de manos.
- **El manual cambia en cada partida:** sale de una semilla, igual en todos los equipos. Las pruebas resuelven 400 partidas para comprobar que siempre tienen solución y que es una sola.

## Cómo se comprueba

`luz-logica`, `luz`, `salas-tarjeta`, `estilos-logica`, `cv-texto-logica`, `comparar-cv`, `panel-dos-pasos`, `panel-empleos`, `guardias` y `seguridad-ingreso`.
