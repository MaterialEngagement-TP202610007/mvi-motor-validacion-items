# mvi

Motor de validacion de items para cuestionarios de estilos de aprendizaje VAK (visual, auditivo, kinestesico) en espanol. Es un servicio HTTP que evalua cada item contra nueve reglas de construccion de items y una comprobacion del diseno del instrumento, y que analiza la distribucion posicional de las dimensiones en un banco completo. Cualquier aplicacion puede consumirlo por HTTP, con independencia de su stack y de su generador de items.

Los items no tienen respuesta correcta: cada opcion representa una preferencia y todas son igualmente validas. El motor no asume clave, distractores ni pistas.

Para empezar a usarlo o integrarlo sin conocer el repositorio: [docs/GUIA-DE-USO.md](docs/GUIA-DE-USO.md). Para su papel dentro de la plataforma MathE y la integracion con su backend: [docs/INTEGRACION-MATHE.md](docs/INTEGRACION-MATHE.md).

## Alcance

- Solo VAK en espanol. Las dimensiones V, A y K, las nueve reglas y el idioma estan fijados en el codigo; el servicio no sirve para otros modelos de estilos de aprendizaje ni para otros instrumentos de preferencia.
- Es configurable en el catalogo (`catalogos/vak-primaria.json`): marcadores lexicos de cada dimension, umbrales y parametros de cada regla, niveles con su rango de legibilidad y su vocabulario, y numero de opciones por item.
- El alcance calibrado es un banco unico de items que se aplica tanto a 6to de primaria como a 1ro de secundaria. Como el mismo item llega a ambos grados, la legibilidad y el vocabulario se calibran al grado menor: el catalogo por defecto tiene un solo nivel, el 6, y todos los items se envian con `nivel: 6`.
- El motor admite varios niveles, cada uno con su maximo de palabras, su rango de legibilidad y su vocabulario, aunque este catalogo use uno solo. Aplicarlo a bancos distintos por grado, o a otros grados, requiere derivar para cada nivel su vocabulario y su rango de legibilidad.

## Instalacion y ejecucion

Requisitos: Node 22 o posterior.

```
npm ci
npm run build
npm test
```

Para arrancar en local con el catalogo por defecto (`catalogos/vak-primaria.json`):

```
export MVI_TOKEN=token-local-de-prueba-0123456789abcdef
PORT=3000 node dist/src/main.js
```

Con el servicio en marcha, la documentacion interactiva (Swagger UI) esta en `http://localhost:3000/docs` y la especificacion OpenAPI en `http://localhost:3000/openapi.json`; ninguna exige token.

Para ver que reglas disparan sobre un archivo de items sin levantar el servidor:

```
npm run probar -- datos/items.json
npm run probar -- datos/items.json --todas
npm run probar -- datos/items.json --catalogo ruta/al/catalogo.json
```

El archivo es una lista de items o un objeto `{ "items": [...], "banco": [...] }`. Sin `--catalogo` usa el catalogo de pruebas. La carpeta `datos/` esta excluida del repositorio.

### Variables de entorno

- `MVI_TOKEN` (obligatoria): token compartido para los endpoints protegidos. Si falta o esta vacia, el servicio no arranca. Se avisa si tiene menos de 32 caracteres.
- `PORT` (por defecto 3000): puerto de escucha. Render la define.
- `MVI_CATALOGO` (por defecto `catalogos/vak-primaria.json`, resuelto respecto de la instalacion): ruta del catalogo activo. Una ruta relativa se resuelve desde el directorio de trabajo.
- `MVI_LIMITE_CUERPO_BYTES` (por defecto 1048576): tamano maximo del cuerpo de una peticion.

Si `PORT` o `MVI_LIMITE_CUERPO_BYTES` no son enteros validos, o el catalogo tiene errores, el servicio termina al arrancar con un mensaje que indica el campo que falla. Las advertencias del catalogo se muestran y no impiden arrancar.

## Contrato de la API

Los ejemplos de esta seccion son respuestas reales del servicio con el catalogo de pruebas (`test/fixtures/catalogo-prueba.json`), compactadas en formato.

### Autenticacion

Todos los endpoints salvo `GET /salud`, `GET /openapi.json` y `GET /docs` exigen la cabecera `Authorization: Bearer <MVI_TOKEN>`. Sin ella, o con otro token, responden 401.

### Errores

Todo error tiene la forma `{ "error": { "codigo", "mensaje", "detalles"? } }`:

