# Calibracion del nivel 6: legibilidad y longitud del enunciado

El banco es unico y se aplica a 6to de primaria y 1ro de secundaria, calibrado al grado menor (nivel 6). Este documento justifica los valores de `legibilidad-nivel` (R2) y `longitud-enunciado` (R1) del catalogo por defecto.

## Coeficientes de legibilidad (R2)

`legibilidad-nivel` aplica la formula de Fernandez Huerta (1959):

L = 206,84 - 0,60 P - 1,02 F

con P las silabas por cada 100 palabras y F las frases por cada 100 palabras del enunciado. En el catalogo: `constante` 206.84, `silabas` 0.60, `frases` 1.02.

Advertencias sobre la formula:

- La escala de interpretacion original, de siete tramos por nivel academico, no fue validada por su autor, y hay fuentes que senalan que no se conserva; los rangos por grado que circulan provienen de fuentes secundarias.
- La formula tiene un error de signo documentado en el termino de frases: mas frases en 100 palabras implica frases mas cortas, lo que deberia aumentar la legibilidad y no reducirla. Se implementa tal como se reporta en la literatura, por comparabilidad.

Con estos coeficientes, y como toda palabra tiene al menos una silaba, el indice no supera 206,84 - 0,60 x 100 = 146,84.

## Rango de legibilidad del nivel 6 (R2): 70 a 120

- Minimo 70: el tramo asociado a 6to de primaria empieza en 70.
- Maximo 120: holgado a proposito. Un item mas facil que el nivel de 6to sigue siendo apropiado para 6to; R2 debe detectar textos demasiado dificiles, no demasiado faciles. Un valor por encima de 120 indicaria un error de calculo, no un item valido.

Efecto sobre el banco aprobado: el indice de los 44 enunciados va de 37,98 a 88,34 (mediana 75,74); ninguno supera 120 y 13 quedan por debajo de 70 (items 1, 4, 5, 7, 12, 13, 14, 26, 41, 42, 43, 44 y 46). Nueve de esos 13 son enunciados cortos del banco de respaldo, de 5 a 11 palabras. En un enunciado corto de una sola frase, F es alto (una frase en 7 palabras equivale a 14,3 frases por cada 100 palabras) y el termino -1,02 F reduce el indice: es el efecto del error de signo descrito arriba, que penaliza las frases cortas. Este resultado se reporta como hallazgo sobre la formula, no sobre los items.

## Maximo de palabras del enunciado (R1): 30

No hay una cifra en la literatura: Haladyna, Downing y Rodriguez (2002), pautas 13 y 16, solo piden minimizar la lectura y evitar la verborrea. 30 es una decision de diseno, situada entre los dos formatos reales del banco: los 15 items del banco de respaldo tienen de 5 a 13 palabras y los 29 generados por IA, de 36 a 78.

Con este valor R1 dispara en los 29 items generados por IA, y ese es el resultado buscado: la inconsistencia de formato del banco es el hallazgo, no un fallo de la regla. R1 mide el total de palabras del enunciado y no se ajusta para acomodar los enunciados con escenario narrativo.
