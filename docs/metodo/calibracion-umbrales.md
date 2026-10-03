# Calibracion de los umbrales de R3 y de R5 a R8 y de la verificacion de banco

Los seis umbrales que el catalogo dejo en `PENDIENTE` hasta la evaluacion (fase F8) se fijaron con el barrido de umbrales sobre el conjunto etiquetado: 44 items aprobados como positivos y 100 negativos construidos, 60 generados y 40 editados a mano, cada uno con una sola regla rota. Metodo de la evaluacion en [ADR-0022](../adr/0022-metodo-de-evaluacion.md).

- `longitud-opciones` (R5): 0.35
- `homogeneidad-opciones` (R6): 0.75
- `exclusividad-opciones` (R7): 0.55
- `independencia-banco` (R8): 0.5
- `distribucion-posicional`: umbral 0.5, `minimoItems` 20

## Criterio para R5, R7 y R8: borde inferior de la meseta

En las tres reglas el barrido muestra una meseta de F1 = 1 sin falsos positivos sobre los aprobados:

- R5: de 0.35 a 0.9;
- R7: de 0.55 a 0.75;
- R8: de 0.45 a 1.

La meseta se explica por la construccion de los negativos, que se generaron por encima del maximo observado en los aprobados; no mide el rendimiento del motor ante defectos reales. Con esa meseta, el unico dato que aportan los aprobados es cual es el primer valor que no produce falsos positivos. Elegir por encima de ese borde solo reduce la sensibilidad sin evidencia que lo respalde. Por eso se toma el borde inferior: 0.35 en R5 y 0.55 en R7.

Por debajo del borde aparecen falsos positivos sobre los aprobados:

- R5 con 0.3: 2 de 44 (tasa 0.0455).
- R7 con 0.5: 1 de 44 (tasa 0.0227).

## R8: 0.5, desempate sin consecuencia medible

El borde inferior de la meseta de R8 es 0.45. Con 0.45 y con 0.5 el comportamiento es identico:

- sobre aprobados y negativos, F1 = 1 y cero falsos positivos;
- en el lote crudo, ambos valores detectan el mismo item.

Se toma 0.5 por ser el valor redondo dentro de ese tramo indistinguible. Es un desempate sin consecuencia medible, no una calibracion. Con 0.4 aparece 1 falso positivo sobre los aprobados (tasa 0.0227).

## R6: 0.75, unico valor posible

Con 4 opciones, la proporcion de la categoria dominante solo toma los valores 0.5, 0.75 y 1:

- con 0.5 la regla nunca dispara (recall 0);
- con 1 aparece un falso positivo sobre los aprobados (tasa 0.0227);
- con 0.75 da F1 = 1 sin falsos positivos.

## Verificacion de banco: umbral 0.5

En los aprobados, la proporcion observada de K en la posicion 4 es 0.6364, frente al 0.3333 esperado con orden aleatorio. Es el sesgo real y documentado del banco.

- Con umbrales de 0.5 a 0.6, la unica alerta es K@4.
- Por debajo de 0.5 aparecen alertas de A@2 (0.4773) y V@3 (0.4773), cerca del azar, que serian ruido.
- Desde 0.65, el sesgo real deja de detectarse.

Se toma el borde inferior del tramo que detecta el sesgo sin producir ruido.

## Verificacion de banco: minimoItems 20

Por debajo de 20 items, la proporcion posicional de una dimension oscila demasiado para distinguir sesgo de azar. Es una decision de diseno, no derivada de la literatura.

## R3: tolerancia de 5 palabras fuera del vocabulario

A diferencia de R5 a R8, el umbral de R3 no se fijo con el barrido sobre los negativos construidos, sino con un lote independiente de 9 items generados por el backend de MathE (Gemini, 2026-10-02), que no intervinieron en la derivacion del vocabulario. El catalogo 0.2.0 (umbral 0) los rechazo a todos solo por R3 (uno tambien por R2). Se repitio `npm run probar -- items.json --catalogo <copia con R3 umbral N> --todas`:

| Umbral de R3 (N) | Items aprobados |
|---|---|
| 0 | 0/9 |
| 1 | 0/9 |
| 2 | 2/9 |
| 3 | 3/9 |
| 4 | 3/9 |

Las palabras recurrentes fuera del vocabulario eran flexiones de formas listadas (clara y claras frente a claro, color frente a colores, grupales frente a grupal, organiza frente a organizar) y palabras comunes ausentes de las 1149 formas derivadas de 44 items (muy, dibujar, alumno, deber).

Criterio con el vocabulario de 1149 formas (catalogo 0.3.0): N = 2 es el primer valor que aprueba items; N = 1 no tiene efecto en este lote y N = 3 y 4 no suman mas que una aprobacion mas, con mas vocabulario sin revisar. Con N > 0, de 1 a N palabras se reportan como advertencia (el item se aprueba) y por encima de N la regla es bloqueante ([ADR-0025](../adr/0025-r3-en-dos-bandas.md)). Limitaciones: 9 items de un solo generador, y el recall de R3 sobre los negativos construidos baja porque los que tienen N palabras o menos fuera del vocabulario ya no se rechazan. El valor debe revisarse con un lote mayor.

### Con el vocabulario expandido (catalogo 0.4.0)

Con N = 2 solo se aprobaban 2 de 9 items, y las palabras fuera del vocabulario eran sobre todo flexiones regulares de formas listadas. El vocabulario se amplio por flexion regular y una lista cerrada de adverbios, de 1149 a 12068 formas ([ADR-0026](../adr/0026-expansion-flexiva-del-vocabulario.md), `docs/metodo/derivacion-de-vocabulario.md`). Se repitio la medicion sobre el mismo lote de 9 items con copias del catalogo expandido y el umbral de R3 en N:

| Umbral de R3 (N) | Items aprobados |
|---|---|
| 2 | 3/9 |
| 3 | 4/9 |
| 4 | 7/9 |
| 5 | 8/9 |
| 6 | 8/9 |

Criterio: N = 5 es el primer valor que alcanza el maximo del lote. N = 6 no suma ninguna aprobacion, y el rechazo restante (q37) lo causa R2 (legibilidad 63.34, minimo 70), no R3. Con N = 5 los items aprobados traen de 0 a 5 palabras fuera del vocabulario, todas listadas en la advertencia (las mas frecuentes: "dibujar", "elaborar", "planificar", "campeonato"). La expansion sola, con N = 2, aprueba solo 3 de 9: la mayoria de las palabras fuera son lexemas nuevos, que absorbe la tolerancia.

Limitaciones: el mismo lote de 9 items motivo y midio el cambio, asi que N = 5 y la expansion pueden estar sobreajustados a un solo generador. Tampoco se pudo medir el recall de R3 sobre los negativos construidos con el vocabulario ampliado (`npm run evaluar` necesita `datos/`, que no estaba disponible); con vocabulario mayor y tolerancia 5 baja y esta sin medir. Debe revisarse con un lote mayor y, cuando haya `datos/`, repetir la evaluacion.

## Alcance

Los umbrales se calibraron sobre el banco disponible, 44 aprobados. Los negativos construidos no representan la distribucion de defectos reales, y el lote crudo tiene 5 items. Un banco mayor o un conjunto de defectos reales puede mover los bordes de las mesetas.
