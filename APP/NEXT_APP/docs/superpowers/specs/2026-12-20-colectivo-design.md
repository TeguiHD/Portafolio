# ¿Me deja en la esquina?

20 de diciembre de 2026. La segunda de las ideas de Astra para juegos que no sean los de siempre.

## La idea

Dos colectivos, cada uno con su línea y un pasajero que va a un lugar de la otra. Se planifica el primero y se maneja el segundo mientras el primero repite lo planificado. Si coinciden en un paradero de combinación, los pasajeros se cambian. La gracia está en el tiempo: a veces conviene esperar.

## Reglas

- Un turno es avanzar una cuadra o esperar. Los dos se mueven a la vez.
- Cada uno anda solo por su línea. Una calle puede estar cerrada en un turno, siempre a la vista.
- El cambio es automático y ocurre una vez por partida; las llegadas se revisan después del cambio.
- Se gana si los dos llegan dentro del plazo, que es el de la mejor partida posible.

| Nivel | Barrio | Turnos | Cierres | Soluciones |
|---|---|---|---|---|
| Fácil | 3 × 3 | 3 a 4 | 0 | hasta 6 |
| Medio y del día | 4 × 3 | 4 a 6 | 1 | hasta 6 |
| Difícil | 4 × 4 | 5 a 8 | 1 a 3 | hasta 4 |

El generador pone los cierres sobre la mejor partida sin cierres, para obligar a buscar otra, y descarta los barrios sin solución o con demasiadas.

## Construcción

`motor.ts` explora todos los estados por turno (posiciones, quién va dónde, si ya se cambiaron): cuenta las partidas que ganan, encuentra la mejor y da las pistas desde lo ya planificado. `Colectivo.tsx` dibuja el mapa en SVG; cada lugar al que se puede ir es un botón.
