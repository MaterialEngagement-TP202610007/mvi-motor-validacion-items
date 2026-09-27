export const DIMENSIONES = ["V", "A", "K"] as const;
export type Dimension = (typeof DIMENSIONES)[number];

export const SEVERIDADES = ["bloqueante", "advertencia"] as const;
export type Severidad = (typeof SEVERIDADES)[number];

export const IDS_REGLAS = [
  "longitud-enunciado",
  "legibilidad-nivel",
  "vocabulario-nivel",
  "redaccion-positiva",
  "longitud-opciones",
  "homogeneidad-opciones",
  "exclusividad-opciones",
  "independencia-banco",
  "correspondencia-dimension",
] as const;
export type IdRegla = (typeof IDS_REGLAS)[number];

// La composicion de dimensiones no es una de las nueve reglas: es el diseno del
// instrumento, con severidad fija y sin configuracion en el catalogo.
export const ID_COMPOSICION = "composicion-dimensiones";
export type IdComprobacion = IdRegla | typeof ID_COMPOSICION;
export const IDS_COMPROBACION: readonly IdComprobacion[] = [...IDS_REGLAS, ID_COMPOSICION];

// Verificaciones sobre el banco completo, separadas de las reglas de item.
export const IDS_BANCO = ["distribucion-posicional"] as const;
export type IdBanco = (typeof IDS_BANCO)[number];

export type OrigenComprobacion = "literatura" | "instrumento";

export interface RangoLegibilidad {
  readonly min: number;
  readonly max: number;
}

// Las versiones "crudas" son lo que acepta el esquema: tipos correctos, pero con
// ausencias que solo el verificador estatico puede juzgar.
export interface NivelCrudo {
  readonly nivel: number;
  readonly maxPalabrasEnunciado?: number;
  readonly rangoLegibilidad?: RangoLegibilidad;
  readonly vocabulario?: readonly string[];
}

export interface ReglaCruda {
  readonly id?: string;
  readonly descripcion: string;
  readonly umbral?: number;
  readonly severidad: Severidad;
  readonly fuente: string;
  readonly parametros?: Readonly<Record<string, unknown>>;
}

export interface CatalogoCrudo {
  readonly version: string;
  readonly marcadores: Readonly<Partial<Record<Dimension, readonly string[]>>>;
  readonly opcionesPorItem: number;
  readonly niveles: readonly NivelCrudo[];
  readonly reglas: readonly ReglaCruda[];
  readonly banco: readonly ReglaCruda[];
}

export interface Nivel {
  readonly nivel: number;
  readonly maxPalabrasEnunciado: number;
  readonly rangoLegibilidad: RangoLegibilidad;
  readonly vocabulario: readonly string[];
}

export interface CoeficientesLegibilidad {
  readonly constante: number;
  readonly silabas: number;
  readonly frases: number;
}

export const UNIDADES_LONGITUD = ["palabras", "caracteres"] as const;
export type UnidadLongitud = (typeof UNIDADES_LONGITUD)[number];

export const MEDIDAS_SIMILITUD = ["jaccard", "solapamiento"] as const;
export type MedidaSimilitud = (typeof MEDIDAS_SIMILITUD)[number];

type SinParametros = Readonly<Record<string, never>>;

export interface ParametrosReglas {
  readonly "longitud-enunciado": SinParametros;
  readonly "legibilidad-nivel": { readonly coeficientes: CoeficientesLegibilidad; readonly minimoPalabras: number };
  readonly "vocabulario-nivel": { readonly palabrasFuncionales: readonly string[] };
  readonly "redaccion-positiva": {
    readonly negadores: readonly string[];
    readonly terminosNegativos: readonly string[];
    readonly conectores: readonly string[];
  };
  readonly "longitud-opciones": { readonly unidad: UnidadLongitud };
  readonly "homogeneidad-opciones": {
    readonly determinantes: readonly string[];
    readonly preposiciones: readonly string[];
    readonly pronombres: readonly string[];
    readonly cliticos: readonly string[];
    readonly sufijosInfinitivo: readonly string[];
    readonly sufijosGerundio: readonly string[];
  };
  readonly "exclusividad-opciones": { readonly medida: MedidaSimilitud };
  readonly "independencia-banco": { readonly medida: MedidaSimilitud };
  readonly "correspondencia-dimension": SinParametros;
}