- 400 `json-invalido`: cuerpo que no es JSON, JSON mal formado (con linea y columna), clave duplicada, UTF-8 invalido o cuerpo vacio.
- 400 `entrada-invalida`: `detalles` lista cada campo que falla con su ruta, por ejemplo `items[0].opciones[2].dimension`.
- 400 `catalogo-invalido`: el catalogo enviado en la peticion no supera la verificacion; `detalles` lleva los hallazgos.
- 401 `no-autorizado`: token ausente o incorrecto.
- 404 `ruta-desconocida` y 405 `metodo-no-permitido` (con cabecera `Allow`).
- 413 `cuerpo-demasiado-grande`: supera `MVI_LIMITE_CUERPO_BYTES`, con o sin `Content-Length`.
- 415 `tipo-de-contenido`: el cuerpo no se declara `application/json`.
- 500 `error-interno`: sin detalles internos; `detalles.idPeticion` coincide con la cabecera `X-Id-Peticion` y con el registro del servidor.

En la entrada de items, un campo desconocido no es un error: se ignora y se devuelve en `avisos` con su ruta, para que quien integra pueda enviar metadatos de su generador. En el catalogo, en cambio, un campo desconocido es un error, porque casi siempre es una errata que cambiaria la calibracion en silencio.

```
{ "error": { "codigo": "no-autorizado", "mensaje": "token ausente: se esperaba la cabecera Authorization: Bearer <token>" } }

{ "error": { "codigo": "entrada-invalida", "mensaje": "la entrada no cumple el contrato",
  "detalles": [ { "ruta": "items[0].dimensionDeclarada", "mensaje": "se esperaba \"V\", \"A\" o \"K\", se recibio el texto \"R\"" } ] } }
```

### GET /openapi.json y GET /docs

Sin autenticacion. `GET /openapi.json` devuelve la especificacion OpenAPI 3.0.3 de todos los endpoints y `GET /docs` una pagina Swagger UI para explorarlos y probarlos: con **Authorize** se pega el valor de `MVI_TOKEN` y el navegador lo recuerda entre recargas. La pagina carga Swagger UI desde `cdn.jsdelivr.net` (version fijada), por lo que el navegador necesita acceso a internet; la especificacion no. Decision en [ADR-0024](docs/adr/0024-documentacion-openapi.md).

### GET /salud

Sin autenticacion, para el monitoreo de la plataforma. Los conteos separan las nueve reglas con respaldo bibliografico de la comprobacion del instrumento y de la verificacion de banco.

```
curl -s http://localhost:3000/salud

{ "estado": "ok", "versionCatalogo": "prueba",
  "reglasActivas": { "reglas": 9, "comprobacionesInstrumento": 1, "verificacionesBanco": 1 },
  "tiempoActivoSegundos": 1 }
```

### POST /validar

Cuerpo:

- `items`: lista no vacia de `{ id?, enunciado, opciones: [{ texto, dimension }], dimensionDeclarada, nivel }`, con `dimension` y `dimensionDeclarada` en V, A o K y `nivel` definido en el catalogo.
- `banco` (opcional): lista de enunciados ya existentes.
- `catalogo` (opcional): catalogo completo que se verifica y se usa en lugar del activo.

Cada item se evalua contra las nueve reglas y la composicion. `independencia-banco` compara el enunciado con el banco y con los items anteriores del lote: de dos items casi identicos se rechaza el segundo, asi que el resultado depende del orden y el orden debe ser estable. Los resultados vuelven en el mismo orden que los items. Solo las violaciones bloqueantes hacen `aprobado: false`. `porRegla` trae siempre las diez claves.

