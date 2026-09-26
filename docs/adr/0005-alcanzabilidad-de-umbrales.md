# ADR-0005: Alcanzabilidad de umbrales derivada analiticamente

Estado: aceptada. Fase: F2.

## Contexto

Un umbral fuera del recorrido posible de su medida desactiva la regla en silencio o la hace disparar siempre. El verificador debe detectarlo sin evaluar items.

## Decision

Para cada regla se deriva el recorrido de su medida y se clasifica el umbral como fuera de rango o inalcanzable:

- R5: la desviacion relativa respecto a la media con n opciones tiene supremo n - 1, no alcanzado porque toda opcion mide al menos una unidad.
- R6: la categoria dominante agrupa al menos 1/n de las opciones.
- R7 y R8: la similitud esta en [0, 1].
- R2: con coeficientes no negativos el indice no supera `constante - 100 * silabas`, porque toda palabra tiene al menos una silaba.
- Banco: la mayor proporcion de una posicion es al menos 1/3.

## Alternativas descartadas

- No comprobar: un umbral inalcanzable pasaria como calibracion valida.
- Comprobar empiricamente contra items de muestra: requiere datos y deja de ser un analisis estatico.

## Consecuencias

Los bordes se prueban exactamente (por ejemplo 2.99 frente a 3 con cuatro opciones). Los umbrales permisivos pero alcanzables no son inalcanzables; su tratamiento esta en ADR-0018.
