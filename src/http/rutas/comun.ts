import { verificarCatalogo, type AvisoCampo, type Catalogo, type ErrorCampo } from "../../nucleo/index.js";
import { catalogoInvalido, entradaInvalida } from "../errores.js";

export interface Aplicacion {
  readonly catalogo: Catalogo;
  readonly inicio: number;
}

export interface CuerpoSeparado {
  readonly catalogo: Catalogo;
  readonly resto: unknown;
}

// Si la peticion trae su propio catalogo se verifica y se usa en lugar del activo;
// el resto del cuerpo pasa intacto al nucleo, que avisa los campos desconocidos.
export function separarCatalogo(cuerpo: unknown, activo: Catalogo): CuerpoSeparado {
  if (typeof cuerpo !== "object" || cuerpo === null || Array.isArray(cuerpo) || !Object.hasOwn(cuerpo, "catalogo")) {
    return { catalogo: activo, resto: cuerpo };
  }
  const { catalogo: propuesto, ...resto } = cuerpo as Record<string, unknown>;
  const verificacion = verificarCatalogo(propuesto);
  if (!verificacion.valido || verificacion.catalogo === undefined) {
    throw catalogoInvalido(verificacion.hallazgos);
  }
  return { catalogo: verificacion.catalogo, resto };
}

export function errorDeEntrada(errores: readonly ErrorCampo[]): Error {
  return entradaInvalida(errores.map(({ ruta, mensaje }) => ({ ruta, mensaje })));
}

export function avisos(lista: readonly AvisoCampo[]): Array<{ ruta: string; mensaje: string }> {
  return lista.map(({ ruta, mensaje }) => ({ ruta, mensaje }));
}