```
curl -s -X POST http://localhost:3000/validar \
  -H "Authorization: Bearer $MVI_TOKEN" -H "Content-Type: application/json" \
  -d '{"items":[{"id":"q1","enunciado":"¿Como prefieres aprender un tema nuevo?","dimensionDeclarada":"V","nivel":6,"modelo":"generador-x","opciones":[{"texto":"Ver imagenes del tema","dimension":"V"},{"texto":"Mirar un video del tema","dimension":"V"},{"texto":"Escuchar una explicacion","dimension":"A"},{"texto":"Hacer un experimento","dimension":"K"}]}]}'

{ "resultados": [ { "id": "q1", "indice": 0, "aprobado": false, "violaciones": [
    { "reglaId": "vocabulario-nivel",
      "mensaje": "11 palabra(s) fuera del vocabulario del nivel 6 (tolerancia 5): \"como\", \"prefieres\", \"un\", \"nuevo\", \"imagenes\", \"del\", \"mirar\", \"video\", \"una\", \"explicacion\", \"experimento\"",
      "valorMedido": 11, "umbral": 5, "severidad": "bloqueante" } ] } ],
  "resumen": { "total": 1, "aprobados": 0, "rechazados": 1, "porRegla": {
    "longitud-enunciado": { "bloqueantes": 0, "advertencias": 0 },
    "legibilidad-nivel": { "bloqueantes": 0, "advertencias": 0 },
    "vocabulario-nivel": { "bloqueantes": 1, "advertencias": 0 },
    "redaccion-positiva": { "bloqueantes": 0, "advertencias": 0 },
    "longitud-opciones": { "bloqueantes": 0, "advertencias": 0 },
    "homogeneidad-opciones": { "bloqueantes": 0, "advertencias": 0 },
    "exclusividad-opciones": { "bloqueantes": 0, "advertencias": 0 },
    "independencia-banco": { "bloqueantes": 0, "advertencias": 0 },
    "correspondencia-dimension": { "bloqueantes": 0, "advertencias": 0 },
    "composicion-dimensiones": { "bloqueantes": 0, "advertencias": 0 } } },
  "avisos": [ { "ruta": "items[0].modelo", "mensaje": "campo desconocido, se ignora" } ],
  "versionCatalogo": "prueba" }
```

Cada violacion lleva `valorMedido` y `umbral`. Las reglas comparan contra el umbral el mismo valor redondeado que reportan (4 decimales; 2 en `legibilidad-nivel`), asi que el redondeo decide de que lado cae un valor que queda en el borde.

### GET /reglas

Describe el catalogo activo para auditar cada rechazo: `version`, `opcionesPorItem`, `marcadores`, `niveles` (con los valores concretos de maximo de palabras, rango de legibilidad y vocabulario), `reglas` (nueve reglas y la composicion, con `id`, `descripcion`, `umbral`, `severidad`, `fuente`, `parametros` y `origen`), `banco` y `fundamentosLengua`. En `longitud-enunciado` y `legibilidad-nivel`, `umbral` indica que el limite viene de cada nivel. Extracto:

```
curl -s http://localhost:3000/reglas -H "Authorization: Bearer $MVI_TOKEN"

{ "version": "prueba", "opcionesPorItem": 4, ...,
  "reglas": [
    { "id": "longitud-enunciado", "umbral": "maxPalabrasEnunciado de cada nivel", "severidad": "bloqueante", "origen": "literatura", ... },
    { "id": "exclusividad-opciones", "umbral": 0.6, "severidad": "bloqueante", "parametros": { "medida": "solapamiento" }, "origen": "literatura", ... },
    { "id": "composicion-dimensiones", "severidad": "bloqueante",
      "fuente": "Diseno del instrumento; no deriva de la literatura de construccion de items", "origen": "instrumento", ... } ],
  "fundamentosLengua": [ { "tema": "silabeo", "fuente": "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2010). Ortografia de la lengua espanola. Madrid: Espasa", "usadoEn": ["legibilidad-nivel"], ... }, ... ] }
```

### POST /catalogo/verificar

El cuerpo es un catalogo. Se hace el analisis estatico sin evaluar ningun item y la respuesta es siempre 200 con `{ valido, hallazgos }`; solo un cuerpo que no es JSON da 400. `valido` es falso si hay algun hallazgo de severidad `error`. Ejemplo con un umbral inalcanzable en `exclusividad-opciones` y `homogeneidad-opciones` como advertencia:

```
curl -s -X POST http://localhost:3000/catalogo/verificar \
  -H "Authorization: Bearer $MVI_TOKEN" -H "Content-Type: application/json" \
  --data @ruta/al/catalogo.json

{ "valido": false, "hallazgos": [
    { "tipo": "regla-no-bloqueante", "ruta": "reglas[5].severidad", "severidad": "advertencia",
      "detalle": "\"homogeneidad-opciones\" tiene severidad advertencia: se evalua pero no puede rechazar items" },
    { "tipo": "regla-inalcanzable", "ruta": "reglas[6].umbral", "severidad": "error",
      "detalle": "la similitud nunca supera 1; un umbral de 1.5 no puede dispararse" } ] }
```

### POST /banco/verificar

Analiza la distribucion posicional de cada dimension sobre un banco completo. Cuerpo: `{ items, catalogo? }`, donde cada item solo necesita `dimensionDeclarada` y `opciones[].dimension`; los demas campos son opcionales. Los items con otro numero de opciones que el del catalogo se excluyen y se reportan en `excluidos`.

