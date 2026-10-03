# Guia de uso del motor de validacion de items (mvi)

Esta guia es para quien se incorpora al proyecto sin haber trabajado en este repositorio. Explica que hace el motor, como probarlo, como integrarlo en el backend, como calibrarlo y como evaluarlo. El detalle tecnico completo esta en el [README](../README.md) y las decisiones de implementacion en [docs/adr/](adr/).

## Que problema resuelve

El cuestionario de estilos de aprendizaje VAK se alimenta de items generados automaticamente (Gemini). Un item generado puede estar mal construido de muchas formas: un enunciado demasiado largo o dificil para el grado, palabras que un alumno de 6to no conoce, una doble negacion, opciones muy desiguales o casi identicas entre si, un enunciado que repite otro del banco, o una opcion que no expresa la dimension (visual, auditiva o kinestesica) que dice representar. El motor es un filtro que se aplica despues de generar y antes de guardar: recibe los items, les aplica un conjunto de reglas con respaldo bibliografico y responde cuales se aprueban y por que se rechazan los demas. Los items no tienen respuesta correcta: cada opcion es una preferencia valida, asi que el motor no revisa claves ni distractores.

## Que revisa

Nueve reglas de construccion de items y una comprobacion propia del instrumento. Las fuentes son las que figuran en el catalogo, tal cual.

| Regla | Que comprueba | Fuente |
| --- | --- | --- |
| `longitud-enunciado` (R1) | El enunciado no pasa del maximo de palabras del nivel (30 en el nivel 6). | Haladyna, Downing y Rodriguez (2002), pautas 13 y 16; Moreno, Martinez y Muniz (2015), directriz 5 |
| `legibilidad-nivel` (R2) | El enunciado es facil de leer para el grado: indice de Fernandez Huerta entre 70 y 120. No se mide en enunciados de menos de 20 palabras. | Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1; formula de Fernandez Huerta (1959) |
| `vocabulario-nivel` (R3) | Todas las palabras con contenido del enunciado y de las opciones estan en el vocabulario del nivel. Hasta 5 palabras fuera de el solo advierten; con mas de 5 el item se rechaza. | Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1 |
| `redaccion-positiva` (R4) | No hay doble negacion (bloquea); una negacion simple solo se advierte. | Haladyna et al. (2002), pautas 17 y 27; Moreno et al. (2015), directrices 5 y 8 |
| `longitud-opciones` (R5) | Ninguna opcion es mucho mas larga o mas corta que las demas, y hay 4 opciones. | Haladyna et al. (2002), pauta 24; Moreno et al. (2015), directriz 9, cuestiones 9.6 y 9.8 |
| `homogeneidad-opciones` (R6) | Las opciones empiezan con la misma estructura gramatical (por ejemplo, todas con gerundio). Solo advierte. | Haladyna et al. (2002), pauta 23; Moreno et al. (2015), directriz 9, cuestion 9.4 |
| `exclusividad-opciones` (R7) | Ningun par de opciones dice practicamente lo mismo. | Haladyna et al. (2002), pauta 22; Moreno et al. (2015), directriz 9, cuestion 9.2 |
| `independencia-banco` (R8) | El enunciado no repite uno del banco ni uno anterior del mismo lote. | Haladyna et al. (2002), pauta 4; Moreno et al. (2015), directriz 6, cuestion 6.1 |
| `correspondencia-dimension` (R9) | Cada opcion contiene palabras propias de su dimension (por ejemplo "esquema" para V, "escuchar" para A, "manipular" para K). | Haladyna et al. (2002), pauta 1; Moreno et al. (2015), directriz 4, cuestion 4.1 |
| `composicion-dimensiones` | La dimension declarada tiene 2 opciones y cada una de las otras dos tiene 1. | Diseno del instrumento; no deriva de la literatura de construccion de items |

Todas bloquean salvo R6, que es heuristica y solo advierte. Un item se rechaza si dispara al menos una regla bloqueante.

## Que no revisa

