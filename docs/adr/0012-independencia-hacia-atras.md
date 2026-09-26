# ADR-0012: R8 compara solo con los items anteriores del lote

Estado: aceptada. Fase: F5.

## Contexto

Un generador puede producir varios items casi identicos en una tanda. R8 compara el enunciado con el banco y con el resto del lote.

## Decision

Cada item se compara con el banco completo y con los items anteriores del lote. De dos items casi identicos se rechaza el segundo.

## Alternativas descartadas

- Comparar con todos los demas items: se rechazarian ambos y el generador perderia los dos.
- Conservar el mejor de cada grupo de duplicados: exige un criterio de calidad entre items que el motor no tiene.

## Consecuencias

El resultado depende del orden de los items en la peticion; quien integra debe enviarlos en un orden estable.
