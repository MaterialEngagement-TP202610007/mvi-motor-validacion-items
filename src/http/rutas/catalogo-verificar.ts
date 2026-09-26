import { verificarCatalogo } from "../../nucleo/index.js";
import type { Ruta } from "../enrutador.js";

// Siempre 200: un catalogo invalido es un resultado del analisis, no un error de
// la peticion. Solo un cuerpo que no es JSON da 400.
export function rutaCatalogoVerificar(): Ruta {
  return {
    metodo: "POST",
    ruta: "/catalogo/verificar",
    autenticada: true,
    manejador: async (leerCuerpo) => {
      const { valido, hallazgos } = verificarCatalogo(await leerCuerpo());
      return { estado: 200, cuerpo: { valido, hallazgos } };
    },
  };
}