La respuesta incluye la matriz de conteos y proporciones por posicion, las alertas (proporcion mayor que el umbral) y el valor esperado bajo orden aleatorio. Con la dimension declarada en `n - 2` de las `n` opciones y cada una de las otras dos en una, la probabilidad de que la dimension X caiga en una posicion dada es `p(X)(n - 2)/n + (1 - p(X))/n`, donde `p(X)` es la proporcion de items que declaran X. Con declaraciones equilibradas (p = 1/3) vale 1/3 para cualquier `n`. `esperado` se calcula con la proporcion real de declaraciones del banco y `referencia` da el 1/3. Si hay menos items analizados que `minimoItems`, la matriz se entrega sin alertas y `suficiente` es falso.

Ejemplo con 12 items en los que K siempre queda en la ultima posicion (matriz en extracto):

```
{ "total": 12, "analizados": 12, "excluidos": [], "suficiente": true, "minimoItems": 10, "umbral": 0.5,
  "declaraciones": { "V": 0.3333, "A": 0.3333, "K": 0.3333 },
  "esperado": { "V": 0.3333, "A": 0.3333, "K": 0.3333 }, "referencia": 0.3333,
  "matriz": [ { "posicion": 1, "V": { "conteo": 4, "proporcion": 0.3333 }, "A": { "conteo": 4, "proporcion": 0.3333 }, "K": { "conteo": 4, "proporcion": 0.3333 } },
              ...,
              { "posicion": 4, "V": { "conteo": 0, "proporcion": 0 }, "A": { "conteo": 0, "proporcion": 0 }, "K": { "conteo": 12, "proporcion": 1 } } ],
  "alertas": [
    { "dimension": "V", "posicion": 2, "proporcion": 0.6667, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" },
    { "dimension": "A", "posicion": 3, "proporcion": 0.6667, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" },
    { "dimension": "K", "posicion": 4, "proporcion": 1, "esperado": 0.3333, "umbral": 0.5, "severidad": "advertencia" } ],
  "mensaje": "3 alerta(s) de distribucion posicional sobre 12 items",
  "avisos": [], "versionCatalogo": "prueba" }
```

## Calibracion del catalogo

Valores ya calibrados y su justificacion:

- Marcadores de V, A y K: derivados empiricamente del banco de items aprobados con un criterio de dominancia y un filtro semantico. Procedimiento, exclusiones y resultado de R9 sobre los aprobados en [docs/metodo/derivacion-de-marcadores.md](docs/metodo/derivacion-de-marcadores.md).
- Vocabulario del nivel 6: las formas distintas de las palabras de contenido del banco aprobado (`bench/derivar-vocabulario.ts`, 1149 formas, versionadas en `catalogos/derivacion/vocabulario-base-nivel-6.json`), ampliadas por flexion regular y una lista cerrada de adverbios (`bench/expandir-vocabulario.ts`, 12068 formas, [ADR-0026](docs/adr/0026-expansion-flexiva-del-vocabulario.md)). Metodo y limitaciones en [docs/metodo/derivacion-de-vocabulario.md](docs/metodo/derivacion-de-vocabulario.md).
- Tolerancia de `vocabulario-nivel` (R3, umbral 5): hasta 5 palabras distintas fuera del vocabulario se reportan como advertencia y el item se aprueba; con 6 o mas se rechaza. Evidencia en [docs/metodo/calibracion-umbrales.md](docs/metodo/calibracion-umbrales.md) y decisiones en [ADR-0025](docs/adr/0025-r3-en-dos-bandas.md) y [ADR-0026](docs/adr/0026-expansion-flexiva-del-vocabulario.md).
- Coeficientes de legibilidad, rango de legibilidad del nivel 6 (70 a 120), minimo de palabras para evaluar la legibilidad (20) y maximo de palabras del enunciado (30): justificados en [docs/metodo/calibracion-nivel-6.md](docs/metodo/calibracion-nivel-6.md).

- Umbrales de `longitud-opciones` (0.35), `homogeneidad-opciones` (0.75), `exclusividad-opciones` (0.55) e `independencia-banco` (0.5), y umbral (0.5) y `minimoItems` (20) de la verificacion de banco: fijados con el barrido de umbrales de la evaluacion, en [docs/metodo/calibracion-umbrales.md](docs/metodo/calibracion-umbrales.md).

Un valor `PENDIENTE` en un catalogo impide arrancar el servicio; el error lista cada ruta.

Flujo de trabajo:

