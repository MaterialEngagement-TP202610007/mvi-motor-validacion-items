import type { Ruta } from "../enrutador.js";
import { ESPECIFICACION_OPENAPI } from "./especificacion.js";

export function rutaOpenApi(): Ruta {
  return {
    metodo: "GET",
    ruta: "/openapi.json",
    autenticada: false,
    manejador: () => ({ estado: 200, cuerpo: ESPECIFICACION_OPENAPI }),
  };
}
