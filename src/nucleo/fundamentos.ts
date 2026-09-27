import type { IdComprobacion } from "./tipos.js";

// Afirmaciones sobre el funcionamiento del espanol en las que se apoya el motor.
// Son hechos de la lengua y llevan la cita verificada por el autor.
export interface FundamentoLengua {
  readonly tema: string;
  readonly descripcion: string;
  readonly fuente: string;
  readonly usadoEn: readonly IdComprobacion[];
}

export const FUENTE_ORTOGRAFIA =
  "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2010). Ortografia de la lengua espanola. Madrid: Espasa";

export const FUENTE_GRAMATICA =
  "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa";

export const FUNDAMENTOS_LENGUA: readonly FundamentoLengua[] = [
  {
    tema: "silabeo",
    descripcion:
      "Conteo de silabas por nucleos vocalicos: diptongos, triptongos, hiatos por vocales abiertas o por tilde, h intercalada y y final como vocal.",
    fuente: FUENTE_ORTOGRAFIA,
    usadoEn: ["legibilidad-nivel"],
  },
  {
    tema: "legibilidad",
    descripcion: "Indice de legibilidad calculado con silabas y frases por cada 100 palabras; coeficientes en el catalogo.",
    fuente: "formula de Fernandez Huerta (1959)",
    usadoEn: ["legibilidad-nivel"],
  },
  {
    tema: "listas-funcionales",
    descripcion:
      "Listas cerradas del espanol: articulos, determinantes, preposiciones, conjunciones y pronombres, pronombres atonos que se anteponen o se unen al verbo, y sufijos de infinitivo y gerundio.",
    fuente: FUENTE_GRAMATICA,
    usadoEn: ["vocabulario-nivel", "homogeneidad-opciones", "exclusividad-opciones", "independencia-banco"],
  },
  {
    tema: "concordancia-negativa",
    descripcion:
      "Un termino negativo posterior a una negacion dentro de la misma clausula concuerda con ella y no forma doble negacion.",
    fuente: FUENTE_GRAMATICA,
    usadoEn: ["redaccion-positiva"],
  },
];
