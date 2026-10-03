# ADR-0025: R3 en dos bandas, con tolerancia de palabras fuera del vocabulario

Estado: aceptada. El vocabulario y el valor de N se actualizaron en [ADR-0026](0026-expansion-flexiva-del-vocabulario.md) (catalogo 0.4.0: vocabulario expandido, `umbral: 5`).

## Contexto

`vocabulario-nivel` (R3) compara formas exactas contra un vocabulario de 1149 formas derivado de 44 items aprobados ([ADR-0006](0006-normalizacion-con-tildes.md), `docs/metodo/derivacion-de-vocabulario.md`). Con `umbral: 0` y severidad bloqueante, un solo termino ausente rechaza el item.

En la integracion con el backend de MathE se genero un lote independiente de 9 items con Gemini (2026-10-02, fuera de los 44 que dieron origen al vocabulario). El catalogo 0.2.0 rechazo los 9 solo por R3 (uno tambien por R2), con 2 a 6 palabras distintas fuera del vocabulario por item. Las palabras recurrentes eran de dos tipos: flexiones de formas que si estan en la lista (clara y claras frente a claro, color frente a colores, grupales frente a grupal, organiza frente a organizar) y palabras comunes que el banco de 44 items no uso (muy, dibujar, alumno, deber). Ninguna es inapropiada para 6to de primaria.

Se evaluo el lote con `npm run probar -- items.json --catalogo <copia con el umbral de R3 en N> --todas`:

| Umbral de R3 (N) | Items aprobados |
|---|---|
| 0 | 0/9 |
| 1 | 0/9 |
| 2 | 2/9 |
| 3 | 3/9 |
| 4 | 3/9 |

## Decision

R3 pasa a funcionar en dos bandas, igual que R4 ([ADR-0010](0010-concordancia-negativa-en-r4.md)). El conteo es de palabras distintas fuera del vocabulario y el umbral del catalogo es la tolerancia N:

- 0 palabras fuera: no hay violacion.
- De 1 a N palabras: violacion con severidad `advertencia`. El item sigue `aprobado` y el mensaje lista todas las palabras y la tolerancia, por ejemplo `2 palabra(s) fuera del vocabulario del nivel 6 (tolerancia 2): "clara", "muy"`.
- Mas de N palabras: severidad del catalogo (`bloqueante`). El mensaje es el mismo, con la tolerancia.
- Con `umbral: 0` el comportamiento es el de siempre: cualquier palabra fuera es bloqueante y el mensaje no cambia.

El catalogo 0.3.0 fija `umbral: 2`. La `descripcion` y la `fuente` de la regla no cambian. El verificador mantiene el aviso `umbral-permisivo` para umbrales mayores que 0, con el texto de la banda ("hasta N palabras fuera del vocabulario se reportan como advertencia y no rechazan el item"). En la evaluacion (`disparaParaMetricas`) R3 solo cuenta como disparo cuando es bloqueante, como R4, para que la banda de tolerancia no infle los disparos ni los barridos.

Se elige N = 2 por la tabla: N = 1 no cambia nada en este lote, N = 2 es el primer valor que aprueba items (2/9) y N = 3 y 4 solo suman un item mas (3/9) a costa de tolerar mas vocabulario sin revisar. Es un unico numero del catalogo y se puede reajustar sin cambiar codigo.

## Alternativas descartadas

- Umbral silencioso (N > 0 sin banda de advertencia): las palabras toleradas no se reportarian, y el docente no veria que el item usa vocabulario fuera de la lista.
- Ampliar el vocabulario: necesita una fuente de vocabulario por grado que hoy no existe; agregar las palabras del lote de prueba la reemplazaria por un ajuste al lote que se quiere evaluar.
- Lematizar: el proyecto no lematiza ([ADR-0006](0006-normalizacion-con-tildes.md)); exigiria un lematizador del espanol escrito a mano y cada regla del idioma necesitaria su cita en `fundamentos.ts`.

## Consecuencias

- La `descripcion` de R3 dice "toda palabra". Sigue siendo cierta como regla: toda palabra fuera del vocabulario se reporta, solo cambia la severidad cuando son pocas.
- El recall de R3 sobre los negativos construidos baja en `npm run evaluar`: un negativo con N palabras o menos fuera del vocabulario ya no es un rechazo.
- El conteo es de palabras distintas, no de apariciones; una palabra repetida cuenta una vez.
- Al no lematizar, una flexion ausente sigue contando como palabra fuera del vocabulario; la tolerancia lo absorbe solo hasta N.
- Evidencia limitada (9 items de un generador): el valor debe revisarse con un lote mayor. Los items aprobados con advertencia de R3 quedan visibles para el docente con sus palabras.

Relacionado: [ADR-0010](0010-concordancia-negativa-en-r4.md) (dos niveles en R4), [ADR-0018](0018-reglas-neutralizables.md) (umbrales permisivos).
