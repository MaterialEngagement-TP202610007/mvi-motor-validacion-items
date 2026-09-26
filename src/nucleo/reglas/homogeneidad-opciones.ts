import { esAlfabetico } from "../texto.js";
import type { ParametrosReglas } from "../tipos.js";
import { conjuntoNormalizado, redondear, type Regla } from "./comun.js";

export type CategoriaInicio =
  | "determinante"
  | "preposicion"
  | "pronombre"
  | "gerundio"
  | "infinitivo"
  | "otra";

type ParametrosHomogeneidad = ParametrosReglas["homogeneidad-opciones"];

// Maximo de encliticos encadenados que se separan de un verbo ("dandoselo").
const MAXIMO_ENCLITICOS = 2;

// La tilde que el enclitico anade al verbo ("haciendolo" con tilde) no forma parte
// del sufijo: se quita solo para comparar terminaciones.
const SIN_TILDE: Readonly<Record<string, string>> = { "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u" };

function sinTilde(token: string): string {
  return [...token].map((letra) => SIN_TILDE[letra] ?? letra).join("");
}

function terminaEn(token: string, sufijos: readonly string[]): boolean {
  // La raiz debe tener al menos una letra: "ver" es infinitivo, "ir" no se detecta.
  const base = sinTilde(token);
  return sufijos.some((sufijo) => {
    const terminacion = sinTilde(sufijo);
    return base.endsWith(terminacion) && base.length >= terminacion.length + 1;
  });
}

function formaNoPersonal(token: string, parametros: ParametrosHomogeneidad): "gerundio" | "infinitivo" | undefined {
  if (terminaEn(token, parametros.sufijosGerundio)) {
    return "gerundio";
  }
  if (terminaEn(token, parametros.sufijosInfinitivo)) {
    return "infinitivo";
  }
  return undefined;
}

// Un gerundio o infinitivo con pronombres encliticos ("practicandolo", "hacerlo")
// se reconoce separando hasta dos cliticos del final y comprobando la raiz.
function formaConEncliticos(
  token: string,
  parametros: ParametrosHomogeneidad,
  restantes: number,
): "gerundio" | "infinitivo" | undefined {
  const directa = formaNoPersonal(token, parametros);
  if (directa !== undefined || restantes === 0) {
    return directa;
  }
  for (const clitico of parametros.cliticos) {
    if (token.endsWith(clitico) && token.length > clitico.length) {
      const forma = formaConEncliticos(token.slice(0, -clitico.length), parametros, restantes - 1);
      if (forma !== undefined) {
        return forma;
      }
    }
  }
  return undefined;
}

// Heuristica: clasifica cada opcion por su palabra inicial. Los cliticos
// procliticos seguidos de otra palabra se saltan, porque la estructura la marca el
// verbo ("Lo entenderia" y "Me quedaria" son la misma); lo, la, los y las se
// tratan como cliticos aunque tambien puedan ser articulos. Despues, las listas
// cerradas tienen prioridad sobre los sufijos; "otra" agrupa verbos conjugados,
// sustantivos y adjetivos, que sin analisis morfologico no se distinguen.
export function categoriaDeInicio(tokens: readonly string[], parametros: ParametrosHomogeneidad): CategoriaInicio {
  const cliticos = conjuntoNormalizado(parametros.cliticos);
  let posicion = 0;
  while (posicion < tokens.length - 1 && cliticos.has(tokens[posicion] ?? "")) {
    posicion++;
  }
  const inicial = tokens[posicion];
  if (inicial === undefined || !esAlfabetico(inicial)) {
    return "otra";
  }
  if (conjuntoNormalizado(parametros.determinantes).has(inicial)) {
    return "determinante";
  }
  if (conjuntoNormalizado(parametros.preposiciones).has(inicial)) {
    return "preposicion";
  }
  if (conjuntoNormalizado(parametros.pronombres).has(inicial)) {
    return "pronombre";
  }
  return formaConEncliticos(inicial, parametros, MAXIMO_ENCLITICOS) ?? "otra";
}

export const homogeneidadOpciones: Regla = {
  id: "homogeneidad-opciones",
  medir(item, { catalogo }) {
    const configuracion = catalogo.reglas["homogeneidad-opciones"];
    const categorias = item.opciones.map((opcion) => categoriaDeInicio(opcion.tokens, configuracion.parametros));
    const frecuencias = new Map<CategoriaInicio, number>();
    for (const categoria of categorias) {
      frecuencias.set(categoria, (frecuencias.get(categoria) ?? 0) + 1);
    }
    let dominante: CategoriaInicio = "otra";
    let maxima = 0;
    for (const [categoria, frecuencia] of frecuencias) {
      if (frecuencia > maxima) {
        dominante = categoria;
        maxima = frecuencia;
      }
    }
    const proporcion = redondear(maxima / Math.max(1, categorias.length), 4);
    const dispara = proporcion < configuracion.umbral;
    return {
      dispara,
      valorMedido: proporcion,
      umbral: configuracion.umbral,
      severidad: configuracion.severidad,
      mensaje: `${maxima} de ${categorias.length} opciones comienzan con ${dominante}; categorias por opcion: ${categorias.join(", ")}`,
    };
  },
};
