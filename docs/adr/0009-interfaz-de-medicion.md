# ADR-0009: Una medicion por regla e item

Estado: aceptada. Fase: F4.

## Contexto

La evaluacion de F8 calcula matrices de confusion por regla y barre umbrales. Necesita el valor medido de cada regla en cada item, dispare o no, y una decision binaria por regla e item.

## Decision

Cada regla implementa `medir(item, contexto)` y devuelve siempre una medicion con `dispara`, `valorMedido`, `umbral`, `severidad` y `mensaje`. El motor convierte en violacion solo las que disparan. Una regla produce como maximo una violacion por item, con el peor valor y todos los casos en el mensaje. La comparacion con el umbral usa el mismo valor redondeado que se reporta.

## Alternativas descartadas

- Devolver solo violaciones: F8 no tendria el valor de los items que pasan.
- Varias violaciones por regla: rompe la decision binaria por regla que exige la matriz de confusion.
- Comparar con el valor sin redondear: un rechazo podria mostrar un valor que aparenta cumplir el umbral.

## Consecuencias

`validarLote` se construye sobre `medirLote` y una prueba verifica que coinciden. En el barrido de F8 el redondeo decide de que lado cae cada borde.
