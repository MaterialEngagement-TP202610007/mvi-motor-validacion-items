# ADR-0023: Minimo de palabras para evaluar la legibilidad

Estado: aceptada. Fase: F8.

## Contexto

Con la formula de Fernandez Huerta calibrada, 9 de los 15 enunciados cortos del banco aprobado (5 a 13 palabras) quedaban por debajo del minimo de legibilidad del nivel 6. El analisis mostro que la causa dominante es la inestabilidad de P, silabas por cada 100 palabras, estimada sobre muy pocas palabras: cada silaba adicional desplaza el indice 60/n puntos, y la desviacion tipica de P en los cortos casi triplica la de los largos. El error de signo del termino de frases agrava el efecto, pero por si solo explica un unico caso.

## Decision

R2 recibe el parametro `minimoPalabras` en el catalogo (20 en el catalogo por defecto). Con menos palabras alfabeticas en el enunciado, la regla no se evalua: la medicion se marca con `evaluada: false`, no dispara y la evaluacion la excluye de la matriz de R2. La misma marca se aplica a `composicion-dimensiones` cuando el numero de opciones no coincide con el catalogo.

## Alternativas descartadas

- Medir R2 sobre el enunciado mas las opciones: revierte la decision de alcance de R2; las opciones son fragmentos que, contados como frases, elevan F, y con los datos del banco 12 de los 15 cortos quedaban por debajo de 70.
- Sustituir el termino de frases por palabras por frase (forma de Flesch): corrige el signo pero deja de ser la formula citada, invalida el rango calibrado sobre su escala (los 29 largos caian por debajo de 70) y no resuelve la inestabilidad de P.
- Adoptar otra formula espanola: cambia la fuente de R2 y requiere una escala propia; la inestabilidad en textos cortos persiste.
- Dejar R2 como advertencia: la medida seguiria siendo incorrecta y seguiria contando en las metricas.
- Contar los no evaluados como "no dispara": inflaria los verdaderos negativos de R2 con items que la regla no mide.

## Consecuencias

Los enunciados cortos no se controlan en legibilidad. El valor del minimo es una decision de diseno, documentada en `docs/metodo/calibracion-nivel-6.md`.
