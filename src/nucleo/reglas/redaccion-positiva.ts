import { tokenizar } from "../texto.js";
import type { ParametrosReglas } from "../tipos.js";
import { conjuntoNormalizado, numeroOpcion, type Regla } from "./comun.js";

const LIMITES_DE_CLAUSULA = /[.;:?!¿¡,…]+/;

interface Listas {
  readonly negadores: ReadonlySet<string>;
  readonly terminosNegativos: ReadonlySet<string>;
  readonly conectores: ReadonlySet<string>;
}

// Concordancia negativa del espanol: dentro de una clausula, la primera marca
// negativa niega la clausula y los terminos negativos posteriores concuerdan con
// ella ("no hago nada" es una sola negacion). Solo un negador adicional suma.
// "que" no corta la clausula a proposito: en "no creo que nadie venga" el "no"
// principal licencia el "nadie" subordinado.
export function negacionesPorClausula(texto: string, listas: Listas): number {
  let maximo = 0;
  for (const segmento of texto.split(LIMITES_DE_CLAUSULA)) {
    let cuenta = 0;
    for (const token of tokenizar(segmento)) {
      if (listas.conectores.has(token)) {
        cuenta = 0;
      } else if (listas.negadores.has(token)) {
        cuenta++;
      } else if (listas.terminosNegativos.has(token) && cuenta === 0) {
        cuenta = 1;
      }
      maximo = Math.max(maximo, cuenta);
    }
  }
  return maximo;
}

function prepararListas(parametros: ParametrosReglas["redaccion-positiva"]): Listas {
  return {
    negadores: conjuntoNormalizado(parametros.negadores),
    terminosNegativos: conjuntoNormalizado(parametros.terminosNegativos),
    conectores: conjuntoNormalizado(parametros.conectores),
  };
}

export const redaccionPositiva: Regla = {
  id: "redaccion-positiva",
  medir(item, { catalogo }) {
    const configuracion = catalogo.reglas["redaccion-positiva"];
    const listas = prepararListas(configuracion.parametros);
    const enEnunciado = negacionesPorClausula(item.item.enunciado, listas);
    const enOpciones = item.opciones.map((opcion) => negacionesPorClausula(opcion.texto, listas));
    const opcionesNegadas = enOpciones.flatMap((cuenta, i) => (cuenta > 0 ? [numeroOpcion(i)] : []));
    const cruzada = enEnunciado > 0 && opcionesNegadas.length > 0 ? 2 : 0;
    const maximoPorTexto = Math.max(enEnunciado, ...enOpciones);
    const valor = Math.max(maximoPorTexto, cruzada);
    const doble = valor >= configuracion.umbral;

    const ubicaciones: string[] = [];
    if (enEnunciado > 0) {
      ubicaciones.push(`enunciado (${enEnunciado})`);
    }
    enOpciones.forEach((cuenta, i) => {
      if (cuenta > 0) {
        ubicaciones.push(`${numeroOpcion(i)} (${cuenta})`);
      }
    });
    let mensaje = "sin negaciones";
    if (doble && maximoPorTexto < configuracion.umbral) {
      mensaje = `doble negacion entre el enunciado negado y ${opcionesNegadas.join(", ")} negada(s)`;
    } else if (doble) {
      mensaje = `doble negacion en una misma clausula; negaciones por texto: ${ubicaciones.join(", ")}`;
    } else if (valor > 0) {
      mensaje = `negacion simple en ${ubicaciones.join(", ")}`;
    }
    return {
      dispara: valor > 0,
      valorMedido: valor,
      umbral: configuracion.umbral,
      severidad: valor > 0 && !doble ? "advertencia" : configuracion.severidad,
      mensaje,
    };
  },
};
