import { validarLote } from "../../nucleo/index.js";
import type { Ruta } from "../enrutador.js";
import { avisos, errorDeEntrada, separarCatalogo, type Aplicacion } from "./comun.js";

export function rutaValidar(aplicacion: Aplicacion): Ruta {
  return {
    metodo: "POST",
    ruta: "/validar",
    autenticada: true,
    manejador: async (leerCuerpo) => {
      const { catalogo, resto } = separarCatalogo(await leerCuerpo(), aplicacion.catalogo);
      const resultado = validarLote(resto, catalogo);
      if (!resultado.ok) {
        throw errorDeEntrada(resultado.errores);
      }
      return {
        estado: 200,
        cuerpo: {
          resultados: resultado.valor.resultados,
          resumen: resultado.valor.resumen,
          avisos: avisos(resultado.avisos),
          versionCatalogo: catalogo.version,
        },
      };
    },
  };
}