// R1 y R2 toman sus limites de cada nivel, no de un umbral de regla.
export type IdReglaSinUmbral = "longitud-enunciado" | "legibilidad-nivel";

export type ConfiguracionRegla<I extends IdRegla> = {
  readonly id: I;
  readonly descripcion: string;
  readonly severidad: Severidad;
  readonly fuente: string;
  readonly parametros: ParametrosReglas[I];
} & (I extends IdReglaSinUmbral ? unknown : { readonly umbral: number });

export type ConfiguracionReglas = { readonly [I in IdRegla]: ConfiguracionRegla<I> };

export interface ConfiguracionBanco {
  readonly "distribucion-posicional": {
    readonly id: "distribucion-posicional";
    readonly descripcion: string;
    readonly umbral: number;
    readonly severidad: Severidad;
    readonly fuente: string;
    readonly parametros: { readonly minimoItems: number };
  };
}

export interface Catalogo {
  readonly version: string;
  readonly marcadores: Readonly<Record<Dimension, readonly string[]>>;
  readonly opcionesPorItem: number;
  readonly niveles: readonly Nivel[];
  readonly reglas: ConfiguracionReglas;
  readonly banco: ConfiguracionBanco;
}

export const TIPOS_HALLAZGO = [
  "json-mal-formado",
  "archivo-ilegible",
  "estructura",
  "pendiente",
  "id-ausente",
  "id-desconocido",
  "id-duplicado",
  "regla-faltante",
  "parametro-faltante",
  "parametro-invalido",
  "parametro-desconocido",
  "umbral-ignorado",
  "umbral-fuera-de-rango",
  "umbral-permisivo",
  "regla-no-bloqueante",
  "regla-inalcanzable",
  "umbrales-contradictorios",
  "dimension-sin-marcadores",
  "marcador-repetido",
  "marcador-duplicado",
  "marcador-funcional",
  "sin-niveles",
  "nivel-duplicado",
  "nivel-sin-rango",
  "nivel-sin-vocabulario",
  "nivel-sin-maximo",
  "vocabulario-duplicado",
  "categorias-solapadas",
  "opciones-insuficientes",
] as const;
export type TipoHallazgo = (typeof TIPOS_HALLAZGO)[number];

export type SeveridadHallazgo = "error" | "advertencia";

export interface Hallazgo {
  readonly tipo: TipoHallazgo;
  readonly ruta: string;
  readonly detalle: string;
  readonly severidad: SeveridadHallazgo;
}

export interface Opcion {
  readonly texto: string;
  readonly dimension: Dimension;
}

export interface Item {
  readonly id?: string;
  readonly enunciado: string;
  readonly opciones: readonly Opcion[];
  readonly dimensionDeclarada: Dimension;
  readonly nivel: number;
}

export interface Violacion {
  readonly reglaId: IdComprobacion;
  readonly mensaje: string;
  readonly valorMedido: number | string;
  readonly umbral: number | string;
  readonly severidad: Severidad;
}

export interface ResultadoItem {
  readonly id?: string;
  readonly indice: number;
  readonly aprobado: boolean;
  readonly violaciones: readonly Violacion[];
}

export interface ConteoViolaciones {
  readonly bloqueantes: number;
  readonly advertencias: number;
}

export interface ResumenLote {
  readonly total: number;
  readonly aprobados: number;
  readonly rechazados: number;
  readonly porRegla: Readonly<Record<IdComprobacion, ConteoViolaciones>>;
}

// Para el analisis posicional solo importan las dimensiones; el resto es opcional.
export interface OpcionBanco {
  readonly texto?: string;
  readonly dimension: Dimension;
}

export interface ItemBanco {
  readonly id?: string;
  readonly enunciado?: string;
  readonly opciones: readonly OpcionBanco[];
  readonly dimensionDeclarada: Dimension;
  readonly nivel?: number;
}
