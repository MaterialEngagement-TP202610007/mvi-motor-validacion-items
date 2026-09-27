import { DIMENSIONES, ID_COMPOSICION, type Dimension, type OrigenComprobacion, type Severidad } from "../tipos.js";
import type { Regla } from "./comun.js";

export const COMPOSICION = {
  id: ID_COMPOSICION,
  descripcion:
    "La dimension declarada tiene opcionesPorItem - 2 opciones y cada una de las otras dos dimensiones tiene 1.",
  severidad: "bloqueante" satisfies Severidad,
  fuente: "Diseno del instrumento; no deriva de la literatura de construccion de items",
  origen: "instrumento" satisfies OrigenComprobacion,
} as const;

function describir(reparto: Readonly<Record<Dimension, number>>): string {
  return DIMENSIONES.map((dimension) => `${dimension}:${reparto[dimension]}`).join(" ");
}

export const composicionDimensiones: Regla = {
  id: ID_COMPOSICION,
  medir(item, { catalogo }) {
    const n = catalogo.opcionesPorItem;
    const declarada = item.item.dimensionDeclarada;
    const esperado: Record<Dimension, number> = { V: 1, A: 1, K: 1 };
    esperado[declarada] = n - 2;
    const real: Record<Dimension, number> = { V: 0, A: 0, K: 0 };
    for (const opcion of item.opciones) {
      real[opcion.dimension]++;
    }
    const valorMedido = describir(real);
    const umbral = describir(esperado);
    // Si el numero de opciones no coincide, ya dispara longitud-opciones; evaluar
    // aqui contaria el mismo defecto dos veces.
    if (item.opciones.length !== n) {
      return {
        dispara: false,
        evaluada: false,
        valorMedido,
        umbral,
        severidad: COMPOSICION.severidad,
        mensaje: "no evaluada: el numero de opciones no coincide con el catalogo (lo reporta longitud-opciones)",
      };
    }
    const dispara = DIMENSIONES.some((dimension) => real[dimension] !== esperado[dimension]);
    return {
      dispara,
      valorMedido,
      umbral,
      severidad: COMPOSICION.severidad,
      mensaje: dispara
        ? `reparto de dimensiones ${valorMedido}; con ${declarada} declarada se espera ${umbral}`
        : `reparto de dimensiones ${valorMedido} conforme al diseno`,
    };
  },
};
