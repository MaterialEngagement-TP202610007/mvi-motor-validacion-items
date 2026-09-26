export type {
  Catalogo,
  ConteoViolaciones,
  Dimension,
  Hallazgo,
  IdComprobacion,
  IdRegla,
  Item,
  ItemBanco,
  Nivel,
  Opcion,
  OrigenComprobacion,
  ResultadoItem,
  ResumenLote,
  Severidad,
  SeveridadHallazgo,
  TipoHallazgo,
  Violacion,
} from "./tipos.js";
export { DIMENSIONES, IDS_COMPROBACION, IDS_REGLAS } from "./tipos.js";

export { cargarCatalogo, ErrorCatalogo, interpretarCatalogo, type CatalogoCargado } from "./catalogo/cargador.js";
export { verificarCatalogo, type ResultadoVerificacion } from "./catalogo/verificador.js";

export { medirLote, validarLote, type MedicionesItem, type Resultado, type ResultadoLote } from "./motor.js";
export {
  verificarBanco,
  type AlertaPosicional,
  type CeldaPosicional,
  type FilaPosicional,
  type ReporteBanco,
} from "./banco.js";
export { describirReglas, type DescripcionCatalogo, type DescripcionComprobacion } from "./descripcion.js";
export type { FundamentoLengua } from "./fundamentos.js";
export type { Medicion } from "./reglas/index.js";
export type { AvisoCampo, ErrorCampo } from "./validacion.js";

export { ErrorJson, interpretarJson, type OpcionesJson } from "./json.js";
