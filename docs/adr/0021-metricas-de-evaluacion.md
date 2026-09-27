# ADR-0021: Definicion de disparo y metricas de la evaluacion

Estado: aceptada. Fase: F8.

## Contexto

La evaluacion mide cada regla por separado con una matriz de confusion por conjunto. Hay que fijar que cuenta como disparo de una regla, que hacer cuando una metrica no esta definida y como leer los falsos positivos de los negativos construidos.

## Decision

- Una regla dispara cuando su medicion dispara, con una excepcion: `redaccion-positiva` solo cuenta cuando es bloqueante (doble negacion); la negacion simple es una advertencia y se reporta aparte. `homogeneidad-opciones` cuenta cualquier disparo, aunque su severidad sea advertencia, porque si no nunca dispararia.
- Precision, recall, F1 y tasa de falsos positivos se calculan a mano desde la matriz. Un cociente con denominador cero se reporta como `n/d`, no como 0. F1 vale 0 si precision y recall valen 0, y `n/d` si alguna no esta definida.
- En los negativos construidos se reportan aparte los falsos positivos heredados: los de una regla que tambien dispara en el item base. La violacion viene del banco, no de la manipulacion.
- `longitud-enunciado` se reporta en su propia seccion, con la distribucion de longitudes y, si los items traen `origen`, separada por formato.

## Alternativas descartadas

- Contar como disparo de R4 tambien la negacion simple: inflaria los falsos positivos de R4 con items que la regla solo advierte.
- Reportar 0 cuando la metrica no existe: haria pasar por mala una regla que en ese conjunto no tiene casos que detectar.
- Mezclar los falsos positivos heredados con los introducidos: abarata la precision de una regla por defectos del banco que la regla detecta correctamente.

## Consecuencias

La precision de una regla en los negativos construidos debe leerse junto a su columna de heredados. En los positivos no hay verdaderos positivos, asi que solo es informativa la tasa de falsos positivos.
