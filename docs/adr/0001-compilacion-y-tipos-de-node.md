# ADR-0001: Compilacion con tsc y declaraciones de Node escritas a mano

Estado: aceptada. Fase: F0.

## Contexto

El servicio se escribe en TypeScript, la unica dependencia de desarrollo permitida es `typescript` y en produccion no puede haber ninguna. Para comprobar tipos contra la libreria estandar de Node hacen falta declaraciones de sus modulos.

## Decision

Se compila con `tsc` a `dist/` y en produccion se ejecuta JavaScript ya compilado. Las declaraciones de Node se escriben a mano en `tipos/node.d.ts`, limitadas a lo que el proyecto usa, y `tsconfig.json` fija `types: []` para que no entre ninguna declaracion externa. Una prueba falla si aparece una dependencia de produccion o una de desarrollo distinta de `typescript`.

## Alternativas descartadas

- `@types/node`: es una segunda dependencia de desarrollo y la restriccion admite solo `typescript`.
- Eliminacion de tipos en tiempo de ejecucion (type stripping de Node): obliga a transformar en cada arranque, limita la sintaxis admitida y sigue necesitando declaraciones para comprobar tipos.
- JavaScript con comentarios JSDoc: pierde la comprobacion estricta que protege los campos opcionales y los accesos por indice de datos que llegan en JSON.

## Consecuencias

Cada API nueva de Node debe declararse antes de usarse. Las declaraciones pueden divergir de la API real; el riesgo se acota porque solo cubren un subconjunto pequeno y las pruebas ejercitan cada llamada.
