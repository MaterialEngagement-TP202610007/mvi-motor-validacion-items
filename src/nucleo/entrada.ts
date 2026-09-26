import { esAlfabetico, tokenizar } from "./texto.js";
import { DIMENSIONES, type Catalogo, type Dimension, type Item, type ItemBanco, type Opcion, type OpcionBanco } from "./tipos.js";
import {
  campo,
  entero,
  enumeracion,
  listaDe,
  listaTextos,
  objeto,
  Revision,
  texto,
  type AvisoCampo,
  type ErrorCampo,
} from "./validacion.js";

export interface EntradaLote {
  readonly items: readonly Item[];
  readonly banco: readonly string[];
}

export interface EntradaBanco {
  readonly items: readonly ItemBanco[];
}

export type ResultadoEntrada<T> =
  | { readonly ok: true; readonly entrada: T; readonly avisos: readonly AvisoCampo[] }
  | { readonly ok: false; readonly errores: readonly ErrorCampo[] };

const CAMPOS_ITEM = ["id", "enunciado", "opciones", "dimensionDeclarada", "nivel"] as const;
const leerDimension = enumeracion<Dimension>(DIMENSIONES);

// En la entrada un campo desconocido solo se avisa: quien integra puede enviar
// metadatos del generador junto al item sin tener que limpiarlos.
function nuevaRevision(): Revision {
  return new Revision({ reconocePendiente: false, camposDesconocidos: "avisar" });
}

function concluir<T>(revision: Revision, entrada: T | undefined): ResultadoEntrada<T> {
  if (revision.errores.length > 0 || entrada === undefined) {
    return { ok: false, errores: revision.errores };
  }
  return { ok: true, entrada, avisos: revision.avisos };
}

export function validarEntradaLote(valor: unknown, catalogo: Catalogo): ResultadoEntrada<EntradaLote> {
  const revision = nuevaRevision();
  const niveles = catalogo.niveles.map((nivel) => nivel.nivel);

  const leerNivel = (dato: unknown, ruta: string, rev: Revision): number | undefined => {
    const nivel = entero(dato, ruta, rev);
    if (nivel !== undefined && !niveles.includes(nivel)) {
      return rev.fallo(ruta, `el nivel ${nivel} no esta definido en el catalogo (niveles: ${niveles.join(", ")})`);
    }
    return nivel;
  };

  const leerItem = (dato: unknown, ruta: string, rev: Revision): Item | undefined => {
    const obj = objeto(dato, ruta, rev, CAMPOS_ITEM);
    if (obj === undefined) {
      return undefined;
    }
    const id = campo(obj, "id", ruta, rev, texto, false);
    const enunciado = campo(obj, "enunciado", ruta, rev, leerEnunciado, true);
    const opciones = campo(obj, "opciones", ruta, rev, listaDe(leerOpcion, { noVacia: true }), true);
    const dimensionDeclarada = campo(obj, "dimensionDeclarada", ruta, rev, leerDimension, true);
    const nivel = campo(obj, "nivel", ruta, rev, leerNivel, true);
    if (enunciado === undefined || opciones === undefined || dimensionDeclarada === undefined || nivel === undefined) {
      return undefined;
    }
    return { ...(id !== undefined && { id }), enunciado, opciones, dimensionDeclarada, nivel };
  };

  const obj = objeto(valor, "", revision, ["items", "banco"]);
  if (obj === undefined) {
    return concluir<never>(revision, undefined);
  }
  const items = campo(obj, "items", "", revision, listaDe(leerItem, { noVacia: true }), true);
  const banco = campo(obj, "banco", "", revision, listaTextos, false);
  return concluir(revision, items === undefined ? undefined : { items, banco: banco ?? [] });
}

export function validarEntradaBanco(valor: unknown): ResultadoEntrada<EntradaBanco> {
  const revision = nuevaRevision();
  const obj = objeto(valor, "", revision, ["items"]);
  if (obj === undefined) {
    return concluir<never>(revision, undefined);
  }
  const items = campo(obj, "items", "", revision, listaDe(leerItemBanco, { noVacia: true }), true);
  return concluir(revision, items === undefined ? undefined : { items });
}

// Precondicion de legibilidad-nivel: el indice necesita al menos una palabra.
function leerEnunciado(valor: unknown, ruta: string, revision: Revision): string | undefined {
  const enunciado = texto(valor, ruta, revision);
  if (enunciado !== undefined && !tokenizar(enunciado).some(esAlfabetico)) {
    return revision.fallo(ruta, "el enunciado no contiene ninguna palabra");
  }
  return enunciado;
}

function leerTextoOpcion(valor: unknown, ruta: string, revision: Revision): string | undefined {
  const textoOpcion = texto(valor, ruta, revision);
  if (textoOpcion !== undefined && tokenizar(textoOpcion).length === 0) {
    return revision.fallo(ruta, "la opcion no contiene ninguna palabra");
  }
  return textoOpcion;
}

function leerOpcion(valor: unknown, ruta: string, revision: Revision): Opcion | undefined {
  const obj = objeto(valor, ruta, revision, ["texto", "dimension"]);
  if (obj === undefined) {
    return undefined;
  }
  const textoOpcion = campo(obj, "texto", ruta, revision, leerTextoOpcion, true);
  const dimension = campo(obj, "dimension", ruta, revision, leerDimension, true);
  if (textoOpcion === undefined || dimension === undefined) {
    return undefined;
  }
  return { texto: textoOpcion, dimension };
}

function leerOpcionBanco(valor: unknown, ruta: string, revision: Revision): OpcionBanco | undefined {
  const obj = objeto(valor, ruta, revision, ["texto", "dimension"]);
  if (obj === undefined) {
    return undefined;
  }
  const textoOpcion = campo(obj, "texto", ruta, revision, texto, false);
  const dimension = campo(obj, "dimension", ruta, revision, leerDimension, true);
  if (dimension === undefined) {
    return undefined;
  }
  return { ...(textoOpcion !== undefined && { texto: textoOpcion }), dimension };
}

// El analisis posicional solo necesita las dimensiones; los demas campos son
// opcionales, pero si vienen se comprueba su tipo.
function leerItemBanco(valor: unknown, ruta: string, revision: Revision): ItemBanco | undefined {
  const obj = objeto(valor, ruta, revision, CAMPOS_ITEM);
  if (obj === undefined) {
    return undefined;
  }
  const id = campo(obj, "id", ruta, revision, texto, false);
  const enunciado = campo(obj, "enunciado", ruta, revision, texto, false);
  const opciones = campo(obj, "opciones", ruta, revision, listaDe(leerOpcionBanco, { noVacia: true }), true);
  const dimensionDeclarada = campo(obj, "dimensionDeclarada", ruta, revision, leerDimension, true);
  const nivel = campo(obj, "nivel", ruta, revision, entero, false);
  if (opciones === undefined || dimensionDeclarada === undefined) {
    return undefined;
  }
  return {
    ...(id !== undefined && { id }),
    ...(enunciado !== undefined && { enunciado }),
    opciones,
    dimensionDeclarada,
    ...(nivel !== undefined && { nivel }),
  };
}
