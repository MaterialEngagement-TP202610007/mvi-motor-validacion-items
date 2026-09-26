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

function terminaEn(token: string, sufijos: readonly string[]): boolean {
  // La raiz debe tener al menos una letra: "ver" es infinitivo, "ir" no se detecta.
  return sufijos.some((sufijo) => token.endsWith(sufijo) && token.length >= sufijo.length + 1);
}

// Heuristica: clasifica cada opcion por su primera palabra. Las listas cerradas
// tienen prioridad sobre los sufijos; "otra" agrupa verbos conjugados, sustantivos
// y adjetivos, que sin analisis morfologico no se distinguen.
export function categoriaDeInicio(
  primera: string | undefined,
  parametros: ParametrosReglas["homogeneidad-opciones"],
): CategoriaInicio {
  if (primera === undefined || !esAlfabetico(primera)) {
    return "otra";
  }
  if (conjuntoNormalizado(parametros.determinantes).has(primera)) {
    return "determinante";
  }
  if (conjuntoNormalizado(parametros.preposiciones).has(primera)) {
    return "preposicion";
  }
  if (conjuntoNormalizado(parametros.pronombres).has(primera)) {
    return "pronombre";
  }
  if (terminaEn(primera, parametros.sufijosGerundio)) {
    return "gerundio";
  }
  if (terminaEn(primera, parametros.sufijosInfinitivo)) {
    return "infinitivo";
  }
  return "otra";
}

export const homogeneidadOpciones: Regla = {
  id: "homogeneidad-opciones",
  medir(item, { catalogo }) {
    const configuracion = catalogo.reglas["homogeneidad-opciones"];
    const categorias = item.opciones.map((opcion) => categoriaDeInicio(opcion.tokens[0], configuracion.parametros));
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
