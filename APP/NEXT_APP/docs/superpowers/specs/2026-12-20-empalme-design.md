# Empalme

20 de diciembre de 2026. El dueño pidió «juegos más interesantes, no los típicos». Astra propuso ocho ideas; esta es la primera.

## La idea

La esquina de la portada se quedó sin luz. Una chispa pasa de un objeto a otro solo cuando, desde donde se mira, los dos se tocan. Se gira la maqueta, se busca el ángulo y se suelta: el cobre queda tendido entre ambos y, al seguir girando, se ve que cruzaba el barrio entero.

Se parece a los juegos de perspectiva forzada, pero la regla es una sola y es geométrica: lo que se ve tocarse, se puede unir.

## Por qué hay volantines

La cámara es ortográfica: dos puntos se ven juntos únicamente al mirar a lo largo de la línea que los une. Los objetos altos de la esquina están al fondo, y al frente todo es bajo: de 30 objetos medidos, solo 10 pares se alcanzan. Los volantines, altos y adelante, conectan a los demás. Cada uno lleva un hilo hasta el suelo, que es lo que permite leer dónde está.

## Reglas

- La chispa parte en un objeto y debe llegar al letrero de Las Camelias.
- Cada unión gasta una de energía; girar es gratis. Un punto usado no se repite.
- En difícil hay un punto obligado: el letrero no recibe la chispa antes de pasar por él.
- Dos puntos se tocan a menos de medio metro de la maqueta. Cerca, la vista se deja llevar hasta calzar.
- Deshacer y pedir pistas es libre; solo quita el «directo».

| Nivel | Objetos | Volantines | Uniones | Energía de sobra | Obligados | Soluciones óptimas |
|---|---|---|---|---|---|---|
| Fácil | 3 | 2 | 2 a 3 | 2 | 0 | hasta 3 |
| Medio y del día | 5 | 3 | 4 a 5 | 1 | 0 | hasta 2 |
| Difícil | 6 | 4 | 5 a 7 | 0 | 1 | 1 |

El generador descarta los niveles sin solución, los que empiezan con algo ya alineado, los que sacan un punto del cuadro y los que tienen dos uniones a menos de 7° desde un mismo punto.

## Construcción

- `motor.ts`: geometría, reglas, quien resuelve y quien genera. Sin navegador.
- `escena.worker.ts`: la misma maqueta de la portada (`modules/esquina/escena.js`, con la cámara fija `encuadrar`). Solo dibuja al cambiar la mirada.
- `Empalme.tsx`: los bornes, volantines y cobre en SVG, en metros de la maqueta, colocados con la mirada de cada cuadro dibujado. Sin WebGL2 se juega sobre los volúmenes del barrio.
- Teclado completo, lista de uniones para jugar sin girar, sonido apagado de partida y todo inmediato con menos movimiento.

## Después

«¿Me deja en la esquina?», con dos colectivos: se graba el recorrido de uno y se maneja el otro junto a la grabación.
