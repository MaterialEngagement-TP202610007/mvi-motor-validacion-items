# ADR-0010: Doble negacion por clausula con concordancia negativa

Estado: aceptada. Fase: F4.

## Contexto

R4 rechaza la doble negacion y advierte la simple. En espanol, "no hago nada" es una sola negacion aunque tenga dos palabras negativas. El comportamiento de la lengua en que se apoya la regla tiene como fuente Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa.

## Decision

El catalogo separa `negadores`, `terminosNegativos` y `conectores`. Cada texto se corta en clausulas por signos y conectores; "que" no corta, para que un negador principal licencie el termino negativo subordinado. Dentro de una clausula la primera marca la niega, los terminos negativos posteriores concuerdan y solo otro negador suma. Un enunciado negado junto a una opcion negada cuenta como doble.

## Alternativas descartadas

- Contar marcadores: bloquearia la concordancia negativa comun.
- Contar solo "no": no detecta el cruce entre enunciado y opcion ni "nadie no".
- Analisis sintactico completo: requiere librerias de NLP, excluidas.

## Consecuencias

No se detectan prefijos negativos, la litote ("no dejo de") ni "sin". En F8 R4 cuenta como disparo solo cuando es bloqueante.