- Repeticion tematica: R8 compara palabras, no ideas. Dos items con la misma situacion y otra redaccion pasan.
- Formas de palabras no vistas: R3 compara formas exactas, sin lematizar. El vocabulario del nivel 6 se derivo de 44 items aprobados y se amplio por flexion regular ([ADR-0026](adr/0026-expansion-flexiva-del-vocabulario.md)): "clara" o "haciendo" ya estan, pero dejara fuera palabras apropiadas que no aparecian en ellos ("dibujar", "complejo") y los verbos irregulares. Hasta 5 de esas palabras distintas se reportan como advertencia y el item se aprueba; con 6 o mas se rechaza ([ADR-0025](adr/0025-r3-en-dos-bandas.md)).
- Legibilidad de enunciados cortos (menos de 20 palabras) y de las opciones: la formula es inestable en textos breves.
- Negaciones implicitas: prefijos ("imposible", "desconocer"), la litote ("no dejo de") y "sin".
- La gramatica fina: R6 clasifica solo la palabra inicial de cada opcion y no distingue verbos conjugados de sustantivos.
- Sinonimos: R7 y R8 no saben que "ver" y "viendo" estan relacionados.
- La calidad psicometrica del item: si mide bien el estilo de aprendizaje se decide con jueces y con datos de aplicacion, no con el motor.

## Probarlo en local

Requisitos: Node 22 o posterior. El proyecto no tiene dependencias de produccion; `npm ci` solo instala `typescript`.

```
npm ci
npm run build
npm test
```

Arranque con el catalogo por defecto (`catalogos/vak-primaria.json`):

```
export MVI_TOKEN=token-local-de-prueba-0123456789abcdef
PORT=3000 node dist/src/main.js
```

Salida esperada:

```
advertencia del catalogo: reglas[5].severidad: "homogeneidad-opciones" tiene severidad advertencia: se evalua pero no puede rechazar items [regla-no-bloqueante]
mvi escuchando en el puerto 3000; catalogo 0.2.0 (.../catalogos/vak-primaria.json)
```

Con el servicio en marcha puedes explorar y probar los endpoints desde el navegador en `http://localhost:3000/docs` (Swagger UI; pulsa **Authorize** y pega tu `MVI_TOKEN`). La especificacion OpenAPI esta en `http://localhost:3000/openapi.json`. Ambas rutas son publicas, y la pagina necesita acceso a internet para cargar Swagger UI desde un CDN.

La advertencia es esperada: recuerda que R6 no bloquea. Variables de entorno: `MVI_TOKEN` (obligatoria), `PORT` (3000), `MVI_CATALOGO` (otro catalogo) y `MVI_LIMITE_CUERPO_BYTES` (1 MiB).

Las respuestas de esta seccion son reales, obtenidas con el catalogo 0.2.0. Los items de ejemplo son inventados para esta guia; algunas respuestas largas van en extracto.

### GET /salud

Sin autenticacion; es el que usa la plataforma para saber si el servicio esta vivo.

```
curl -s http://localhost:3000/salud
```

```
{"estado":"ok","versionCatalogo":"0.2.0","reglasActivas":{"reglas":9,"comprobacionesInstrumento":1,"verificacionesBanco":1},"tiempoActivoSegundos":0}
```

### POST /validar

El endpoint principal. Guarda el cuerpo en `validar.json`:

```
{
  "items": [
    {
      "id": "g-001",
      "modelo": "gemini",
      "enunciado": "En clase de ciencias, ¿cómo prefieres aprender un tema nuevo?",
      "dimensionDeclarada": "V",
      "nivel": 6,
      "opciones": [
        { "texto": "Observando un esquema con colores en la pizarra", "dimension": "V" },
        { "texto": "Observando mapas y diagramas en un panel grande", "dimension": "V" },
        { "texto": "Escuchando una explicación con voz alta en el grupo", "dimension": "A" },
        { "texto": "Manipulando piezas y bloques con mis propias manos", "dimension": "K" }
      ]
    },
    {
      "id": "g-002",
      "enunciado": "En clase de ciencias, ¿cómo prefieres aprender un tema nuevo con tu grupo?",
      "dimensionDeclarada": "K",
      "nivel": 6,
      "opciones": [
        { "texto": "Observando un esquema con colores en la pizarra", "dimension": "V" },
        { "texto": "Escuchando una explicación con voz alta en el grupo", "dimension": "A" },
        { "texto": "Manipulando piezas y bloques con mis propias manos", "dimension": "K" },
        { "texto": "Construyendo una maqueta con arcilla y madera", "dimension": "K" }
      ]
    }
  ],
  "banco": ["Cuando trabajas en equipo, ¿qué prefieres hacer primero?"]
}
```