1. Editar el catalogo.
2. Comprobarlo con `POST /catalogo/verificar`, o arrancando el servicio con `MVI_CATALOGO` apuntando a el.
3. Probarlo sin redesplegar enviandolo como `catalogo` en `POST /validar` o `POST /banco/verificar`, o con `npm run probar -- <items> --catalogo <ruta>`.
4. Fijar los umbrales con el barrido de la evaluacion (fase F8).
5. Cambiar `version`, que aparece en todas las respuestas, y commitear el catalogo.

El verificador rechaza ids ausentes, desconocidos, duplicados o faltantes, parametros ausentes o mal formados, umbrales fuera de rango, umbrales inalcanzables (derivados analiticamente para cada regla), rangos contradictorios, dimensiones sin marcadores, marcadores repetidos entre dimensiones y niveles incompletos o duplicados. Avisa sin rechazar marcadores duplicados en una dimension, marcadores que son palabras funcionales, vocabulario repetido, palabras presentes en dos listas de una misma regla, y reglas neutralizables.

### Umbrales que el verificador no acota

- `regla-no-bloqueante`: una regla con severidad advertencia se evalua pero no puede rechazar items. El catalogo por defecto produce este aviso para `homogeneidad-opciones`, que es advertencia por ser heuristica.
- `umbral-permisivo`: el umbral de `vocabulario-nivel` es mayor que 0 (hasta ese numero de palabras fuera del vocabulario solo advierte) o el de `redaccion-positiva` es mayor que 2, los valores que fija la definicion de cada regla.

Para `longitud-enunciado` (`maxPalabrasEnunciado` de cada nivel) y para el limite inferior de `legibilidad-nivel` (`rangoLegibilidad.min`) no existe una cota que se pueda derivar de la definicion de la regla, y el servicio no impone ninguna. Un valor extremo, como un maximo de 100000 palabras, deja la regla sin efecto sin generar aviso. Estos valores son calibracion del autor del catalogo y quedan visibles en la seccion `niveles` de `GET /reglas`.

## Evaluacion

`npm run evaluar` evalua el nucleo, sin pasar por la API, sobre el conjunto etiquetado, y `npm run latencia` mide aparte la latencia de `POST /validar`. Metodo en [ADR-0021](docs/adr/0021-metricas-de-evaluacion.md) y [ADR-0022](docs/adr/0022-metodo-de-evaluacion.md).

```
npm run build
npm run evaluar -- --catalogo catalogos/vak-primaria.json
npm run latencia -- --catalogo <catalogo completo> --items datos/items-aprobados.json
npm run latencia -- --url https://<servicio> --token <token>
```

- Conjuntos, en `datos/` (excluida del repositorio): `positivos.json` o `items-aprobados.json`, `negativos-construidos.json` mas `negativos-plantilla.json`, `negativos-reales.json` y `lote-crudo.json` o `items-no-aprobados.json`. Cada ruta se puede indicar con `--positivos`, `--construidos`, `--plantilla`, `--reales` y `--crudo`; un conjunto ausente se omite y el informe lo dice.
- Los negativos construidos se generan desde el banco con `bench/construir-negativos.ts` (`--verificar` comprueba que cada uno rompe solo su regla; `--reemplazar <ids>` sustituye los que no). Si la plantilla tiene entradas sin editar, la evaluacion falla y las lista; `--sin-plantilla` evalua sin ella.
- Si el catalogo evaluado tiene umbrales en `PENDIENTE`, cada uno necesita un `--provisional`. Las metricas del barrido no dependen de esos valores.
- `--barrido R7=0.10:0.90:0.05` cambia el rango de una regla; por defecto se barren `longitud-opciones`, `exclusividad-opciones` e `independencia-banco` de 0,05 a 1 y `homogeneidad-opciones` en sus valores k/n. `--sin-barrido` lo omite.
- Resultados en `evaluacion/resultados/<fecha>/` (excluida del repositorio): `resumen.txt`, `metricas-por-regla.csv`, `barrido.csv`, `r1.csv`, `advertencias.csv`, `distribuciones.csv`, `items.csv` y `banco.csv`.

## Despliegue

`render.yaml` define el servicio para Render (plan gratuito, runtime Node, sin Dockerfile):

- Build: `npm ci --include=dev && npm run build`. `--include=dev` asegura que se instale `typescript` aunque el build corra con `NODE_ENV=production`.
- Arranque: `node dist/src/main.js`, sin `npm` de por medio, para que SIGTERM llegue al proceso y el apagado ordenado deje terminar las peticiones en curso (plazo de 10 segundos).
- Rama desplegada: `release` (`branch` en `render.yaml`). `master` integra el trabajo y no se despliega; para desplegar se lleva `master` a `release` (avance rapido) y se empuja `release`, igual que en el backend de MathE.
- Comprobacion de salud: `/salud`.
- Version de Node: la de `.node-version`.
- `MVI_TOKEN` lo genera Render (`generateValue`); se consulta en el panel del servicio y se copia a la aplicacion que consume el motor. Ningun secreto vive en el repositorio.

