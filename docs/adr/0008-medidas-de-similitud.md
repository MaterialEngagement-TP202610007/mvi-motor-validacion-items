# ADR-0008: Jaccard y solapamiento, elegidos por regla

Estado: aceptada. Fase: F3.

## Contexto

R7 compara las opciones de un item entre si y R8 compara el enunciado con el banco y el lote. Ambas usan tokens normalizados y excluyen palabras funcionales, pero no miden lo mismo: R7 busca opciones que se solapen y R8 enunciados parecidos.

## Decision

`texto.ts` implementa dos medidas sobre conjuntos de tokens: Jaccard, |A interseccion B| / |A union B|, y solapamiento, |A interseccion B| / min(|A|, |B|). La medida es un parametro de cada regla en el catalogo; por defecto R7 usa solapamiento, porque una opcion contenida en otra es un solapamiento, y R8 usa Jaccard, que es simetrica. Si ambos textos quedan vacios tras excluir las funcionales, se comparan completos.

## Alternativas descartadas

- Dice: es una transformacion monotona de Jaccard (2J / (1 + J)); ordena igual y no aporta un criterio distinto.
- Coseno sobre frecuencias: pondera repeticiones, casi inexistentes en textos de pocas palabras, y es menos interpretable al fijar un umbral.
- Distancia de edicion o n-gramas de caracteres: mide parecido de escritura, no de contenido.
- Representaciones vectoriales aprendidas: requieren librerias de NLP, excluidas.

## Consecuencias

Sin lematizacion "ver" y "viendo" son tokens distintos. Los umbrales se calibran con el barrido de F8.
