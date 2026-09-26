import { validarEntradaBanco } from "./entrada.js";
import type { Resultado } from "./motor.js";
import { redondear } from "./reglas/comun.js";
import { DIMENSIONES, type Catalogo, type Dimension, type Severidad } from "./tipos.js";

export interface CeldaPosicional {
  readonly conteo: number;
  readonly proporcion: number;
}

export type FilaPosicional = { readonly posicion: number } & Readonly<Record<Dimension, CeldaPosicional>>;

export interface AlertaPosicional {
  readonly dimension: Dimension;
  readonly posicion: number;
  readonly proporcion: number;
  readonly esperado: number;
  readonly umbral: number;
  readonly severidad: Severidad;
}

export interface ReporteBanco {
  readonly total: number;
  readonly analizados: number;
  readonly excluidos: readonly number[];
  readonly suficiente: boolean;
  readonly minimoItems: number;
  readonly umbral: number;
  readonly declaraciones: Readonly<Record<Dimension, number>>;
  readonly esperado: Readonly<Record<Dimension, number>>;
  readonly referencia: number;
  readonly matriz: readonly FilaPosicional[];
  readonly alertas: readonly AlertaPosicional[];
  readonly mensaje: string;
}

// Bajo orden aleatorio, con la dimension declarada ocupando n - 2 de n posiciones y
// cada una de las otras dos ocupando 1, la probabilidad de que X caiga en una
// posicion dada es p(X)(n - 2)/n + (1 - p(X))/n, donde p(X) es la proporcion de
// items que declaran X. Con declaraciones equilibradas vale 1/3 para cualquier n.
export function verificarBanco(valor: unknown, catalogo: Catalogo): Resultado<ReporteBanco> {
  const entrada = validarEntradaBanco(valor);
  if (!entrada.ok) {
    return entrada;
  }
  const { umbral, severidad, parametros } = catalogo.banco["distribucion-posicional"];
  const n = catalogo.opcionesPorItem;
  const items = entrada.entrada.items;
  const excluidos = items.flatMap((item, i) => (item.opciones.length === n ? [] : [i]));
  const analizados = items.filter((item) => item.opciones.length === n);
  const cantidad = analizados.length;
  const proporcion = (conteo: number) => (cantidad === 0 ? 0 : redondear(conteo / cantidad, 4));

  const declaraciones = porDimension((dimension) =>
    proporcion(analizados.filter((item) => item.dimensionDeclarada === dimension).length),
  );
  const esperado = porDimension((dimension) => {
    const p = declaraciones[dimension];
    return redondear((p * (n - 2)) / n + (1 - p) / n, 4);
  });

  const matriz: FilaPosicional[] = [];
  for (let posicion = 1; posicion <= n; posicion++) {
    const celdas = porDimension((dimension) => {
      const conteo = analizados.filter((item) => item.opciones[posicion - 1]?.dimension === dimension).length;
      return { conteo, proporcion: proporcion(conteo) };
    });
    matriz.push({ posicion, ...celdas });
  }

  const suficiente = cantidad >= parametros.minimoItems;
  const alertas: AlertaPosicional[] = suficiente
    ? matriz.flatMap((fila) =>
        DIMENSIONES.filter((dimension) => fila[dimension].proporcion > umbral).map((dimension) => ({
          dimension,
          posicion: fila.posicion,
          proporcion: fila[dimension].proporcion,
          esperado: esperado[dimension],
          umbral,
          severidad,
        })),
      )
    : [];

  let mensaje = `${alertas.length} alerta(s) de distribucion posicional sobre ${cantidad} items`;
  if (!suficiente) {
    mensaje = `${cantidad} items analizados, menos que el minimo de ${parametros.minimoItems}: la matriz se reporta sin alertas`;
  }
  return {
    ok: true,
    valor: {
      total: items.length,
      analizados: cantidad,
      excluidos,
      suficiente,
      minimoItems: parametros.minimoItems,
      umbral,
      declaraciones,
      esperado,
      referencia: redondear(1 / DIMENSIONES.length, 4),
      matriz,
      alertas,
      mensaje,
    },
    avisos: entrada.avisos,
  };
}

function porDimension<T>(calcular: (dimension: Dimension) => T): Record<Dimension, T> {
  return { V: calcular("V"), A: calcular("A"), K: calcular("K") };
}
