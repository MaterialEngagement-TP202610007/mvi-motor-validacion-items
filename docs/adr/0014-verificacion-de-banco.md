# ADR-0014: Verificacion de banco como endpoint propio

Estado: aceptada. Fase: F5.

## Contexto

En los items generados, una dimension puede caer sistematicamente en la misma posicion. El sesgo solo se ve sobre el banco completo y no es atribuible a ningun item.

## Decision

`verificarBanco` en el nucleo y `POST /banco/verificar` en la capa HTTP. Se reporta la matriz dimension por posicion, las alertas que superan el umbral y el valor esperado bajo orden aleatorio, calculado con la proporcion real de declaraciones, p(X)(n - 2)/n + (1 - p(X))/n, junto con la referencia de 1/3. Por debajo de `minimoItems` la matriz se entrega sin alertas. La configuracion va en una seccion `banco` del catalogo, separada de `reglas`.

## Alternativas descartadas

- Seccion del resumen de `POST /validar`: su campo `banco` solo trae enunciados, un lote es demasiado pequeno para que la proporcion signifique algo, y mezclaria una propiedad del banco con la aprobacion de items.
- Umbral relativo al valor esperado: el criterio pedido es una proporcion maxima absoluta; el valor esperado se reporta para comparar.

## Consecuencias

El endpoint solo exige las dimensiones de cada item y excluye, reportandolos, los items con otro numero de opciones.
