# ADR-0020: Despliegue en Render sin estado y arranque directo con node

Estado: aceptada. Fase: F7.

## Contexto

El servicio se despliega como servicio web en el plan gratuito de Render, con runtime Node y sin Dockerfile. El sistema de archivos es efimero, el servicio se suspende tras un periodo sin trafico y la plataforma envia SIGTERM antes de detener el proceso. El catalogo por defecto conserva valores PENDIENTE que impiden arrancar.

## Decision

`render.yaml` define un unico servicio web: build con `npm ci --include=dev && npm run build`, arranque con `node dist/src/main.js`, comprobacion de salud en `/salud` y el token generado por Render (`generateValue`), de modo que ningun secreto vive en el repositorio. La version de Node la fija `.node-version`. El catalogo viaja en el repositorio y se lee al arrancar. El servicio no se crea en Render hasta completar la calibracion.

## Alternativas descartadas

- `npm start` como comando de arranque: interpone npm entre la plataforma y el proceso; la entrega de SIGTERM y el codigo de salida dependen de como npm la reenvie, y el apagado ordenado podria no ejecutarse.
- `npm ci` sin `--include=dev`: si el build corre con `NODE_ENV=production`, npm omite `typescript` y la compilacion falla.
- Ejecutar las pruebas en el build: las de arranque abren procesos y puertos, fragiles en el entorno de build; se ejecutan antes de cada commit.
- Token fijado en `render.yaml` o en el repositorio: expondria el secreto a cualquiera con acceso al codigo.
- Catalogo en almacenamiento externo o en disco persistente: agrega estado y un servicio de terceros a un despliegue que puede ser sin estado.
- Desplegar con el catalogo de prueba mientras tanto: pondria en produccion valores ficticios.

## Consecuencias

El primer despliegue falla por diseno mientras haya valores PENDIENTE. Tras una suspension, la primera peticion espera a que la plataforma reactive el contenedor; el arranque del servicio en si es de milisegundos.
