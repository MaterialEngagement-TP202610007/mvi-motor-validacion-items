import { metodoNoPermitido, rutaDesconocida } from "./errores.js";

export interface RespuestaJson {
  readonly estado: number;
  readonly cuerpo: unknown;
}

// Respuesta no JSON (por ejemplo la pagina de documentacion): el texto se envia
// tal cual con su tipo de contenido y las cabeceras adicionales indicadas.
export interface RespuestaTexto {
  readonly estado: number;
  readonly texto: string;
  readonly tipoContenido: string;
  readonly cabeceras?: Readonly<Record<string, string>>;
}

export type Respuesta = RespuestaJson | RespuestaTexto;

export interface Ruta {
  readonly metodo: "GET" | "POST";
  readonly ruta: string;
  readonly autenticada: boolean;
  readonly manejador: (leerCuerpo: () => Promise<unknown>) => Promise<Respuesta> | Respuesta;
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
