# ADR-0026: Expansion flexiva del vocabulario del nivel 6 y tolerancia de R3 en 5

Estado: aceptada. Complementa a [ADR-0025](0025-r3-en-dos-bandas.md).

## Contexto

Con el catalogo 0.3.0 (R3 con tolerancia 2) solo 2 de los 9 items generados por el backend de MathE se aprobaban. Las palabras fuera del vocabulario eran, en su mayoria, flexiones regulares de formas que si estan en la lista (claras frente a claro, grupales frente a grupal, organiza frente a organizar, organizacion frente a organizaciones) y adverbios comunes (muy, tambien, mas). La lista de 1149 formas exactas se derivo de 44 items aprobados ([ADR-0006](0006-normalizacion-con-tildes.md): una palabra sin su tilde es otra forma, y no hay lematizacion), de modo que cada flexion ausente cuenta como una palabra fuera del vocabulario.

El responsable del instrumento eligio ampliar la lista sin traer vocabulario de fuera: solo por flexion regular de las mismas formas derivadas de items aprobados por expertos.

## Decision

1. El vocabulario del nivel 6 es la expansion flexiva determinista de la lista base de 1149 formas (`catalogos/derivacion/vocabulario-base-nivel-6.json`, identica a la del catalogo 0.3.0). La expansion la hace `bench/vocabulario/expandir.ts` (CLI `bench/expandir-vocabulario.ts`) y siempre parte de la lista base, nunca del catalogo ya expandido, de modo que es reproducible e idempotente. Un test verifica que el vocabulario del catalogo por defecto es exactamente la expansion de la base.
2. La expansion agrega solo:
   - Flexion nominal: genero y numero (-o/-a/-os/-as, -e/-es, consonante + -es, -z/-ces, femenino de los nombres en -dor/-tor/-sor), cambios de tilde segun las reglas de acentuacion (organizacion/organizaciones, interes/intereses, imagen/imagenes) y adverbios en -mente a partir del femenino o del adjetivo invariable (y la inversa, claramente a clara y claro).
   - Flexion verbal regular, solo de verbos atestiguados: un infinitivo (con o sin enclitico) o una forma con desinencia verbal inequivoca (gerundio, imperfecto en -aba, preterito -aron/-ieron, condicional, primera persona del plural). De cada infinitivo se genera el paradigma regular: presente, preterito, imperfecto, futuro, condicional, subjuntivo presente e imperfecto (-ra), imperativo (tu como tercera persona, vosotros -ad/-ed/-id), gerundio y participio con genero y numero, con las tildes escritas y los cambios ortograficos c/qu, g/gu y z/c ante e en los verbos en -ar (g/j y c/z ante a, o en -er/-ir).
   - Una lista cerrada de 49 adverbios (muy, mas, tambien, aqui, despues, asi...), con sus tildes. Es una clase cerrada de la gramatica de la RAE y ASALE (2009), la misma fuente de `FUENTE_GRAMATICA` en `src/nucleo/fundamentos.ts`.
3. Los adverbios cerrados van al vocabulario, no a `palabrasFuncionales`. Esa lista tambien alimenta R6, R7 y R8 (clasificacion del inicio de las opciones y similitud); moverlas alteraria reglas calibradas con barridos propios, para resolver un problema que es solo de R3.
4. El catalogo 0.4.0 usa el vocabulario expandido (12068 formas) y `umbral: 5` en R3. N = 5 sale de medir el lote de 9 items con el vocabulario expandido (tabla en `docs/metodo/calibracion-umbrales.md`): N = 2 aprueba 3, N = 3 aprueba 4, N = 4 aprueba 7, N = 5 aprueba 8 y N = 6 tambien 8. El unico rechazo restante lo causa R2 (legibilidad de q37), no R3.

## Alternativas descartadas

- Corpus de subtitulos de peliculas para adultos (SUBTLEX-ESP): es la fuente de frecuencias mas usada, pero no representa el lenguaje de 6to de primaria; el responsable del instrumento la rechazo.
- Corpus infantiles (LEXIN, ONESC): no se pueden descargar; el repositorio de CONICET no estaba accesible.
- Inferencia amplia de verbos a partir de terminaciones ambiguas (-o, -a, -e, -as, -es, -an, -en): produce unas 74 mil formas y no aprobo ningun item mas que la variante conservadora en el lote medido. Las formas inventadas de sustantivos como "mesa" solo ensucian la lista.
- Mover los adverbios a `palabrasFuncionales`: alteraria R6, R7 y R8 (punto 3).
- Dejar R3 en tolerancia 2 con el vocabulario expandido: solo aprueba 3 de 9.

## Consecuencias

- R3 es mucho mas permisiva: el vocabulario crece de 1149 a 12068 formas y se toleran hasta 5 palabras distintas fuera de ella como advertencia. Con N = 5, un item que antes se rechazaba por R3 pasa con advertencias; las advertencias deben mostrarse al docente.
- El lote de 9 items motivo y a la vez midio el cambio: el valor de N y la expansion pueden estar sobreajustados a un solo generador y a 9 items. Debe revisarse con un lote mayor.
- La morfologia regular puede admitir formas inexistentes, por ejemplo el paradigma completo de un falso infinitivo ("mujer" se trata como verbo en -er) o plurales sin uso. Es inocuo: esas formas no aparecen en texto real y no hacen que R3 rechace ni apruebe un item por si solas.
- Los verbos irregulares o con cambio de raiz (poder, querer, pensar, construir) y la derivacion (diminutivos, prefijos) no quedan cubiertos; sus formas siguen contando como palabras fuera del vocabulario.
- No se pudo medir el recall de R3 sobre negativos construidos (`datos/` no esta disponible en esta maquina), asi que `npm run evaluar` no se repitio. Con vocabulario ampliado y tolerancia 5, ese recall baja y esta sin medir.
- El catalogo pasa de 24 KB a 184 KB; el arranque sigue en decenas de milisegundos y `GET /reglas` devuelve unos 157 KB.
