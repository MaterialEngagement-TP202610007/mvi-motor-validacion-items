import { normalizar, tokenizar } from "../texto.js";
import type { Catalogo, Dimension, IdComprobacion, Item, Nivel, Severidad } from "../tipos.js";

export interface Medicion {
  readonly dispara: boolean;
  readonly valorMedido: number | string;
  readonly umbral: number | string;
  readonly severidad: Severidad;
  readonly mensaje: string;
  // false cuando la regla no puede evaluarse sobre el item (por ejemplo, un
  // enunciado demasiado corto para estimar su legibilidad). Nunca dispara, y la
  // evaluacion la excluye de la matriz de la regla. Ausente equivale a true.
  readonly evaluada?: false;
}

export interface OpcionPreparada {
  readonly texto: string;
  readonly dimension: Dimension;
  readonly tokens: readonly string[];
}

export interface ItemPreparado {
  readonly item: Item;
  readonly tokensEnunciado: readonly string[];
  readonly opciones: readonly OpcionPreparada[];
}

// Texto contra el que R8 compara el enunciado; origen es "banco[i]" o "lote[i]".
export interface Comparable {
  readonly origen: string;
  readonly tokens: readonly string[];
}

export interface ContextoEvaluacion {
  readonly catalogo: Catalogo;
  readonly nivel: Nivel;
  readonly funcionales: ReadonlySet<string>;
  readonly comparables: readonly Comparable[];
}

export interface Regla {
  readonly id: IdComprobacion;
  medir(item: ItemPreparado, contexto: ContextoEvaluacion): Medicion;
}

export function prepararItem(item: Item): ItemPreparado {
  return {
    item,
    tokensEnunciado: tokenizar(item.enunciado),
    opciones: item.opciones.map((opcion) => ({ ...opcion, tokens: tokenizar(opcion.texto) })),
  };
}

export function crearContexto(catalogo: Catalogo, nivel: Nivel, comparables: readonly Comparable[]): ContextoEvaluacion {
  return {
    catalogo,
    nivel,
    funcionales: conjuntoNormalizado(catalogo.reglas["vocabulario-nivel"].parametros.palabrasFuncionales),
    comparables,
  };
}

// Las listas del catalogo verificado no cambian, asi que su version normalizada
// se calcula una sola vez por lista.
const conjuntos = new WeakMap<readonly string[], ReadonlySet<string>>();

export function conjuntoNormalizado(lista: readonly string[]): ReadonlySet<string> {
  let conjunto = conjuntos.get(lista);
  if (conjunto === undefined) {
    conjunto = new Set(lista.map(normalizar));
    conjuntos.set(lista, conjunto);
  }
  return conjunto;
}

export function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

export function numeroOpcion(indice: number): string {
  return `opcion ${indice + 1}`;
}