```
curl -s -X POST http://localhost:3000/validar \
  -H "Authorization: Bearer $MVI_TOKEN" -H "Content-Type: application/json" \
  --data @validar.json
```

Respuesta (en `porRegla` se omiten las ocho claves con cero, que la respuesta real siempre incluye):

```
{
  "resultados": [
    { "id": "g-001", "indice": 0, "aprobado": true, "violaciones": [] },
    { "id": "g-002", "indice": 1, "aprobado": false, "violaciones": [
        { "reglaId": "independencia-banco",
          "mensaje": "enunciado similar por jaccard a: lote[0] (0.875)",
          "valorMedido": 0.875, "umbral": 0.5, "severidad": "bloqueante" } ] }
  ],
  "resumen": { "total": 2, "aprobados": 1, "rechazados": 1,
    "porRegla": { "independencia-banco": { "bloqueantes": 1, "advertencias": 0 }, ... } },
  "avisos": [ { "ruta": "items[0].modelo", "mensaje": "campo desconocido, se ignora" } ],
  "versionCatalogo": "0.2.0"
}
```

Como leerla:

- `g-001` pasa todas las reglas.
- `g-002` se rechaza porque su enunciado es casi identico al de `g-001`, que va antes en el mismo lote. De dos casi iguales se rechaza el segundo, asi que el orden de los items importa.
- El campo `modelo` no forma parte del contrato. No es un error: se ignora y se informa en `avisos`, para que el backend pueda enviar metadatos de su generador.

Si el item de ejemplo usara "voz firme" en lugar de "voz alta", se aprobaria con una advertencia: `vocabulario-nivel: 1 palabra(s) fuera del vocabulario del nivel 6 (tolerancia 5): "firme"`. Solo se rechazaria si hubiera 6 o mas palabras fuera del vocabulario.

### GET /reglas

Describe el catalogo activo: `version`, `opcionesPorItem`, `marcadores`, `niveles`, `reglas`, `banco` y `fundamentosLengua`. Sirve para auditar un rechazo: cada regla trae su umbral, severidad y fuente. Extracto:

```
curl -s http://localhost:3000/reglas -H "Authorization: Bearer $MVI_TOKEN"
```

```
{ "version": "0.2.0", "opcionesPorItem": 4, ...,
  "niveles": [ { "nivel": 6, "maxPalabrasEnunciado": 30, "rangoLegibilidad": { "min": 70, "max": 120 }, "vocabulario": [ ...12068 formas... ] } ],
  "reglas": [ ...,
    { "id": "exclusividad-opciones", "descripcion": "Ningun par de opciones supera el umbral de similitud.",
      "umbral": 0.55, "severidad": "bloqueante",
      "fuente": "Haladyna et al. (2002), pauta 22; Moreno et al. (2015), directriz 9, cuestion 9.2",
      "parametros": { "medida": "solapamiento" }, "origen": "literatura" },
    ...,
    { "id": "composicion-dimensiones",
      "umbral": "opcionesPorItem - 2 opciones de la dimension declarada y 1 de cada una de las otras dos",
      "severidad": "bloqueante",
      "fuente": "Diseno del instrumento; no deriva de la literatura de construccion de items",
      "parametros": {}, "origen": "instrumento" } ],
  "fundamentosLengua": [ { "tema": "silabeo", "usadoEn": ["legibilidad-nivel"], ... }, ... ] }
```

### POST /catalogo/verificar

Revisa un catalogo sin evaluar items. Responde siempre 200 con `{ valido, hallazgos }`. Con el catalogo por defecto:

```
curl -s -X POST http://localhost:3000/catalogo/verificar \
  -H "Authorization: Bearer $MVI_TOKEN" -H "Content-Type: application/json" \
  --data @catalogos/vak-primaria.json
```

```
{"valido":true,"hallazgos":[{"tipo":"regla-no-bloqueante","ruta":"reglas[5].severidad","detalle":"\"homogeneidad-opciones\" tiene severidad advertencia: se evalua pero no puede rechazar items","severidad":"advertencia"}]}
```

Con el mismo catalogo y el umbral de `exclusividad-opciones` cambiado a 1.5:

