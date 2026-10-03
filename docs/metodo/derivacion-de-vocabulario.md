# Derivacion del vocabulario del nivel 6

Este documento describe como se obtuvo `niveles[0].vocabulario` del catalogo por defecto (`catalogos/vak-primaria.json`), la lista que usa la regla `vocabulario-nivel` (R3): toda palabra de contenido del enunciado y de las opciones debe estar en el vocabulario del nivel.

## Procedimiento

Se sigue el mismo patron empirico que en la derivacion de los marcadores (`docs/metodo/derivacion-de-marcadores.md`): la lista se obtiene del banco de items aprobados por jueces expertos (`datos/items-aprobados.json`, 44 items, no versionado) y no de una lista externa.

1. Se toman todas las palabras del enunciado y de las cuatro opciones de cada item.
2. Se normalizan con la funcion `normalizar` del motor (NFC, minusculas con reglas del espanol, conservando tildes) y se tokenizan con `tokenizar`, igual que las procesa R3.
3. Se conservan las palabras de contenido: tokens alfabeticos que no estan en `palabrasFuncionales` del catalogo. Los tokens numericos se excluyen, como en R3.
4. La lista es el conjunto de formas distintas que aparecen, tal cual. No se lematiza, porque la comparacion de R3 es por forma exacta: "prefiero" y "prefieres" son entradas distintas.

El script `bench/derivar-vocabulario.ts` reproduce la lista:

```
npm run build
node dist/bench/derivar-vocabulario.js datos/items-aprobados.json catalogos/vak-primaria.json
```

Resultado: 1149 formas distintas. Esa lista base esta versionada, tal cual salio de este paso y del catalogo 0.3.0, en `catalogos/derivacion/vocabulario-base-nivel-6.json`; el catalogo guarda la lista expandida (seccion siguiente).

## Expansion por flexion regular (catalogo 0.4.0)

Una lista de 1149 formas exactas rechazaba items cuyas palabras eran flexiones de formas listadas (claras frente a claro, organiza frente a organizar). El catalogo 0.4.0 amplia la lista base solo por flexion regular del espanol, sin ningun corpus externo ([ADR-0026](../adr/0026-expansion-flexiva-del-vocabulario.md)). El script `bench/vocabulario/expandir.ts` hace, en este orden:

1. Flexion nominal de cada forma base: genero y numero (-o/-a/-os/-as, -e/-es, consonante + -es, -z/-ces, femenino de los nombres en -dor/-tor/-sor), cambios de tilde de las agudas en -n/-s y de las llanas en -en (organizacion/organizaciones, interes/intereses, imagen/imagenes) y adverbios en -mente sobre el femenino o el adjetivo invariable, y la inversa (claramente a clara y claro).
2. Flexion verbal regular, solo de verbos atestiguados: la forma es un infinitivo (con o sin enclitico) o tiene una desinencia inequivoca (-ando, -iendo, -aba y su serie, -aron, -ieron, condicional, -amos, -emos, -imos, -aramos, -ieramos). De cada infinitivo se genera presente, preterito, imperfecto, futuro, condicional, subjuntivo presente e imperfecto (-ra), imperativo (vosotros -ad/-ed/-id), gerundio y participio con genero y numero, con tildes escritas (NFC, [ADR-0006](../adr/0006-normalizacion-con-tildes.md)) y los cambios c/qu, g/gu, z/c ante e en los verbos en -ar (g/j y c/z ante a, o en -er/-ir). No se infieren verbos de terminaciones ambiguas (-o, -a, -e, -as, -es, -an, -en): esa variante amplia daba unas 74 mil formas y ninguna aprobacion mas.
3. Adverbios de clase cerrada (muy, mas, tambien, aqui, despues, asi y otros 43, con tildes), de la gramatica de la RAE y ASALE (2009), la fuente de `FUENTE_GRAMATICA`. Van al vocabulario y no a `palabrasFuncionales`, que tambien alimenta R6, R7 y R8.

El resultado es un superconjunto ordenado (`localeCompare("es")`), sin duplicados, en NFC y solo con formas alfabeticas. Siempre se parte de la lista base, nunca del catalogo expandido, de modo que repetirlo da el mismo resultado.

Para reproducirlo:

```
npm run build
node dist/bench/expandir-vocabulario.js catalogos/derivacion/vocabulario-base-nivel-6.json --catalogo catalogos/vak-primaria.json
```

Sin `--catalogo` imprime la lista en JSON. Los conteos salen por la salida de error:

| Etapa | Formas |
|---|---|
| Base (items aprobados) | 1149 |
| Flexion nominal (nuevas) | 2743 |
| Flexion verbal (nuevas) | 8142 |
| Adverbios cerrados (nuevos) | 34 |
| Total | 12068 |

Los 49 adverbios aportan 34 formas nuevas porque 15 ya estaban en la base. Un test (`test/bench/vocabulario-expandir.test.ts`) comprueba que `niveles[0].vocabulario` del catalogo por defecto es exactamente esta expansion de la base.

## Limitaciones

- Una lista derivada de 44 items es corta. R3 rechazara palabras apropiadas para 6to de primaria que no aparecen en el banco, incluidas otras formas flexionadas de palabras que si aparecen.
- La lista refleja el vocabulario que usaron los items aprobados, no un corpus de referencia del nivel: una palabra poco adecuada para el nivel que figure en un item aprobado queda admitida.
- Como el vocabulario se deriva de los mismos items aprobados, R3 no dispara en ninguno de ellos por construccion. La tasa de falsos positivos de R3 sobre los positivos es 0 por definicion y no aporta evidencia sobre la regla; solo los items nuevos (lote crudo) y los negativos construidos para R3 la ponen a prueba.
- La expansion es solo regular. Los verbos irregulares o con cambio de raiz (poder, querer, pensar, construir), los plurales y generos irregulares y la derivacion (diminutivos, aumentativos, prefijos) no se cubren; el lexema nuevo (dibujar, alumnos) tampoco: sigue contando como palabra fuera del vocabulario y lo absorbe la tolerancia de R3.
- Una forma generada puede no existir (el paradigma de un falso infinitivo, un plural sin uso). No afecta a la regla porque esas formas no aparecen en texto real.
- El cambio se midio con el mismo lote de 9 items que lo motivo, de un solo generador, y el recall de R3 sobre negativos construidos no se pudo medir (`datos/` no estaba disponible): vease `docs/metodo/calibracion-umbrales.md`.
