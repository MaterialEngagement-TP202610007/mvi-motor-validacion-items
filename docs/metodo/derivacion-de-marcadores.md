# Derivacion empirica de los marcadores VAK

Este documento describe como se obtuvieron las listas `marcadores.V`, `marcadores.A` y `marcadores.K` del catalogo por defecto (`catalogos/vak-primaria.json`) y como se clasifican las opciones aprobadas que quedan sin marcador. Los marcadores alimentan la regla `correspondencia-dimension` (R9), que exige que cada opcion contenga al menos un marcador lexico de la dimension que declara.

## Fuente de datos

Los marcadores se derivan del banco de items aprobados por jueces expertos (`datos/items-aprobados.json`, no versionado), y no de una lista externa: 44 items con 4 opciones cada uno, 176 opciones en total, de las cuales 60 declaran V, 59 declaran A y 57 declaran K.

Las palabras se comparan normalizadas (NFC, minusculas, con tildes) y sin lematizar, igual que las compara el motor. Se consideran palabras de contenido los tokens alfabeticos que no estan en `palabrasFuncionales` del catalogo. Una palabra "aparece en una opcion" si figura al menos una vez en su texto; los conteos son de opciones, no de apariciones.

## Procedimiento

1. Se agrupan las opciones por su campo `dimension`.
2. Son candidatas, en cada dimension, las palabras de contenido que aparecen en al menos dos opciones de esa dimension.
3. Criterio de dominancia. Un candidato se asigna a la dimension donde aparece en mas opciones. Se conserva si aparece solo en esa dimension y en al menos 2 opciones, o si esa dimension concentra al menos el 80 % de sus apariciones y aparece en al menos 4 opciones de ella. Si no cumple ninguna de las dos condiciones, se descarta. Cada palabra queda en una sola dimension: las listas son disjuntas.
4. Filtro semantico: de lo que queda se conserva solo lo que pertenece al campo semantico de su dimension (ver "Filtro semantico").
5. Formas flexionadas: se agregan las formas de la misma palabra (plural, genero, conjugaciones del mismo verbo) tal como aparecen en el banco, siempre que no aparezcan en opciones de otra dimension. La comparacion del motor es por forma exacta; sin este paso, "observar" y "observando" no contarian aunque "observo" sea marcador.

El criterio de dominancia del paso 3 sustituye a un criterio anterior de exclusividad absoluta, que descartaba toda palabra con una sola aparicion en otra dimension. Ese criterio eliminaba "voz" (26 opciones de A y 1 de V) y "alta" (13 de A y 1 de V), los dos marcadores mas frecuentes de A. Una aparicion cruzada aislada se trata como ruido, no como ambiguedad; el minimo de 4 opciones exige que la dominancia se apoye en un numero suficiente de apariciones. Las palabras que aparecen solo en su dimension conservan el minimo de 2 opciones del paso 2.

El criterio se aplica sin excepciones manuales: una palabra que no lo cumple no entra, aunque pertenezca al campo semantico.

## Filtro semantico

### Campos de cada dimension

Son criterios semanticos, no la lista final; la lista final sale del banco.

- V, percepcion visual y representaciones graficas: ver, observar, mirar, imagen, color, esquema, flecha, mapa, grafico, infografia, diagrama, video, cartel, mural, fotografia, dibujo, tabla, plano, icono, simbolo, vistazo, visual, luz, diseno.
- A, percepcion auditiva y lenguaje oral: voz, escuchar, oir, sonido, grabar, grabacion, audio, podcast, narrar, narracion, contar, relato, conversar, conversacion, debate, debatir, discutir, hablar, decir, entonacion, melodia, dialogo, entrevista, charla, oral, verbalmente.
- K, manipulacion, movimiento y practica corporal: manipular, mover, movimiento, mano, cuerpo, tocar, armar, construir, maqueta, textura, pieza, practicar, practico, ensayar, experimentar, recorrer, desplazar, fisico, manual, arcilla, plastilina, arena, herramienta, ejercicio, taller, encajar, probar, explorar, recrear, interactuar.

### Exclusiones obligatorias

Se excluyen aunque pasen los filtros anteriores:

- Todas las formas de "sentir" y "sentirse": aparecen en opciones de V, A y K por igual y anularian la capacidad discriminante de R9.
- "hacer", "haces", "haciéndolo", "participar", "formas", "tono", "tonos", "ritmo": aparecen en mas de una dimension del banco.
- "ritmos": aunque solo aparece en A, se excluye por coherencia con la exclusion de "ritmo".