```
{"valido":false,"hallazgos":[{"tipo":"regla-no-bloqueante","ruta":"reglas[5].severidad","detalle":"\"homogeneidad-opciones\" tiene severidad advertencia: se evalua pero no puede rechazar items","severidad":"advertencia"},{"tipo":"regla-inalcanzable","ruta":"reglas[6].umbral","detalle":"la similitud nunca supera 1; un umbral de 1.5 no puede dispararse","severidad":"error"}]}
```

### POST /banco/verificar

Revisa el banco completo, no items sueltos: detecta si una dimension cae demasiado a menudo en la misma posicion. Cada item solo necesita `dimensionDeclarada` y la `dimension` de sus opciones. Ejemplo con 21 items en los que K siempre va en la ultima posicion (matriz en extracto):

```
curl -s -X POST http://localhost:3000/banco/verificar \
  -H "Authorization: Bearer $MVI_TOKEN" -H "Content-Type: application/json" \
  --data @banco.json
```

```
{ "total": 21, "analizados": 21, "excluidos": [], "suficiente": true, "minimoItems": 20, "umbral": 0.5,
  "declaraciones": { "V": 0.3333, "A": 0.3333, "K": 0.3333 },
  "esperado": { "V": 0.3333, "A": 0.3333, "K": 0.3333 }, "referencia": 0.3333,
  "matriz": [ { "posicion": 1, "V": { "conteo": 14, "proporcion": 0.6667 }, "A": { "conteo": 7, "proporcion": 0.3333 }, "K": { "conteo": 0, "proporcion": 0 } },
              ...,
              { "posicion": 4, "V": { "conteo": 0, "proporcion": 0 }, "A": { "conteo": 0, "proporcion": 0 }, "K": { "conteo": 21, "proporcion": 1 } } ],
  "alertas": [
    { "dimension": "V", "posicion": 1, "proporcion": 0.6667, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" },
    { "dimension": "A", "posicion": 2, "proporcion": 0.6667, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" },
    { "dimension": "K", "posicion": 4, "proporcion": 1, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" } ],
  "mensaje": "3 alerta(s) de distribucion posicional sobre 21 items",
  "avisos": [], "versionCatalogo": "0.2.0" }
```

Con orden aleatorio, cada dimension deberia aparecer en cada posicion alrededor de 1/3 de las veces (`esperado`). Con menos de 20 items (`minimoItems`), la matriz se entrega sin alertas y `suficiente` es falso.

### Errores

Todos tienen la forma `{ "error": { "codigo", "mensaje", "detalles"? } }`. Sin token:

```
curl -s -X POST http://localhost:3000/validar -H "Content-Type: application/json" -d '{}'
```

```
{"error":{"codigo":"no-autorizado","mensaje":"token ausente: se esperaba la cabecera Authorization: Bearer <token>"}}
```

La lista completa de codigos (400, 401, 404, 405, 413, 415, 500) esta en el README.

## Integrarlo desde el backend

El motor va entre la generacion y el guardado:

1. Gemini genera uno o varios items.
2. El backend los envia a `POST /validar` con la cabecera `Authorization: Bearer <MVI_TOKEN>`.
3. Si un item vuelve con `aprobado: true`, el backend lo guarda en el banco.
4. Si vuelve con `aprobado: false`, el backend lo descarta o pide a Gemini que lo regenere. Los `mensaje` de las violaciones sirven como indicacion para el reintento. Conviene limitar el numero de reintentos por item.

El banco de duplicados viaja en cada peticion. El servicio no guarda estado, no tiene base de datos y no recuerda peticiones anteriores. Para que R8 detecte repeticiones contra lo ya aprobado, el backend envia en `banco` los enunciados de los items que ya estan en el banco. Los items del mismo lote se comparan ademas entre si, en el orden en que se envian, asi que ese orden debe ser estable.

Si el motor no responde:

- En el plan gratuito de Render el servicio se suspende tras un periodo sin trafico, y la primera peticion espera a que se reactive. Usa un tiempo de espera amplio para esa primera peticion, o llama antes a `GET /salud` para despertarlo.
- Ante un tiempo de espera agotado o un 5xx, reintenta con espera creciente. Un 500 trae `detalles.idPeticion`, que coincide con el registro del servidor.
- Mientras el motor no responda, no guardes items sin validar como aprobados: dejalos pendientes y validalos cuando vuelva.
- Un 400 no se arregla reintentando: `detalles` indica que campo del item o del catalogo no cumple el contrato, con su ruta. Un 401 es un problema de configuracion del token.

