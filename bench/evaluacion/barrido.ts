import { IDS_REGLAS, type IdRegla } from "../../src/nucleo/index.js";

export const REGLAS_BARRIDAS: readonly IdRegla[] = [
  "longitud-opciones",
  "homogeneidad-opciones",
  "exclusividad-opciones",
  "independencia-banco",
];

const redondear = (x: number) => Number(x.toFixed(4));

export function rango(inicio: number, fin: number, paso: number): number[] {
  if (!(paso > 0) || fin < inicio) {
    throw new Error(`rango invalido ${inicio}:${fin}:${paso}`);
  }
  const valores: number[] = [];
  for (let k = 0; ; k++) {
    const valor = redondear(inicio + k * paso);
    if (valor > fin + 1e-9) {
      return valores;
    }
    valores.push(valor);
  }
}

// La proporcion de la categoria dominante solo puede valer k/n; valores
// intermedios dan el mismo resultado que el k/n siguiente. k = 1 es inalcanzable.
export function valoresHomogeneidad(opcionesPorItem: number): number[] {
  return rango(2, opcionesPorItem, 1).map((k) => redondear(k / opcionesPorItem));
}

export function valoresPorDefecto(regla: IdRegla, opcionesPorItem: number): number[] {
  return regla === "homogeneidad-opciones" ? valoresHomogeneidad(opcionesPorItem) : rango(0.05, 1, 0.05);
}

// Acepta "R7=0.10:0.90:0.05" o "exclusividad-opciones=0.10:0.90:0.05".
export function interpretarBarrido(texto: string): { regla: IdRegla; valores: number[] } {
  const coincidencia = /^([^=]+)=([^:]+):([^:]+):([^:]+)$/.exec(texto.trim());
  if (coincidencia === null) {
    throw new Error(`barrido mal formado "${texto}": se esperaba REGLA=inicio:fin:paso`);
  }
  const [, nombre, inicio, fin, paso] = coincidencia;
  const alias = /^R([1-9])$/i.exec(nombre!.trim());
  const regla = alias !== null ? IDS_REGLAS[Number(alias[1]) - 1] : IDS_REGLAS.find((id) => id === nombre!.trim());
  if (regla === undefined) {
    throw new Error(`barrido "${texto}": regla desconocida "${nombre}"`);
  }
  const numeros = [inicio, fin, paso].map(Number);
  if (numeros.some((n) => !Number.isFinite(n))) {
    throw new Error(`barrido "${texto}": inicio, fin y paso deben ser numeros`);
  }
  return { regla, valores: rango(numeros[0]!, numeros[1]!, numeros[2]!) };
}
