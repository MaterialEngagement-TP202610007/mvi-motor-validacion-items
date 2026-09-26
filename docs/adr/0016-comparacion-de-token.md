# ADR-0016: Comparacion de token en tiempo constante, de mejor esfuerzo

Estado: aceptada. Fase: F6.

## Contexto

Los endpoints protegidos comparan el token recibido con el configurado. Una comparacion que termina en el primer byte distinto revela, por su duracion, cuantos bytes iniciales coinciden. La comparacion debe escribirse a mano.

## Decision

Ambos tokens se codifican en UTF-8. Se recorre siempre la longitud del token esperado, se acumula con OR el XOR de cada par de bytes y se incorpora la diferencia de longitud al acumulador; el resultado es igual solo si el acumulador vale cero. La tecnica es la canonica para este problema, no es original; se derivo de su definicion, una comparacion cuyo tiempo no depende de la posicion de la primera diferencia, y no se copio de ninguna implementacion.

## Alternativas descartadas

- Operador de igualdad de cadenas: termina en la primera diferencia.
- Funcion de comparacion segura de la libreria criptografica de Node: la especificacion exige escribir la comparacion a mano.
- Comparar resumenes criptograficos de ambos tokens: sigue necesitando una comparacion en tiempo constante de los resumenes.

## Consecuencias

El tiempo depende solo de la longitud del token esperado, fija en cada servidor. El compilador JIT de JavaScript no garantiza tiempo constante estricto, por eso se documenta como de mejor esfuerzo.
