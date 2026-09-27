// Cuantil por interpolacion lineal entre valores ordenados: posicion (n - 1) * q.
export function cuantil(ordenados: readonly number[], q: number): number {
  if (ordenados.length === 0) {
    throw new Error("cuantil de una lista vacia");
  }
  const posicion = (ordenados.length - 1) * q;
  const base = Math.floor(posicion);
  const inferior = ordenados[base]!;
  const superior = ordenados[Math.min(base + 1, ordenados.length - 1)]!;
  return inferior + (posicion - base) * (superior - inferior);
}

export interface Resumen {
  readonly n: number;
  readonly min: number;
  readonly q1: number;
  readonly mediana: number;
  readonly q3: number;
  readonly max: number;
  readonly media: number;
}

export function resumir(valores: readonly number[]): Resumen {
  const ordenados = [...valores].sort((a, b) => a - b);
  return {
    n: ordenados.length,
    min: ordenados[0]!,
    q1: cuantil(ordenados, 0.25),
    mediana: cuantil(ordenados, 0.5),
    q3: cuantil(ordenados, 0.75),
    max: ordenados[ordenados.length - 1]!,
    media: ordenados.reduce((a, b) => a + b, 0) / ordenados.length,
  };
}
