import type { IdComprobacion, OrigenComprobacion } from "../tipos.js";
import type { Regla } from "./comun.js";
import { composicionDimensiones } from "./composicion-dimensiones.js";
import { correspondenciaDimension } from "./correspondencia-dimension.js";
import { exclusividadOpciones } from "./exclusividad-opciones.js";
import { homogeneidadOpciones } from "./homogeneidad-opciones.js";
import { independenciaBanco } from "./independencia-banco.js";
import { legibilidadNivel } from "./legibilidad-nivel.js";
import { longitudEnunciado } from "./longitud-enunciado.js";
import { longitudOpciones } from "./longitud-opciones.js";
import { redaccionPositiva } from "./redaccion-positiva.js";
import { vocabularioNivel } from "./vocabulario-nivel.js";

export const REGLAS: readonly Regla[] = [
  longitudEnunciado,
  legibilidadNivel,
  vocabularioNivel,
  redaccionPositiva,
  longitudOpciones,
  homogeneidadOpciones,
  exclusividadOpciones,
  independenciaBanco,
  correspondenciaDimension,
  composicionDimensiones,
];

export function origenDe(id: IdComprobacion): OrigenComprobacion {
  return id === composicionDimensiones.id ? "instrumento" : "literatura";
}

export { COMPOSICION } from "./composicion-dimensiones.js";
export { conjuntoNormalizado, crearContexto, prepararItem } from "./comun.js";
export type { Comparable, ContextoEvaluacion, ItemPreparado, Medicion, OpcionPreparada, Regla } from "./comun.js";
