export type Celda = string | number | boolean | null;

// Un campo va entre comillas si contiene coma, comilla o salto de linea; las
// comillas internas se duplican.
function campo(valor: Celda): string {
  if (valor === null) {
    return "";
  }
  const texto = String(valor);
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function aCsv(encabezado: readonly string[], filas: ReadonlyArray<readonly Celda[]>): string {
  return [encabezado, ...filas].map((fila) => fila.map(campo).join(",")).join("\n") + "\n";
}
