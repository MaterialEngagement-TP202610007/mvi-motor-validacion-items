# ADR-0004: Marcador PENDIENTE para valores de calibracion

Estado: aceptada. Fase: F1.

## Contexto

El catalogo por defecto necesita valores que solo el autor puede fijar: marcadores de cada dimension, rangos de legibilidad, vocabulario por nivel, coeficientes y varios umbrales. Ninguno debe inventarse.

## Decision

Cualquier valor del catalogo puede ser el texto literal `"PENDIENTE"`. El esquema lo reconoce como error propio, distinto de un error de tipo, y lo reporta con su ruta. Con el catalogo por defecto sin completar, el servicio no arranca y lista cada ruta pendiente. En la entrada de items `"PENDIENTE"` es un texto mas.

## Alternativas descartadas

- Omitir el campo o usar `null`: no se distingue de una errata y tienta a aplicar un valor por defecto.
- Valores provisionales numericos: el servicio funcionaria con una calibracion inventada.
- Comentarios en el JSON: el formato no los admite.

## Consecuencias

El catalogo versionado documenta por si mismo que falta calibrar, y una prueba fija la lista exacta de rutas pendientes.
