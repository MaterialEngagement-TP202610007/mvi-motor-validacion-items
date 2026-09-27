# ADR-0022: Evaluacion del nucleo por conjunto y barrido por reevaluacion

Estado: aceptada. Fase: F8.

## Contexto

El conjunto etiquetado tiene cuatro partes con papeles distintos: positivos aprobados por jueces, negativos construidos a partir de ellos con una sola regla rota, un conjunto anecdotico de negativos reales y un lote crudo sin etiquetas. Los umbrales de cuatro reglas y los de la verificacion de banco estan en PENDIENTE y se fijan con esta misma evaluacion.

## Decision

- La evaluacion llama al nucleo (`medirLote`), no a la API, y reporta cada conjunto por separado, nunca agregados.
- Positivos: un lote en el orden del archivo, sin banco externo. Lote crudo: un lote contra el banco de aprobados, como lo haria el servicio. Negativos reales: sin metricas, solo sus disparos.
- Negativos construidos: cada uno por separado, con el banco formado por los aprobados menos su `itemOrigen`. Comparten enunciado con su item de origen y un mismo item base se repite entre reglas; evaluados como lote, `independencia-banco` dispararia en casi todos.
- La plantilla editada a mano se suma a los negativos construidos; si tiene entradas sin editar la evaluacion falla y las lista, salvo que se excluya explicitamente.
- Barrido: para cada valor del umbral de una regla se reevalua con una copia verificada del catalogo en la que solo cambia ese umbral. Los valores que el verificador rechaza se omiten con el motivo. Para `homogeneidad-opciones` solo se barren los valores k/n alcanzables. La verificacion de banco se barre de forma descriptiva, sin metricas.
- Los umbrales en PENDIENTE exigen un valor provisional explicito, que el informe registra. Las metricas por regla del barrido no dependen de ellos, porque cada regla solo lee su propio umbral.

## Alternativas descartadas

- Evaluar a traves de la API: mediria tambien la capa HTTP y exigiria levantar el servicio; la latencia se mide aparte.
- Evaluar los negativos construidos como un lote o contra el banco completo: `independencia-banco` dispararia por el propio item de origen.
- Barrer comparando el valor medido con cada umbral fuera de las reglas: duplicaria la logica de comparacion, incluido el redondeo, y podria divergir de la del motor.
- Rellenar los umbrales PENDIENTE con valores por defecto: introduciria una calibracion no decidida por el autor.

## Consecuencias

El resultado de `independencia-banco` en los positivos depende del orden del archivo. El informe marca el valor de mayor F1 en los negativos construidos y su tasa de falsos positivos en los positivos; la eleccion del umbral queda en manos del autor.
