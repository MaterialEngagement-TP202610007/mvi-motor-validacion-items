# ADR-0002: Interprete JSON propio por descenso recursivo

Estado: aceptada. Fase: F1.

## Contexto

El catalogo y los cuerpos HTTP son JSON. Un error en el catalogo debe indicar exactamente entrada y campo, y una clave repetida en el catalogo cambiaria la calibracion sin que nadie lo note.

## Decision

`src/nucleo/json.ts` implementa un interprete por descenso recursivo que sigue la gramatica JSON: una funcion por produccion (valor, objeto, lista, cadena, numero, literal). Reporta linea y columna en todos los errores, rechaza claves duplicadas, limita la profundidad de anidamiento y crea las propiedades con `defineProperty`, de modo que una clave `__proto__` no altera el prototipo. Lo usan el cargador del catalogo y la capa HTTP.

## Alternativas descartadas

- `JSON.parse`: acepta claves duplicadas quedandose con la ultima; sus mensajes a veces no traen posicion, estan en ingles y pueden incluir el documento completo.
- Generador de analizadores: introduce una herramienta o dependencia para una gramatica pequena.
- Automata dirigido por tabla: mas codigo y menos legible que el descenso recursivo, que refleja la gramatica uno a uno.

## Consecuencias

El interprete es codigo propio que hay que probar; las pruebas comparan su resultado con `JSON.parse` en documentos validos y cubren cada error con su posicion.
