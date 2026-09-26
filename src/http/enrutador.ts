import { metodoNoPermitido, rutaDesconocida } from "./errores.js";

export interface RespuestaJson {
  readonly estado: number;
  readonly cuerpo: unknown;
}

export interface Ruta {
  readonly metodo: "GET" | "POST";
  readonly ruta: string;
  readonly autenticada: boolean;
  readonly manejador: (leerCuerpo: () => Promise<unknown>) => Promise<RespuestaJson> | RespuestaJson;
}

export function resolverRuta(rutas: readonly Ruta[], metodo: string, url: string): Ruta {
  const ruta = url.split("?")[0] ?? "";
  const candidatas = rutas.filter((candidata) => candidata.ruta === ruta);
  if (candidatas.length === 0) {
    throw rutaDesconocida(ruta);
  }
  const encontrada = candidatas.find((candidata) => candidata.metodo === metodo);
  if (encontrada === undefined) {
    throw metodoNoPermitido(
      metodo,
      ruta,
      candidatas.map((candidata) => candidata.metodo),
    );
  }
  return encontrada;
}
