# ADR-0007: Silabeo por nucleos vocalicos

Estado: aceptada. Fase: F3.

## Contexto

La legibilidad (R2) necesita contar silabas en espanol sin librerias. Las reglas del espanol en las que se apoya el algoritmo son un hecho de la lengua; su fuente es Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2010). Ortografia de la lengua espanola. Madrid: Espasa.

## Decision

Se cuentan nucleos vocalicos. Dentro de cada secuencia de vocales se decide, para cada par adyacente, si hay frontera: dos abiertas, una cerrada con tilde junto a una abierta, o dos cerradas iguales. Los triptongos resultan de que ninguno de sus pares es frontera. La h no corta la secuencia, la y es vocal solo a final de palabra y toda palabra alfabetica cuenta al menos una silaba.

## Alternativas descartadas

- Contar grupos de vocales: cuenta mal los hiatos ("poeta" daria 2 en lugar de 3).
- Diccionario de palabras silabeadas: requiere un volumen de datos grande y no cubre palabras nuevas.
- Silabeo fonetico: requiere un modelo de pronunciacion y varia entre hablantes.

## Consecuencias

El resultado sigue la escritura, no la pronunciacion ("reunir" cuenta 2). El minimo de una silaba por palabra sostiene la cota que usa el verificador para R2.
