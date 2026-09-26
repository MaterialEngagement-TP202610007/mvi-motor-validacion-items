import { describirReglas } from "../../nucleo/index.js";
import type { Ruta } from "../enrutador.js";
import type { Aplicacion } from "./comun.js";

// Los conteos van separados por origen: la composicion no tiene respaldo
// bibliografico y no se suma a las nueve reglas que si lo tienen.
export function rutaSalud({ catalogo, inicio }: Aplicacion): Ruta {
  return {
    metodo: "GET",
    ruta: "/salud",
    autenticada: false,
    manejador: () => {
      const { version, reglas, banco } = describirReglas(catalogo);
      return {
        estado: 200,
        cuerpo: {
          estado: "ok",
          versionCatalogo: version,
          reglasActivas: {
            reglas: reglas.filter((regla) => regla.origen === "literatura").length,
            comprobacionesInstrumento: reglas.filter((regla) => regla.origen === "instrumento").length,
            verificacionesBanco: banco.length,
          },
          tiempoActivoSegundos: Math.floor((Date.now() - inicio) / 1000),
        },
      };
    },
  };
}