Para crear el servicio: en Render, New > Blueprint, elegir este repositorio y confirmar `render.yaml`.

Condiciones del plan gratuito:

- Sistema de archivos efimero: el servicio no escribe archivos y el catalogo viaja en el repositorio, asi que no le afecta.
- Suspension por inactividad: tras un periodo sin trafico el servicio se detiene; la primera peticion posterior espera a que la plataforma lo reactive. El arranque del servicio en si es de milisegundos y no depende de estado previo. La aplicacion que lo consume debe usar un tiempo de espera amplio para esa primera peticion.

## Pasos pendientes antes de desplegar

El catalogo por defecto ya no tiene valores `PENDIENTE`. Queda crear el servicio en Render (New > Blueprint) y copiar el `MVI_TOKEN` generado a la aplicacion que consume el motor.

## Limitaciones conocidas

- `legibilidad-nivel` mide solo el enunciado. Es una decision de alcance, no una omision: sobre opciones de tres o cuatro palabras la formula da valores inestables. Por la misma razon no se evalua en enunciados de menos de `minimoPalabras` palabras (20 en el catalogo por defecto): los enunciados cortos no se controlan en legibilidad.
- `vocabulario-nivel` compara formas exactas, sin lematizar: el vocabulario del nivel debe incluir cada forma flexionada que se admita. Una palabra escrita sin su tilde es otra forma y queda fuera. El vocabulario del nivel 6 parte de 44 items aprobados y se amplio solo por flexion regular de esas formas (genero, numero, adverbios en -mente, paradigma regular de los verbos atestiguados) mas una lista cerrada de adverbios ([ADR-0026](docs/adr/0026-expansion-flexiva-del-vocabulario.md)): sigue dejando fuera los lexemas que no aparecen en el banco ("dibujar", "alumnos") y los verbos irregulares o con cambio de raiz. Por eso R3 tiene dos bandas ([ADR-0025](docs/adr/0025-r3-en-dos-bandas.md)): hasta 5 palabras distintas fuera del vocabulario (umbral del catalogo) se reportan como advertencia, con todas las palabras en el mensaje, y el item se aprueba; con mas de 5 es bloqueante. La tolerancia y la expansion se midieron sobre un lote de 9 items de un solo generador, y el recall de R3 sobre negativos construidos no se midio con el vocabulario ampliado.
- `redaccion-positiva` distingue la concordancia negativa ("no hago nada", una sola negacion) de la doble negacion por clausula, y cuenta como doble un enunciado negado junto a una opcion negada. No detecta prefijos negativos ("imposible", "desconocer"), la litote ("no dejo de") ni la negacion con "sin".
- `homogeneidad-opciones` es heuristica: clasifica cada opcion por su palabra inicial (determinante, preposicion, pronombre, gerundio, infinitivo u otra), saltando los pronombres atonos antepuestos y separando los unidos a gerundio o infinitivo. "Otra" agrupa verbos conjugados, sustantivos y adjetivos, que sin analisis morfologico no se distinguen. Lo, la, los y las al inicio se leen como pronombres, aunque puedan ser articulos. Por eso su severidad es advertencia.
- `independencia-banco` detecta duplicacion lexica, no tematica. Compara las palabras de los enunciados, asi que dos items pueden describir la misma situacion con vocabulario distinto y pasar la regla. En el banco aprobado hay escenarios repetidos que R8 no marca porque su redaccion difiere; la repeticion tematica debe revisarse por otros medios. Ademas, su resultado dentro de un lote depende del orden de los items.
- `exclusividad-opciones` e `independencia-banco` comparan conjuntos de palabras sin lematizar: "ver" y "viendo" son palabras distintas.
- El contador de silabas sigue el silabeo ortografico, no la pronunciacion: "reunir" cuenta dos silabas aunque muchos hablantes pronuncien tres.
- Las abreviaturas con punto ("etc.") cuentan como fin de frase en la formula de legibilidad.

## Justificacion de las decisiones

El servicio se apoya en tres tipos de justificacion, que no son intercambiables.

### Reglas de validacion: cita bibliografica

Cada regla lleva en el catalogo su fuente literal, visible en `GET /reglas`:

