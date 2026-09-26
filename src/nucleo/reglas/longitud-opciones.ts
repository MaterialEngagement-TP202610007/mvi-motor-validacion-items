import type { UnidadLongitud } from "../tipos.js";
import { numeroOpcion, redondear, type OpcionPreparada, type Regla } from "./comun.js";

function longitud(opcion: OpcionPreparada, unidad: UnidadLongitud): number {
  switch (unidad) {
    case "palabras":
      return opcion.tokens.length;
    case "caracteres":
      return opcion.tokens.reduce((suma, token) => suma + [...token].length, 0);
  }
}

export const longitudOpciones: Regla = {
  id: "longitud-opciones",
  medir(item, { catalogo }) {
    const configuracion = catalogo.reglas["longitud-opciones"];
    const esperadas = catalogo.opcionesPorItem;
    const recibidas = item.opciones.length;
    if (recibidas !== esperadas) {
      return {
        dispara: true,
        valorMedido: recibidas,
        umbral: esperadas,
        severidad: configuracion.severidad,
        mensaje: `el item tiene ${recibidas} opciones; el catalogo exige ${esperadas}`,
      };
    }

    const { unidad } = configuracion.parametros;
    const longitudes = item.opciones.map((opcion) => longitud(opcion, unidad));
    const media = longitudes.reduce((suma, valor) => suma + valor, 0) / longitudes.length;
    const desviaciones = longitudes.map((valor) => Math.abs(valor - media) / media);
    const maxima = redondear(Math.max(...desviaciones), 4);
    const peor = desviaciones.indexOf(Math.max(...desviaciones));
    const dispara = maxima > configuracion.umbral;
    return {
      dispara,
      valorMedido: maxima,
      umbral: configuracion.umbral,
      severidad: configuracion.severidad,
      mensaje: `${numeroOpcion(peor)} mide ${longitudes[peor]} ${unidad} frente a una media de ${redondear(media, 2)}: desviacion relativa ${maxima}${dispara ? `, supera el umbral ${configuracion.umbral}` : ""}`,
    };
  },
};
