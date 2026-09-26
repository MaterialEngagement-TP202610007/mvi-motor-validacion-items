import { readFileSync } from "node:fs";
import { ErrorJson, interpretarJson } from "../json.js";
import type { Catalogo, Hallazgo } from "../tipos.js";
import { verificarCatalogo } from "./verificador.js";

export interface CatalogoCargado {
  readonly catalogo: Catalogo;
  readonly advertencias: readonly Hallazgo[];
}

export class ErrorCatalogo extends Error {
  constructor(
    readonly origen: string,
    readonly hallazgos: readonly Hallazgo[],
  ) {
    super(formatearErrores(origen, hallazgos));
    this.name = "ErrorCatalogo";
  }
}

export function interpretarCatalogo(texto: string, origen = "catalogo"): CatalogoCargado {
  let valor: unknown;
  try {
    valor = interpretarJson(texto.startsWith("\uFEFF") ? texto.slice(1) : texto);
  } catch (error) {
    if (error instanceof ErrorJson) {
      throw new ErrorCatalogo(origen, [
        { tipo: "json-mal-formado", ruta: "", detalle: error.message, severidad: "error" },
      ]);
    }
    throw error;
  }
  const resultado = verificarCatalogo(valor);
  if (!resultado.valido || resultado.catalogo === undefined) {
    throw new ErrorCatalogo(origen, resultado.hallazgos);
  }
  return { catalogo: resultado.catalogo, advertencias: resultado.hallazgos };
}

export function cargarCatalogo(ruta: string): CatalogoCargado {
  let texto: string;
  try {
    texto = readFileSync(ruta, "utf8");
  } catch (error) {
    throw new ErrorCatalogo(ruta, [
      {
        tipo: "archivo-ilegible",
        ruta: "",
        detalle: `no se pudo leer el archivo (${codigoDeError(error)})`,
        severidad: "error",
      },
    ]);
  }
  return interpretarCatalogo(texto, ruta);
}

function formatearErrores(origen: string, hallazgos: readonly Hallazgo[]): string {
  const errores = hallazgos.filter((hallazgo) => hallazgo.severidad === "error");
  const lineas = errores.map(
    (error) => `  ${error.ruta === "" ? "(raiz)" : error.ruta}: ${error.detalle} [${error.tipo}]`,
  );
  return [`Catalogo invalido (${origen}), ${errores.length} error(es):`, ...lineas].join("\n");
}

function codigoDeError(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return String(error);
}