- `longitud-enunciado`: Haladyna, Downing y Rodriguez (2002), pautas 13 y 16; Moreno, Martinez y Muniz (2015), directriz 5
- `legibilidad-nivel`: Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1; formula de Fernandez Huerta (1959)
- `vocabulario-nivel`: Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1
- `redaccion-positiva`: Haladyna et al. (2002), pautas 17 y 27; Moreno et al. (2015), directrices 5 y 8
- `longitud-opciones`: Haladyna et al. (2002), pauta 24; Moreno et al. (2015), directriz 9, cuestiones 9.6 y 9.8
- `homogeneidad-opciones`: Haladyna et al. (2002), pauta 23; Moreno et al. (2015), directriz 9, cuestion 9.4
- `exclusividad-opciones`: Haladyna et al. (2002), pauta 22; Moreno et al. (2015), directriz 9, cuestion 9.2
- `independencia-banco`: Haladyna et al. (2002), pauta 4; Moreno et al. (2015), directriz 6, cuestion 6.1
- `correspondencia-dimension`: Haladyna et al. (2002), pauta 1; Moreno et al. (2015), directriz 4, cuestion 4.1
- `distribucion-posicional` (verificacion de banco): Moreno, Martinez y Muniz (2015), directriz 9, cuestion 9.9

La comprobacion `composicion-dimensiones` no tiene respaldo bibliografico. Su fuente es "Diseno del instrumento; no deriva de la literatura de construccion de items" y figura con `origen: "instrumento"`, frente a `origen: "literatura"` de las nueve reglas, en `GET /reglas` y por separado en `GET /salud`.

### Hechos de la lengua: cita

El motor afirma como funciona el espanol en cuatro puntos. Cada uno lleva su fuente en `src/nucleo/fundamentos.ts` y en `GET /reglas` (`fundamentosLengua`).

- Silabeo por nucleos vocalicos (usado por `legibilidad-nivel`): Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2010). Ortografia de la lengua espanola. Madrid: Espasa
- Indice de legibilidad (usado por `legibilidad-nivel`): formula de Fernandez Huerta (1959)
- Listas cerradas de palabras funcionales, pronombres atonos y sufijos de infinitivo y gerundio (usadas por `vocabulario-nivel`, `homogeneidad-opciones`, `exclusividad-opciones` e `independencia-banco`): Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa
- Concordancia negativa (usada por `redaccion-positiva`): Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa

La Ortografia de la lengua espanola (2010) respalda las reglas de silabeo (diptongos, triptongos e hiatos). La Nueva gramatica de la lengua espanola (2009) respalda la clasificacion de las palabras funcionales y el fenomeno de la concordancia negativa del espanol.

### Advertencias sobre la formula de legibilidad

`legibilidad-nivel` aplica la formula de Fernandez Huerta (1959), L = 206,84 - 0,60 P - 1,02 F, con P silabas y F frases por cada 100 palabras (coeficientes en el catalogo). Dos advertencias:

- La escala de interpretacion original, de siete tramos por nivel academico, no fue validada por su autor, y hay fuentes que senalan que no se conserva; los rangos por grado que circulan provienen de fuentes secundarias.
- La formula tiene un error de signo documentado en el termino de frases: mas frases en 100 palabras implica frases mas cortas, lo que deberia aumentar la legibilidad y no reducirla. Se implementa tal como se reporta en la literatura, por comparabilidad.

### Decisiones de implementacion: justificacion tecnica

Las decisiones de implementacion no llevan cita academica. Cada una tiene un registro en `docs/adr/` con lo que se decidio, las alternativas y por que se descarto cada una:

- [ADR-0001](docs/adr/0001-compilacion-y-tipos-de-node.md) Compilacion con tsc y declaraciones de Node escritas a mano
- [ADR-0002](docs/adr/0002-interprete-json-propio.md) Interprete JSON propio por descenso recursivo
- [ADR-0003](docs/adr/0003-catalogo-crudo-y-verificado.md) Catalogo en dos tipos, crudo y verificado
- [ADR-0004](docs/adr/0004-marcador-pendiente.md) Marcador PENDIENTE para valores de calibracion
- [ADR-0005](docs/adr/0005-alcanzabilidad-de-umbrales.md) Alcanzabilidad de umbrales derivada analiticamente
- [ADR-0006](docs/adr/0006-normalizacion-con-tildes.md) Normalizacion que conserva las tildes
- [ADR-0007](docs/adr/0007-silabeo-por-nucleos-vocalicos.md) Silabeo por nucleos vocalicos
- [ADR-0008](docs/adr/0008-medidas-de-similitud.md) Jaccard y solapamiento, elegidos por regla
- [ADR-0009](docs/adr/0009-interfaz-de-medicion.md) Una medicion por regla e item
- [ADR-0010](docs/adr/0010-concordancia-negativa-en-r4.md) Doble negacion por clausula con concordancia negativa
- [ADR-0011](docs/adr/0011-composicion-de-dimensiones.md) Composicion de dimensiones derivada del catalogo
- [ADR-0012](docs/adr/0012-independencia-hacia-atras.md) R8 compara solo con los items anteriores del lote
- [ADR-0013](docs/adr/0013-validacion-de-entrada.md) Validacion de entrada en el nucleo y asimetria de campos desconocidos
- [ADR-0014](docs/adr/0014-verificacion-de-banco.md) Verificacion de banco como endpoint propio
- [ADR-0015](docs/adr/0015-enrutado-y-orden-de-peticion.md) Tabla de enrutado exacta y orden ruta, autenticacion, cuerpo
- [ADR-0016](docs/adr/0016-comparacion-de-token.md) Comparacion de token en tiempo constante, de mejor esfuerzo
- [ADR-0017](docs/adr/0017-apagado-ordenado.md) Apagado ordenado con plazo
- [ADR-0018](docs/adr/0018-reglas-neutralizables.md) Avisos para reglas neutralizables desde el catalogo
- [ADR-0019](docs/adr/0019-cliticos-en-homogeneidad.md) Cliticos en la clasificacion del inicio de las opciones (R6)
- [ADR-0020](docs/adr/0020-despliegue-en-render.md) Despliegue en Render sin estado y arranque directo con node
- [ADR-0021](docs/adr/0021-metricas-de-evaluacion.md) Definicion de disparo y metricas de la evaluacion
- [ADR-0022](docs/adr/0022-metodo-de-evaluacion.md) Evaluacion del nucleo por conjunto y barrido por reevaluacion
- [ADR-0023](docs/adr/0023-minimo-de-palabras-en-legibilidad.md) Minimo de palabras para evaluar la legibilidad
- [ADR-0024](docs/adr/0024-documentacion-openapi.md) Documentacion OpenAPI y Swagger UI en el mismo servicio
- [ADR-0025](docs/adr/0025-r3-en-dos-bandas.md) R3 en dos bandas: tolerancia de palabras fuera del vocabulario
- [ADR-0026](docs/adr/0026-expansion-flexiva-del-vocabulario.md) Expansion flexiva del vocabulario del nivel 6 y tolerancia de R3 en 5

## Dependencias

- No hay dependencias de produccion: `package.json` no declara `dependencies` y una prueba falla si aparece alguna.
- La unica dependencia de desarrollo es `typescript`. Sus paquetes `@typescript/typescript-<plataforma>` son dependencias opcionales del propio compilador, que npm instala solo para la plataforma donde se compila.
- Las pruebas usan solo `node:test` y `node:assert`.
- El servicio no hace llamadas de red salientes, no usa base de datos y no escribe archivos.

Los algoritmos (interprete JSON, tokenizador, contador de silabas, medidas de similitud, verificacion de esquemas, enrutado, parseo del cuerpo y comparacion de token) estan escritos a mano. Intervienen estas primitivas de la libreria estandar:

- `node:http`: interpreta el protocolo HTTP/1.1; el servidor se construye sobre el.
- `JSON.stringify`: serializa las respuestas. El parseo de JSON es propio.
- Motor de expresiones regulares: clasifica los caracteres como letras, marcas o digitos (`\p{L}`, `\p{M}`, `\p{N}`) al tokenizar.
- `String.prototype.normalize` (NFC) y `toLocaleLowerCase("es")`: normalizan el texto.
- `TextEncoder` y `TextDecoder`: codifican y decodifican UTF-8; el cuerpo se decodifica en modo estricto.
- `node:fs` (`readFileSync`) y `node:url` (`fileURLToPath`): leen el catalogo al arrancar.

## Comparacion en tiempo constante

El token de autenticacion se compara recorriendo siempre la longitud del token esperado y acumulando con OR el XOR de cada par de bytes, sin salir antes en la primera diferencia; la diferencia de longitud se incorpora al acumulador. Asi el tiempo de la comparacion no depende de en que posicion difiere el token recibido.

La tecnica es la canonica para este problema y no es original. Se derivo de su definicion, una comparacion cuyo tiempo no depende de la posicion de la primera diferencia, y no se copio de ninguna implementacion. El compilador JIT de JavaScript no garantiza tiempo constante estricto, por lo que la garantia es de mejor esfuerzo. Detalle en [ADR-0016](docs/adr/0016-comparacion-de-token.md).
