# mvi

Motor de validacion de items para cuestionarios de estilos de aprendizaje VAK (visual, auditivo, kinestesico) en espanol. Es un servicio HTTP que evalua cada item contra nueve reglas de construccion de items y una comprobacion del diseno del instrumento, y que analiza la distribucion posicional de las dimensiones en un banco completo.

Los items no tienen respuesta correcta: cada opcion representa una preferencia y todas son igualmente validas. El motor no asume clave, distractores ni pistas.

## Alcance y limitaciones

- Solo VAK en espanol. Las dimensiones V, A y K, las nueve reglas y el idioma estan fijados en el codigo; el servicio no sirve para otros modelos de estilos de aprendizaje ni para otros instrumentos de preferencia.
- Es configurable en el catalogo: marcadores lexicos de cada dimension, umbrales y parametros de cada regla, niveles con su rango de legibilidad y su vocabulario, y numero de opciones por item.
- El alcance calibrado son los niveles 6 (6to de primaria) y 7 (1ro de secundaria), los unicos grados donde se aplico el instrumento. Extenderlo a otros grados requiere derivar sus listas de vocabulario y sus rangos de legibilidad.
- El motor no conoce quien genera los items: cualquier aplicacion puede consumirlo por HTTP.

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

El motor afirma como funciona el espanol en cuatro puntos. Cada uno lleva su fuente en `src/nucleo/fundamentos.ts` y en `GET /reglas` (`fundamentosLengua`). Mientras la referencia no este verificada, el campo conserva un marcador y no se sustituye por una cita no confirmada.

- Silabeo por nucleos vocalicos (usado por `legibilidad-nivel`): PENDIENTE-FUENTE-SILABEO
- Indice de legibilidad (usado por `legibilidad-nivel`): formula de Fernandez Huerta (1959)
- Listas cerradas de palabras funcionales y sufijos de infinitivo y gerundio (usadas por `vocabulario-nivel`, `homogeneidad-opciones`, `exclusividad-opciones` e `independencia-banco`): PENDIENTE-FUENTE-LISTAS-FUNCIONALES
- Concordancia negativa (usada por `redaccion-positiva`): PENDIENTE-FUENTE-CONCORDANCIA-NEGATIVA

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

## Umbrales que el verificador no acota

El verificador rechaza los umbrales fuera de rango o inalcanzables y avisa, sin rechazar el catalogo, dos situaciones que dejan una regla sin efecto:

- `regla-no-bloqueante`: una regla con severidad advertencia se evalua pero no puede rechazar items. El catalogo por defecto produce este aviso para `homogeneidad-opciones`, que es advertencia por ser heuristica.
- `umbral-permisivo`: el umbral de `vocabulario-nivel` es mayor que 0 o el de `redaccion-positiva` es mayor que 2, los valores que fija la definicion de cada regla.

Para `longitud-enunciado` (`maxPalabrasEnunciado` de cada nivel) y para el limite inferior de `legibilidad-nivel` (`rangoLegibilidad.min`) no existe una cota que se pueda derivar de la definicion de la regla, y el servicio no impone ninguna. Un valor extremo, como un maximo de 100000 palabras, deja la regla sin efecto sin generar aviso. Estos valores son calibracion del autor del catalogo y quedan visibles en la seccion `niveles` de `GET /reglas` para auditarlos.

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