Consecuencia practica del catalogo actual: R1 fija un maximo de 30 palabras en el enunciado. En la evaluacion, 29 de los 44 items aprobados por jueces lo superan, porque usan escenarios narrativos largos. Si Gemini genera ese formato, la mayoria de sus items se rechazaran por R1 hasta que se acorte el formato o se recalibre el maximo.

## Calibrarlo

Todo lo que se puede ajustar esta en el catalogo, un JSON en `catalogos/vak-primaria.json`. El codigo no contiene umbrales. El catalogo tiene:

- `marcadores`: palabras propias de V, A y K que usa R9.
- `opcionesPorItem`: 4.
- `niveles`: por cada nivel, el maximo de palabras del enunciado (R1), el rango de legibilidad (R2) y el vocabulario permitido (R3). El umbral de R3 es la tolerancia: hasta ese numero de palabras fuera del vocabulario solo advierte (hoy 5).
- `reglas`: umbral, severidad, fuente y parametros de cada regla (coeficientes de legibilidad, listas de negacion, listas gramaticales, medida de similitud).
- `banco`: umbral y `minimoItems` de la verificacion de banco.

Cada valor esta justificado en [docs/metodo/](metodo/): marcadores, vocabulario, nivel 6, tolerancia de R3 y umbrales de R5 a R8.

Para cambiar el catalogo:

1. Edita una copia.
2. Verificala con `POST /catalogo/verificar`, que detecta errores de estructura, umbrales fuera de rango o que nunca podrian disparar, marcadores repetidos entre dimensiones y niveles incompletos, entre otros. Un campo desconocido en el catalogo es un error, porque casi siempre es una errata.
3. Pruebala sin redesplegar: `POST /validar` y `POST /banco/verificar` aceptan un campo `catalogo` con un catalogo completo, que se verifica y se usa solo en esa peticion. Por ejemplo, con el cuerpo de `validar.json` mas un catalogo igual al activo pero con el umbral de `independencia-banco` en 0.9, `g-002` pasa a aprobarse y la respuesta lleva `"versionCatalogo": "0.4.0-prueba-r8"`. Sin servidor: `npm run probar -- items.json --catalogo ruta/al/catalogo.json`.
4. Cuando el catalogo este decidido, cambia `version`, que aparece en todas las respuestas, y commitealo. El servicio lo carga al arrancar y no arranca si es invalido.

## Evaluar el motor

La evaluacion mide si las reglas detectan lo que deben y no disparan donde no deben. Corre sobre el nucleo, sin pasar por la API:

```
npm run build
npm run evaluar -- --catalogo catalogos/vak-primaria.json
```

Los conjuntos van en `datos/`, que no se sube al repositorio porque proviene del instrumento:

- positivos: items aprobados por jueces. Ninguna regla deberia disparar.
- negativos construidos: copias de items aprobados con un unico defecto introducido a proposito. Solo deberia disparar la regla rota.
- lote crudo: items generados sin filtrar. Se describe, sin etiquetas.

Los resultados quedan en `evaluacion/resultados/<fecha>/`: `resumen.txt` con todas las tablas, mas CSV por regla, por item y del barrido.

Que significan las metricas, por regla:

- VP: la regla dispara y debia disparar.
- FP: dispara y no debia.
- VN: no dispara y no debia.
- FN: no dispara y debia.
- Precision, VP / (VP + FP): de las veces que la regla dispara, cuantas acierta.
- Recall, VP / (VP + FN): de los defectos que existen, cuantos detecta.
- F1: media armonica de precision y recall.
- Tasa FP: proporcion de items sin el defecto sobre los que la regla dispara igualmente. En positivos, es la tasa de rechazo indebido.
- FP heredados: falsos positivos de un negativo construido en los que la regla tambien dispara sobre su item base. El defecto ya estaba en el item aprobado; no es un error de la regla sobre el defecto construido.
- n/d: la metrica no esta definida porque su denominador es cero. Por ejemplo, el recall en positivos, donde no hay defectos que detectar.

El barrido de umbrales repite la evaluacion de R5 a R8 para cada valor de un rango y muestra en que valores la regla separa mejor positivos de negativos; con el se fijaron los umbrales actuales. La verificacion de banco se describe para varios umbrales. `npm run latencia` mide aparte el tiempo de respuesta de `POST /validar`, en local o contra un servicio desplegado (`--url` y `--token`).
