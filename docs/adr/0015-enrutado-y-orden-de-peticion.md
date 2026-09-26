# ADR-0015: Tabla de enrutado exacta y orden ruta, autenticacion, cuerpo

Estado: aceptada. Fase: F6.

## Contexto

El servidor se construye sobre `node:http` sin frameworks. Hay cinco rutas fijas, sin parametros, y el cuerpo tiene un limite de tamano.

## Decision

El enrutado es una tabla de `{ metodo, ruta, autenticada, manejador }` con coincidencia exacta; la query string se ignora. Una ruta desconocida da 404 y un metodo no admitido 405 con `Allow`. Cada peticion resuelve primero la ruta, despues la autenticacion y al final lee el cuerpo, que exige `application/json` (415), cuenta bytes a medida que llegan y corta con 413 al superar el limite, tambien sin `Content-Length`.

## Alternativas descartadas

- Framework de servidor: excluido por la restriccion de dependencias.
- Rutas con patrones o expresiones regulares: no hay parametros de ruta que lo justifiquen.
- Leer el cuerpo antes de autenticar: un cliente sin token podria ocupar memoria hasta el limite y recibiria un 400 en lugar de un 401.
- Confiar solo en `Content-Length`: un cuerpo enviado por partes no la declara.

## Consecuencias

Quien integra distingue por el codigo HTTP si fallo la ruta, el metodo, el token, el tipo de contenido, el tamano o el contenido.
