# ADR-0011: Composicion de dimensiones derivada del catalogo

Estado: aceptada. Fase: F4.

## Contexto

El instrumento reparte las opciones asi: la dimension declarada aparece en dos opciones y cada una de las otras dos en una. El numero de opciones debe seguir siendo configurable. La comprobacion no deriva de la literatura de construccion de items.

## Decision

La dimension declarada debe tener `opcionesPorItem - 2` opciones y cada otra dimension una; con cuatro opciones da 2+1+1 y con tres 1+1+1. Es una comprobacion con severidad bloqueante fija, fuente literal "Diseno del instrumento; no deriva de la literatura de construccion de items" y `origen: "instrumento"`, frente a `origen: "literatura"` de las nueve reglas. Solo se evalua si el numero de opciones coincide con el catalogo.

## Alternativas descartadas

- Fijar 2+1+1 en el codigo: `opcionesPorItem` dejaria de ser configurable en la practica.
- Hacer la composicion configurable: convertiria el diseno del instrumento en un parametro de calibracion.
- Evaluarla con cualquier numero de opciones: contaria dos veces el defecto que ya reporta R5.

## Consecuencias

`GET /reglas` y `GET /salud` muestran por separado las comprobaciones sin respaldo bibliografico.
