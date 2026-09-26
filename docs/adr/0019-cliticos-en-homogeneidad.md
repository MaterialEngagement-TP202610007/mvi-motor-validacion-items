# ADR-0019: Cliticos en la clasificacion del inicio de las opciones (R6)

Estado: aceptada. Fase: revision con items reales, posterior a F6.

## Contexto

R6 clasifica cada opcion por su palabra inicial. Medida sobre los 44 items aprobados del banco, 34 quedaban por debajo de 1,0. La revision de esos items mostro dos errores de la heuristica, no de los items: un pronombre atono antepuesto al verbo decidia la categoria ("Lo entenderia" salia como determinante y "Me quedaria" como pronombre, siendo la misma estructura), y un gerundio o infinitivo con pronombres unidos al final no se reconocia ("Practicandolo" caia en "otra" mientras "Observando" se detectaba como gerundio).

## Decision

El catalogo agrega a R6 la lista cerrada `cliticos` (me, te, se, lo, la, le, nos, los, las, les). Si la opcion empieza con cliticos seguidos de otra palabra, se saltan y la categoria la da la palabra siguiente. Al comprobar si una palabra es gerundio o infinitivo se separan del final hasta dos cliticos y se compara la raiz ignorando la tilde que el clitico anade ("haciendolo" con tilde). Con la correccion, 1 de los 44 items queda por debajo de 1,0.

## Alternativas descartadas

- Clasificar por la primera palabra sin excepciones: produce los dos errores descritos.
- Decidir entre articulo y clitico para lo, la, los y las mirando la palabra siguiente: exige distinguir un sustantivo de un verbo conjugado, que requiere analisis morfologico.
- Fijar la lista de cliticos en el codigo: es un dato de la lengua como las demas listas de R6 y va en el catalogo junto a ellas.

## Consecuencias

Lo, la, los y las al inicio seguidos de otra palabra se leen siempre como cliticos: una opcion que empieza con articulo y sustantivo ("Las imagenes...") pasa a clasificarse por el sustantivo ("otra") y deja de contar como determinante. Una palabra que no es verbo pero termina como infinitivo mas clitico ("perla") puede leerse como infinitivo. Ambos casos se aceptan porque R6 es heuristica y de severidad advertencia.
