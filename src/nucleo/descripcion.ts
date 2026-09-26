import { FUNDAMENTOS_LENGUA, type FundamentoLengua } from "./fundamentos.js";
import { COMPOSICION, origenDe } from "./reglas/index.js";
import {
  IDS_BANCO,
  IDS_REGLAS,
  type Catalogo,
  type Dimension,
  type Nivel,
  type OrigenComprobacion,
  type Severidad,
} from "./tipos.js";

export interface DescripcionComprobacion {
  readonly id: string;
  readonly descripcion: string;
  readonly umbral: number | string;
  readonly severidad: Severidad;
  readonly fuente: string;
  readonly parametros: Readonly<Record<string, unknown>>;
  readonly origen: OrigenComprobacion;
}

export interface DescripcionCatalogo {
  readonly version: string;
  readonly opcionesPorItem: number;
  readonly marcadores: Readonly<Record<Dimension, readonly string[]>>;
  readonly niveles: readonly Nivel[];
  readonly reglas: readonly DescripcionComprobacion[];
  readonly banco: readonly DescripcionComprobacion[];
  readonly fundamentosLengua: readonly FundamentoLengua[];
}

// R1 y R2 toman sus limites de cada nivel; el umbral lo indica y los valores
// concretos van en la seccion niveles.
const UMBRAL_POR_NIVEL: Readonly<Record<string, string>> = {
  "longitud-enunciado": "maxPalabrasEnunciado de cada nivel",
  "legibilidad-nivel": "rangoLegibilidad de cada nivel",
};

export function describirReglas(catalogo: Catalogo): DescripcionCatalogo {
  const reglas: DescripcionComprobacion[] = IDS_REGLAS.map((id) => {
    const regla = catalogo.reglas[id];
    return {
      id,
      descripcion: regla.descripcion,
      umbral: "umbral" in regla ? regla.umbral : (UMBRAL_POR_NIVEL[id] ?? "definido por nivel"),
      severidad: regla.severidad,
      fuente: regla.fuente,
      parametros: regla.parametros,
      origen: origenDe(id),
    };
  });
  reglas.push({
    id: COMPOSICION.id,
    descripcion: COMPOSICION.descripcion,
    umbral: "opcionesPorItem - 2 opciones de la dimension declarada y 1 de cada una de las otras dos",
    severidad: COMPOSICION.severidad,
    fuente: COMPOSICION.fuente,
    parametros: {},
    origen: COMPOSICION.origen,
  });
  const banco: DescripcionComprobacion[] = IDS_BANCO.map((id) => {
    const verificacion = catalogo.banco[id];
    return {
      id,
      descripcion: verificacion.descripcion,
      umbral: verificacion.umbral,
      severidad: verificacion.severidad,
      fuente: verificacion.fuente,
      parametros: verificacion.parametros,
      origen: "literatura",
    };
  });
  return {
    version: catalogo.version,
    opcionesPorItem: catalogo.opcionesPorItem,
    marcadores: catalogo.marcadores,
    niveles: catalogo.niveles,
    reglas,
    banco,
    fundamentosLengua: FUNDAMENTOS_LENGUA,
  };
}
