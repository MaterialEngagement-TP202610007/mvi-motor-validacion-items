export interface Matriz {
  vp: number;
  fp: number;
  vn: number;
  fn: number;
}

export interface Metricas {
  readonly precision: number | null;
  readonly recall: number | null;
  readonly f1: number | null;
  readonly tasaFalsosPositivos: number | null;
  readonly n: number;
}

export function matrizVacia(): Matriz {
  return { vp: 0, fp: 0, vn: 0, fn: 0 };
}

export function registrar(matriz: Matriz, esperado: boolean, predicho: boolean): void {
  if (esperado && predicho) {
    matriz.vp++;
  } else if (esperado) {
    matriz.fn++;
  } else if (predicho) {
    matriz.fp++;
  } else {
    matriz.vn++;
  }
}

// Un cociente con denominador cero no es 0 sino "no definido" (null): en un
// conjunto sin positivos, por ejemplo, la precision y el recall no existen.
function cociente(a: number, b: number): number | null {
  return b === 0 ? null : a / b;
}

export function calcular(matriz: Matriz): Metricas {
  const precision = cociente(matriz.vp, matriz.vp + matriz.fp);
  const recall = cociente(matriz.vp, matriz.vp + matriz.fn);
  let f1: number | null = null;
  if (precision !== null && recall !== null) {
    f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  }
  return {
    precision,
    recall,
    f1,
    tasaFalsosPositivos: cociente(matriz.fp, matriz.fp + matriz.vn),
    n: matriz.vp + matriz.fp + matriz.vn + matriz.fn,
  };
}

export function formatear(valor: number | null, decimales = 4): string {
  return valor === null ? "n/d" : String(Number(valor.toFixed(decimales)));
}