### Decisiones sobre candidatos dudosos

Incluidos aunque su pertenencia al campo es discutible: panel, cuadro, llamativos, pizarra y pizarras (V); gestos y bloques (K).

Excluidos por ambiguos o por no pertenecer al campo: muestren, resalten, apreciar, mental, recorrido (su campo es K), grande, tamaño, flujo, señalen, organizo, guía (V); palabras, frase, preguntas, pausas, intercambiar, intercambiemos, detalladas, detallada, historia, grupo, amigos, compañeros, tema, clave, mensaje (A); simular, objetos, materiales, papel, realizar, frente, escala, lugar, captaría, prototipo, engranajes (K); y las palabras genericas presentes en las tres dimensiones, como "paso", "mejor", "más" o "claro".

Dos palabras que en una primera revision se descartaron en el filtro semantico se reconsideraron y se incluyen. Ambas cumplen el criterio de dominancia por si mismas:

- "directamente" (K): aparece en 10 opciones de K y en ninguna otra. Se habia descartado por ser un adverbio; se incluye porque discrimina la dimension, que es lo que mide R9, con independencia de su categoria gramatical.
- "grupal" (A): aparece en 3 opciones de A y en ninguna otra; pertenece al campo de interaccion oral.

No incluidos porque no cumplen el criterio:

- Formas del verbo "practicar" ("practicando", "practicándolo", "practicas", "practicamos", "practico"): cada una aparece en una sola opcion, por debajo del minimo de 2 del paso 2, y el paso 5 solo agrega formas de la misma palabra, no de otra clase ("práctica", "prácticas", "práctico" y "prácticos" si son marcadores). El infinitivo "practicar" aparece ademas en una opcion de A.

### Decision y costo: el metodo sin excepciones manuales

Las formas de "practicar" pertenecen al campo de K y en una version previa de las listas se incluyeron como excepcion al paso 2. Se retiraron para que el metodo no tenga ninguna excepcion manual: el mismo criterio que excluye "ver", "explicación" y "música" se aplica tambien a ellas.

La decision tiene un costo medido. Sin esas formas, R9 dispara en un item aprobado mas (14 de 44 en lugar de 13) y dos opciones quedan sin marcador (21/op2 y 43/op1), ambas clasificadas como falta de marcador. Se asumio ese falso positivo adicional a cambio de un metodo que se aplica igual a todas las palabras.

- Familia de "explicación" (explicación, explicaciones, explique, explicando, explicaría, explicarles, explicárselo, explican, explicas, explicarlo, explicativo, explico): la familia completa aparece en 15 opciones de A, 2 de V y 2 de K, un 78,9 % en A, por debajo del 80 %.
- "música": 2 opciones de A y 1 de K (66,7 %).
- "ver": 3 opciones de V y 1 de K (75 %). Es el verbo nuclear del campo visual, pero no se hace una excepcion manual: el criterio que excluye "explicación" y "música" se aplica igual a "ver".

## Listas resultantes

34 marcadores de V, 45 de A y 46 de K, disjuntos entre si, sin palabras funcionales y sin ninguna de las exclusiones obligatorias. El verificador del catalogo no reporta marcadores repetidos, dimensiones sin marcadores, marcadores duplicados ni marcadores que sean palabras funcionales.

- V: carteles, colores, colorido, cuadro, diagrama, diagramas, diseño, diseños, esquema, esquemas, flechas, fotografías, gráficos, imágenes, infografía, infografías, llamativos, luces, mapa, mapas, observando, observar, observara, observo, panel, pizarra, pizarras, tablas, videos, vistazo, visual, visuales, visualizar, visualmente
- A: alta, audio, conversamos, converso, debate, debates, debatiendo, debatimos, debatir, diálogo, diálogos, entonaciones, entonación, entrevista, entrevistas, escuchamos, escuchando, escuchar, escuchas, escucho, grabaciones, grabamos, grabando, grabar, grabo, grupal, hablando, hablar, hablas, narración, narrada, narramos, narrando, narrara, narre, narro, podcast, podcasts, relato, relatos, sonidos, suene, suenen, voces, voz
- K: arcilla, arena, armarlo, armaría, bloques, construir, construyendo, construyo, cuerpo, directamente, ejercicio, ejercicios, encajan, encajarlos, experimentando, experimentar, experimentas, experimento, físicamente, gestos, herramientas, manipulando, manipular, manipularlo, manipularlos, manos, maqueta, maquetas, mover, moverme, moverte, moviendo, moviéndolos, muevo, piezas, plastilina, probando, probar, práctica, prácticas, práctico, prácticos, recreando, recrear, textura, texturas

