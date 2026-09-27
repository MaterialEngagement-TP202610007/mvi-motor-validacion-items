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

Resultado: 1149 formas distintas, ordenadas alfabeticamente en el catalogo.

## Limitaciones

- Una lista derivada de 44 items es corta. R3 rechazara palabras apropiadas para 6to de primaria que no aparecen en el banco, incluidas otras formas flexionadas de palabras que si aparecen.
- La lista refleja el vocabulario que usaron los items aprobados, no un corpus de referencia del nivel: una palabra poco adecuada para el nivel que figure en un item aprobado queda admitida.
- Como el vocabulario se deriva de los mismos items aprobados, R3 no dispara en ninguno de ellos por construccion. La tasa de falsos positivos de R3 sobre los positivos es 0 por definicion y no aporta evidencia sobre la regla; solo los items nuevos (lote crudo) y los negativos construidos para R3 la ponen a prueba.
