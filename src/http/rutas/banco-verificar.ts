import { verificarBanco } from "../../nucleo/index.js";
import type { Ruta } from "../enrutador.js";
import { avisos, errorDeEntrada, separarCatalogo, type Aplicacion } from "./comun.js";

export function rutaBancoVerificar(aplicacion: Aplicacion): Ruta {
  return {
    metodo: "POST",
    ruta: "/banco/verificar",
    autenticada: true,
    manejador: async (leerCuerpo) => {
      const { catalogo, resto } = separarCatalogo(await leerCuerpo(), aplicacion.catalogo);
      const resultado = verificarBanco(resto, catalogo);
      if (!resultado.ok) {
        throw errorDeEntrada(resultado.errores);
      }
      return {
        estado: 200,
        cuerpo: { ...resultado.valor, avisos: avisos(resultado.avisos), versionCatalogo: catalogo.version },
      };
    },
  };
}
