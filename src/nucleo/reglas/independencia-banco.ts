import { similitud } from "../texto.js";
import { redondear, type Regla } from "./comun.js";

// Los comparables los arma el motor: el banco completo mas los items anteriores
// del lote, de modo que entre dos items casi identicos solo se rechaza el segundo.
export const independenciaBanco: Regla = {
  id: "independencia-banco",
  medir(item, { catalogo, funcionales, comparables }) {
    const configuracion = catalogo.reglas["independencia-banco"];
    const { medida } = configuracion.parametros;
    let maxima = 0;
    let origen: string | undefined;
    const similares: string[] = [];
    for (const comparable of comparables) {
      const valor = redondear(similitud(item.tokensEnunciado, comparable.tokens, medida, funcionales), 4);
      if (valor >= configuracion.umbral) {
        similares.push(`${comparable.origen} (${valor})`);
      }
      if (origen === undefined || valor > maxima) {
        maxima = valor;
        origen = comparable.origen;
      }
    }
    const dispara = maxima >= configuracion.umbral;
    let mensaje = "sin enunciados con que comparar";
    if (dispara) {
      mensaje = `enunciado similar por ${medida} a: ${similares.join(", ")}`;
    } else if (origen !== undefined) {
      mensaje = `maxima similitud por ${medida}: ${maxima} con ${origen}`;
    }
    return { dispara, valorMedido: maxima, umbral: configuracion.umbral, severidad: configuracion.severidad, mensaje };
  },
};
