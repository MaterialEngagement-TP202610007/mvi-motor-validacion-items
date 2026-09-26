# ADR-0003: Catalogo en dos tipos, crudo y verificado

Estado: aceptada. Fases: F1 y F2.

## Contexto

La validacion del catalogo tiene dos niveles: estructura (tipos, campos conocidos) y contenido (reglas presentes, umbrales coherentes, dimensiones con marcadores). `POST /catalogo/verificar` debe reportar las ausencias de contenido como hallazgos, no como errores de forma.

## Decision

El esquema produce un `CatalogoCrudo` con tipos correctos pero campos que pueden faltar. El verificador estatico lo analiza y, si no hay errores, produce un `Catalogo` completo con las reglas indexadas por id y sus parametros tipados. El motor solo acepta `Catalogo`. El esquema acumula todos los errores con su ruta exacta y rechaza campos desconocidos.

## Alternativas descartadas

- Un solo tipo con campos opcionales: cada regla tendria que volver a comprobar su configuracion al evaluar.
- Una sola pasada que mezcle forma y contenido: impediria distinguir un catalogo mal escrito de uno incompleto y complicaria los mensajes.
- Detenerse en el primer error: obliga a corregir y reintentar una vez por cada fallo.

## Consecuencias

El compilador impide evaluar items contra un catalogo sin verificar. Un mismo formato de hallazgo `{ tipo, ruta, detalle, severidad }` sirve para el arranque y para el endpoint de verificacion.
