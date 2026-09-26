# ADR-0013: Validacion de entrada en el nucleo y asimetria de campos desconocidos

Estado: aceptada. Fase: F5.

## Contexto

Las precondiciones de las reglas (enunciado con palabras, nivel existente, dimensiones V, A o K) deben garantizarse igual si el motor se usa por HTTP o como libreria. Quien integra puede querer enviar metadatos del generador junto a cada item.

## Decision

La validacion de entrada vive en el nucleo y comparte con el esquema del catalogo los mismos lectores escritos a mano. Las funciones publicas reciben `unknown` y devuelven errores con ruta exacta. En la entrada, un campo desconocido se ignora y se devuelve como aviso con su ruta; en el catalogo, se rechaza.

## Alternativas descartadas

- Validar en la capa HTTP: el uso como libreria perderia las garantias.
- Rechazar campos desconocidos en la entrada: obliga a limpiar metadatos antes de cada peticion.
- Ignorarlos tambien en el catalogo: una errata en un campo de calibracion la cambiaria en silencio.

## Consecuencias

La respuesta de los endpoints incluye `avisos`. La asimetria es deliberada y esta documentada.
