# Pichanga: fútbol de calle, contra el bot, de a dos o por enlace

**Por qué.** El dueño pide «juegos que sean realmente entretenidos», modernos y para jugar con un amigo, en el mismo equipo o a
distancia. Los diez que hay son de tablero o de ingenio y se juegan a solas.

**Qué es.** Dos contra dos en una calle de barrio, vista desde arriba. Partidos de dos minutos o a cinco goles; si empatan, «el
que hace el gol gana». Cada tanto alguien grita «¡auto!»: un colectivo cruza la cancha y hay que dejarlo pasar.

**Modos.** Contra el bot (tres niveles, con un compañero bot). De a dos en el mismo equipo (teclado compartido, mandos, o media
pantalla para cada uno). Por enlace: de dos a cuatro personas; los puestos vacíos los juega el bot.

**Red.** El Worker `infra/salas` presenta a los jugadores. Después van directo (WebRTC): por el servidor un mensaje tarda ~270 ms.
Si no hay conexión directa en 6 s, el Worker releva. Quien crea la sala lleva el partido; los demás predicen lo suyo y se corrigen
con cada foto del estado. No hay chat ni nombres libres. Se avisa que la conexión directa deja ver la dirección IP entre jugadores.

**Piezas.** `motor.ts` (reglas y física, puro, 60 pasos por segundo, solo + − × ÷ √ para que dé lo mismo en todo navegador),
`bot.ts` (puro), `comun/sala.ts` (sala y conexión directa, sirve a otros juegos), `red.ts` (qué se manda y la predicción),
`dibujo.ts` (canvas 2D), `sonido.ts`, `Pichanga.tsx`.

**Límites.** Menos de 25 KB comprimidos. Se detiene al ocultar la pestaña (salvo por enlace). Con «menos movimiento» no hay
sacudidas ni destellos. Los goles y el resultado se anuncian a lectores de pantalla. Las temporadas adornan la calle.
