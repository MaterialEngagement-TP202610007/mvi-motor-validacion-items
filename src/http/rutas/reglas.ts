import { describirReglas } from "../../nucleo/index.js";
import type { Ruta } from "../enrutador.js";
import type { Aplicacion } from "./comun.js";

export function rutaReglas({ catalogo }: Aplicacion): Ruta {
  return {
    metodo: "GET",
    ruta: "/reglas",
    autenticada: true,
    manejador: () => ({ estado: 200, cuerpo: describirReglas(catalogo) }),
  };
}
