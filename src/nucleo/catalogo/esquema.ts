import {
  DIMENSIONES,
  SEVERIDADES,
  type CatalogoCrudo,
  type Dimension,
  type NivelCrudo,
  type RangoLegibilidad,
  type ReglaCruda,
} from "../tipos.js";
import {
  campo,
  entero,
  enumeracion,
  indice,
  listaDe,
  listaTextos,
  numero,
  objeto,
  Revision,
  texto,
  unir,
  type ErrorCampo,
  type Objeto,
} from "../validacion.js";

export { PENDIENTE, type ErrorCampo } from "../validacion.js";

export type ResultadoEsquema =
  | { readonly ok: true; readonly catalogo: CatalogoCrudo }
  | { readonly ok: false; readonly errores: readonly ErrorCampo[] };

// En el catalogo un campo desconocido se rechaza: casi siempre es una errata que
// cambiaria la calibracion en silencio.
export function validarEsquema(valor: unknown): ResultadoEsquema {
  const revision = new Revision({ reconocePendiente: true, camposDesconocidos: "rechazar" });
  const catalogo = leerCatalogo(valor, "", revision);
  if (revision.errores.length > 0 || catalogo === undefined) {
    return { ok: false, errores: revision.errores };
  }
  return { ok: true, catalogo };
}

function leerCatalogo(valor: unknown, ruta: string, revision: Revision): CatalogoCrudo | undefined {
  const obj = objeto(valor, ruta, revision, ["version", "marcadores", "opcionesPorItem", "niveles", "reglas", "banco"]);
  if (obj === undefined) {
    return undefined;
  }
  const version = campo(obj, "version", ruta, revision, texto, true);
  const marcadores = campo(obj, "marcadores", ruta, revision, leerMarcadores, true);
  const opcionesPorItem = campo(obj, "opcionesPorItem", ruta, revision, entero, true);
  const niveles = campo(obj, "niveles", ruta, revision, listaDe(leerNivel), true);
  const reglas = campo(obj, "reglas", ruta, revision, listaDe(leerRegla), true);
  const banco = campo(obj, "banco", ruta, revision, listaDe(leerRegla), true);
  if (
    version === undefined ||
    marcadores === undefined ||
    opcionesPorItem === undefined ||
    niveles === undefined ||
    reglas === undefined ||
    banco === undefined
  ) {
    return undefined;
  }
  return { version, marcadores, opcionesPorItem, niveles, reglas, banco };
}

function leerMarcadores(
  valor: unknown,
  ruta: string,
  revision: Revision,
): Partial<Record<Dimension, readonly string[]>> | undefined {
  const obj = objeto(valor, ruta, revision, DIMENSIONES);
  if (obj === undefined) {
    return undefined;
  }
  const marcadores: Partial<Record<Dimension, readonly string[]>> = {};
  for (const dimension of DIMENSIONES) {
    const lista = campo(obj, dimension, ruta, revision, listaTextos, false);
    if (lista !== undefined) {
      marcadores[dimension] = lista;
    }
  }
  return marcadores;
}

function leerNivel(valor: unknown, ruta: string, revision: Revision): NivelCrudo | undefined {
  const obj = objeto(valor, ruta, revision, ["nivel", "maxPalabrasEnunciado", "rangoLegibilidad", "vocabulario"]);
  if (obj === undefined) {
    return undefined;
  }
  const nivel = campo(obj, "nivel", ruta, revision, entero, true);
  const maxPalabrasEnunciado = campo(obj, "maxPalabrasEnunciado", ruta, revision, entero, false);
  const rangoLegibilidad = campo(obj, "rangoLegibilidad", ruta, revision, leerRango, false);
  const vocabulario = campo(obj, "vocabulario", ruta, revision, listaTextos, false);
  if (nivel === undefined) {
    return undefined;
  }
  return {
    nivel,
    ...(maxPalabrasEnunciado !== undefined && { maxPalabrasEnunciado }),
    ...(rangoLegibilidad !== undefined && { rangoLegibilidad }),
    ...(vocabulario !== undefined && { vocabulario }),
  };
}

function leerRango(valor: unknown, ruta: string, revision: Revision): RangoLegibilidad | undefined {
  const obj = objeto(valor, ruta, revision, ["min", "max"]);
  if (obj === undefined) {
    return undefined;
  }
  const min = campo(obj, "min", ruta, revision, numero, true);
  const max = campo(obj, "max", ruta, revision, numero, true);
  if (min === undefined || max === undefined) {
    return undefined;
  }
  return { min, max };
}

function leerRegla(valor: unknown, ruta: string, revision: Revision): ReglaCruda | undefined {
  const obj = objeto(valor, ruta, revision, ["id", "descripcion", "umbral", "severidad", "fuente", "parametros"]);
  if (obj === undefined) {
    return undefined;
  }
  const id = campo(obj, "id", ruta, revision, texto, false);
  const descripcion = campo(obj, "descripcion", ruta, revision, texto, true);
  const umbral = campo(obj, "umbral", ruta, revision, numero, false);
  const severidad = campo(obj, "severidad", ruta, revision, enumeracion(SEVERIDADES), true);
  const fuente = campo(obj, "fuente", ruta, revision, texto, true);
  const parametros = campo(obj, "parametros", ruta, revision, leerParametros, false);
  if (descripcion === undefined || severidad === undefined || fuente === undefined) {
    return undefined;
  }
  return {
    ...(id !== undefined && { id }),
    descripcion,
    ...(umbral !== undefined && { umbral }),
    severidad,
    fuente,
    ...(parametros !== undefined && { parametros }),
  };
}

// La forma de los parametros depende de cada regla y la revisa el verificador;
// aqui solo se exige un objeto y se localizan los PENDIENTE a cualquier profundidad.
function leerParametros(valor: unknown, ruta: string, revision: Revision): Objeto | undefined {
  const obj = objeto(valor, ruta, revision, null);
  if (obj !== undefined) {
    buscarPendientes(obj, ruta, revision);
  }
  return obj;
}

function buscarPendientes(valor: unknown, ruta: string, revision: Revision): void {
  if (revision.esPendiente(valor, ruta)) {
    return;
  }
  if (Array.isArray(valor)) {
    valor.forEach((elemento, i) => buscarPendientes(elemento, indice(ruta, i), revision));
  } else if (typeof valor === "object" && valor !== null) {
    for (const [clave, elemento] of Object.entries(valor)) {
      buscarPendientes(elemento, unir(ruta, clave), revision);
    }
  }
}