## Resultado de R9 sobre los items aprobados

Con estas listas y umbral 1, R9 dispara en 14 de los 44 items aprobados: 5, 7, 8, 10, 11, 12, 13, 21, 25, 27, 41, 42, 43 y 45. Hay 17 opciones sin ningun marcador propio. De los 30 items que pasan, 19 tienen como minimo un marcador en su opcion mas pobre y 11 tienen dos o mas.

### Criterio de clasificacion

Cada opcion sin marcador se clasifica con este criterio:

- Falta de marcador: la opcion contiene al menos una palabra del campo semantico de su dimension que no quedo como marcador, porque no cumplio el criterio de frecuencia o de dominancia, o porque aparece en una sola opcion. R9 dispara por una limitacion de la lista derivada, no del item.
- No expresa lexicamente su dimension: la opcion no contiene ninguna palabra del campo semantico de su dimension. R9 acierta y el problema esta en el item, aunque haya sido aprobado por los jueces.

La clasificacion se hizo revisando todas las palabras de contenido de cada opcion, no solo la mas frecuente. Entre parentesis, las opciones V/A/K del banco en que aparece cada palabra.

### Falta de marcador (13 opciones)

- 5/op3 (A): "explicación" (0/6/0) y "oral" (0/1/0). La familia de "explicación" no alcanza la dominancia; "oral" aparece una vez.
- 8/op4 (A): "orales" (0/1/0), "conferencias" (0/1/0), "explicaciones" (0/1/0). Una aparicion cada una.
- 10/op2 (A): "música" (0/2/1), "ruido" (0/1/0). "música" no alcanza la dominancia; "ruido" aparece una vez.
- 11/op4 (V): "ver" (3/0/1), "video" (2/1/0). Ninguna alcanza la dominancia.
- 12/op4 (K): "pruebas" (0/0/1), de la familia de "probar". Una aparicion.
- 13/op1 (K): "practicar" (0/1/1). Aparece una vez en K y una en A.
- 21/op2 (K): "practicando" (0/0/1), "ensayando" (0/1/2), "movimientos" (0/1/3), "ensamblar" (0/0/1), "cargar" (0/0/1). "ensayando" y "movimientos" no alcanzan la dominancia; las demas aparecen una vez. Queda sin marcador por la exclusion de las formas de "practicar".
- 25/op4 (K): "ensayar" (0/0/1), "interactúan" (0/0/1), "movimientos" (0/1/3), "agarramos" (0/0/1). "movimientos" no alcanza la dominancia (75 %); las demas aparecen una vez.
- 27/op4 (K): "armo" (3/0/1). Caso limite: "armar" pertenece al campo de K, pero en este banco "armo" aparece en 3 opciones de V y en 1 de K, lo que hace ambigua la palabra; no puede ser marcador de K sin contradecir su distribucion.
- 41/op2 (V): "pantallas", "proyecciones", "hologramas", "paisajes", "vibrantes" (cada una 1/0/0), y "muestren" (6/0/0), excluida por ambigua.
- 42/op1 (A): "verbalmente" (0/1/0), "explique" (1/2/0). Una aparicion y dominancia insuficiente.
- 43/op1 (K): "practicándolo" (0/0/1). Una aparicion; queda sin marcador por la exclusion de las formas de "practicar".
- 45/op2 (K): "físicas" (0/0/1), "manuales" (0/0/1). Una aparicion cada una.

### No expresa lexicamente su dimension (4 opciones)

Opciones aprobadas por los jueces cuyo texto no contiene ninguna palabra del campo semantico de la dimension que declaran:

- 5/op2 (K): haciéndolo, mismo, guía, paso. La unica palabra de actividad es "haciéndolo", excluida por aparecer en mas de una dimension.
- 7/op3 (K): escribir, información, veces, papel.
- 12/op3 (V): lees, manual, guía, usuario. Describe la lectura de un manual; la lectura no esta en el campo de V.
- 43/op4 (K): haciéndolo, paso, retroalimentación, inmediata. Igual que 5/op2.

### Por item

- R9 dispara solo porque una opcion no expresa su dimension: item 7.
- Dispara por las dos causas: items 5, 12 y 43.
- Dispara solo por falta de marcador: items 8, 10, 11, 13, 21, 25, 27, 41, 42 y 45.
