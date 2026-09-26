import { tokenizar } from "../texto.js";
import { numeroOpcion, type Regla } from "./comun.js";

const secuencias = new WeakMap<readonly string[], ReadonlyArray<readonly string[]>>();

function marcadoresTokenizados(marcadores: readonly string[]): ReadonlyArray<readonly string[]> {
  let resultado = secuencias.get(marcadores);
  if (resultado === undefined) {
    resultado = marcadores.map(tokenizar).filter((secuencia) => secuencia.length > 0);
    secuencias.set(marcadores, resultado);
  }
  return resultado;
}

function contiene(tokens: readonly string[], secuencia: readonly string[]): boolean {
  for (let inicio = 0; inicio + secuencia.length <= tokens.length; inicio++) {
    if (secuencia.every((token, k) => tokens[inicio + k] === token)) {
      return true;
    }
  }
  return false;
}

// Un marcador de varias palabras cuenta solo si aparece como secuencia contigua.
export function contarMarcadores(tokens: readonly string[], marcadores: readonly string[]): number {
  const distintos = new Set<string>();
  for (const secuencia of marcadoresTokenizados(marcadores)) {
    if (contiene(tokens, secuencia)) {
      distintos.add(secuencia.join(" "));
    }
  }
  return distintos.size;
}

// Se toma el minimo sobre todas las opciones, asi que ambas opciones de la
// dimension declarada deben contener marcadores de esa dimension.
export const correspondenciaDimension: Regla = {
  id: "correspondencia-dimension",
  medir(item, { catalogo }) {
    const configuracion = catalogo.reglas["correspondencia-dimension"];
    const conteos = item.opciones.map((opcion) =>
      contarMarcadores(opcion.tokens, catalogo.marcadores[opcion.dimension]),
    );
    const minimo = conteos.length === 0 ? 0 : Math.min(...conteos);
    const dispara = minimo < configuracion.umbral;
    const faltantes = item.opciones.flatMap((opcion, i) =>
      (conteos[i] ?? 0) < configuracion.umbral
        ? [`${numeroOpcion(i)} (${opcion.dimension}) tiene ${conteos[i] ?? 0}`]
        : [],
    );
    return {
      dispara,
      valorMedido: minimo,
      umbral: configuracion.umbral,
      severidad: configuracion.severidad,
      mensaje: dispara
        ? `opciones sin marcadores suficientes de su dimension (minimo ${configuracion.umbral}): ${faltantes.join(", ")}`
        : `todas las opciones contienen marcadores de su dimension; minimo ${minimo}`,
    };
  },
};
