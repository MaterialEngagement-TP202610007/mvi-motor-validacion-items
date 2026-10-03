# ADR-0018: Avisos para reglas neutralizables desde el catalogo

Estado: aceptada. Fase: auditoria posterior a F6.

## Contexto

Ninguna de las nueve reglas puede omitirse ni apagarse con un campo, pero un umbral extremo o una severidad de advertencia puede dejarla sin efecto sin que el verificador lo senale, porque el umbral sigue siendo alcanzable.

## Decision

El verificador emite dos avisos que no invalidan el catalogo: `regla-no-bloqueante` para cada regla con severidad advertencia y `umbral-permisivo` cuando el umbral supera el valor que fija la propia definicion de la regla (0 en R3, "toda palabra"; 2 en R4, "doble negacion"). Desde [ADR-0025](0025-r3-en-dos-bandas.md) el umbral de R3 es una tolerancia y el catalogo por defecto lo emite como aviso esperado. Para R1 y para el limite inferior de R2 no hay cota derivable de la definicion y no se impone ninguna; sus valores quedan visibles en `GET /reglas`.

## Alternativas descartadas

- Rechazar estos catalogos: quitaria al autor decisiones de calibracion legitimas, como que R6 sea advertencia.
- No avisar: la neutralizacion de una regla pasaria desapercibida.
- Imponer cotas para R1 y R2: seria calibracion inventada.

## Consecuencias

El catalogo por defecto produce un aviso esperado, porque R6 tiene severidad advertencia. Los avisos se muestran al arrancar y en `POST /catalogo/verificar`.
