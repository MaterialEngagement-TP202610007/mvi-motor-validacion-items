import { fileURLToPath } from "node:url";

// Las pruebas se ejecutan desde dist/test/..., tres niveles por debajo de la raiz.
const raiz = new URL("../../../", import.meta.url);

export function rutaRepo(relativa: string): string {
  return fileURLToPath(new URL(relativa, raiz));
}
