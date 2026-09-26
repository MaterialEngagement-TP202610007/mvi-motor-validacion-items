# ADR-0006: Normalizacion que conserva las tildes

Estado: aceptada. Fase: F3.

## Contexto

Vocabulario, marcadores, palabras funcionales y similitud comparan palabras normalizadas. Hay que decidir si "á" y "a" son el mismo caracter.

## Decision

La normalizacion aplica NFC, minusculas con reglas del espanol y recorte de espacios, y conserva tildes y dieresis.

## Alternativas descartadas

- Plegar tildes: confunde pares que la tilde distingue (el / él, tu / tú, esta / está, si / sí). "está", verbo de contenido, pasaria por "esta", determinante funcional, y saldria del control de vocabulario.
- Hacer el plegado configurable: agrega una opcion de calibracion cuyo efecto sobre las demas reglas es dificil de auditar.

## Consecuencias

Una palabra escrita sin su tilde se trata como una forma distinta y R3 la marca fuera de vocabulario, lo que coincide con tratarla como falta ortografica.
