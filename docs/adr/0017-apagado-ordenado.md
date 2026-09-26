# ADR-0017: Apagado ordenado con plazo

Estado: aceptada. Fase: F6.

## Contexto

La plataforma de despliegue envia SIGTERM al reiniciar o suspender el servicio y, pasado un plazo, termina el proceso por la fuerza.

## Decision

Ante SIGTERM o SIGINT el servidor deja de aceptar conexiones, cierra las ociosas, responde con `Connection: close` y espera a las peticiones en curso. Si alguna no termina en 10 segundos, corta todas las conexiones. El proceso sale con 0 si el apagado fue ordenado y con 1 si hubo que forzarlo.

## Alternativas descartadas

- Salir de inmediato: corta peticiones que ya se estaban atendiendo.
- Esperar sin plazo: la plataforma terminaria el proceso por la fuerza y se perderian las respuestas pendientes sin registro.

## Consecuencias

El plazo deja margen dentro de la espera de la plataforma. Las pruebas cubren el caso ordenado, con una peticion enviada a medias durante el apagado, y el forzado.
