import {
  DIMENSIONES,
  IDS_BANCO,
  IDS_REGLAS,
  MEDIDAS_SIMILITUD,
  UNIDADES_LONGITUD,
  type Catalogo,
  type CatalogoCrudo,
  type CoeficientesLegibilidad,
  type ConfiguracionBanco,
  type ConfiguracionRegla,
  type ConfiguracionReglas,
  type Dimension,
  type Hallazgo,
  type IdBanco,
  type IdRegla,
  type Nivel,
  type NivelCrudo,
  type ReglaCruda,
  type TipoHallazgo,
} from "../tipos.js";
import { normalizar } from "../texto.js";
import { validarEsquema } from "./esquema.js";

// Cada item debe poder cubrir las tres dimensiones del modelo.
export const MINIMO_OPCIONES_POR_ITEM = DIMENSIONES.length;

export interface ResultadoVerificacion {
  readonly valido: boolean;
  readonly hallazgos: readonly Hallazgo[];
  readonly catalogo?: Catalogo;
}

export function verificarCatalogo(valor: unknown): ResultadoVerificacion {
  const esquema = validarEsquema(valor);
  if (!esquema.ok) {
    return {
      valido: false,
      hallazgos: esquema.errores.map((error) => ({
        tipo: error.pendiente ? "pendiente" : "estructura",
        ruta: error.ruta,
        detalle: error.mensaje,
        severidad: "error",
      })),
    };
  }
  return analizarCatalogo(esquema.catalogo);
}

export function analizarCatalogo(crudo: CatalogoCrudo): ResultadoVerificacion {
  const analisis = new Analisis();
  const niveles = verificarNiveles(crudo.niveles, analisis);
  const marcadores = verificarMarcadores(crudo, analisis);
  verificarOpcionesPorItem(crudo.opcionesPorItem, analisis);
  const reglas = verificarReglas(crudo, analisis);
  const banco = verificarBanco(crudo, analisis);
  if (reglas !== undefined) {
    advertirMarcadoresFuncionales(crudo, reglas["vocabulario-nivel"].parametros.palabrasFuncionales, analisis);
  }

  const valido = !analisis.hallazgos.some((hallazgo) => hallazgo.severidad === "error");
  if (!valido) {
    return { valido, hallazgos: analisis.hallazgos };
  }
  if (niveles === undefined || marcadores === undefined || reglas === undefined || banco === undefined) {
    throw new Error("verificador: catalogo sin errores pero incompleto");
  }
  return {
    valido,
    hallazgos: analisis.hallazgos,
    catalogo: { version: crudo.version, marcadores, opcionesPorItem: crudo.opcionesPorItem, niveles, reglas, banco },
  };
}

class Analisis {
  readonly hallazgos: Hallazgo[] = [];

  error(tipo: TipoHallazgo, ruta: string, detalle: string): undefined {
    this.hallazgos.push({ tipo, ruta, detalle, severidad: "error" });
    return undefined;
  }

  advertencia(tipo: TipoHallazgo, ruta: string, detalle: string): void {
    this.hallazgos.push({ tipo, ruta, detalle, severidad: "advertencia" });
  }
}

function formatear(n: number): string {
  return String(Number(n.toFixed(4)));
}

function recorrerDuplicados(
  lista: readonly string[],
  ruta: string,
  alRepetir: (rutaRepetida: string, rutaOriginal: string, palabra: string) => void,
): void {
  const vistas = new Map<string, number>();
  lista.forEach((palabra, i) => {
    const k = normalizar(palabra);
    const previa = vistas.get(k);
    if (previa === undefined) {
      vistas.set(k, i);
    } else {
      alRepetir(`${ruta}[${i}]`, `${ruta}[${previa}]`, palabra);
    }
  });
}

function verificarNiveles(crudos: readonly NivelCrudo[], analisis: Analisis): Nivel[] | undefined {
  if (crudos.length === 0) {
    return analisis.error("sin-niveles", "niveles", "el catalogo no define ningun nivel");
  }
  const vistos = new Map<number, number>();
  const niveles: Nivel[] = [];
  crudos.forEach((crudo, i) => {
    const ruta = `niveles[${i}]`;
    const previo = vistos.get(crudo.nivel);
    if (previo === undefined) {
      vistos.set(crudo.nivel, i);
    } else {
      analisis.error("nivel-duplicado", `${ruta}.nivel`, `el nivel ${crudo.nivel} ya esta definido en niveles[${previo}]`);
    }

    const { maxPalabrasEnunciado, rangoLegibilidad, vocabulario } = crudo;
    if (maxPalabrasEnunciado === undefined) {
      analisis.error("nivel-sin-maximo", `${ruta}.maxPalabrasEnunciado`, `el nivel ${crudo.nivel} no define maxPalabrasEnunciado`);
    } else if (maxPalabrasEnunciado < 1) {
      analisis.error(
        "umbral-fuera-de-rango",
        `${ruta}.maxPalabrasEnunciado`,
        `debe ser al menos 1, se recibio ${maxPalabrasEnunciado}`,
      );
    }

    if (rangoLegibilidad === undefined) {
      analisis.error("nivel-sin-rango", `${ruta}.rangoLegibilidad`, `el nivel ${crudo.nivel} no define rangoLegibilidad`);
    } else if (rangoLegibilidad.min > rangoLegibilidad.max) {
      analisis.error(
        "umbrales-contradictorios",
        `${ruta}.rangoLegibilidad`,
        `min (${rangoLegibilidad.min}) es mayor que max (${rangoLegibilidad.max})`,
      );
    }

    if (vocabulario === undefined || vocabulario.length === 0) {
      analisis.error("nivel-sin-vocabulario", `${ruta}.vocabulario`, `el nivel ${crudo.nivel} no tiene lista de vocabulario`);
    } else {
      recorrerDuplicados(vocabulario, `${ruta}.vocabulario`, (repetida, original, palabra) =>
        analisis.advertencia("vocabulario-duplicado", repetida, `"${palabra}" ya aparece en ${original}`),
      );
    }

    if (maxPalabrasEnunciado !== undefined && rangoLegibilidad !== undefined && vocabulario !== undefined) {
      niveles.push({ nivel: crudo.nivel, maxPalabrasEnunciado, rangoLegibilidad, vocabulario });
    }
  });
  return niveles;
}

function verificarMarcadores(
  crudo: CatalogoCrudo,
  analisis: Analisis,
): Record<Dimension, readonly string[]> | undefined {
  const origen = new Map<string, { readonly dimension: Dimension; readonly ruta: string }>();
  const completos: Partial<Record<Dimension, readonly string[]>> = {};
  for (const dimension of DIMENSIONES) {
    const ruta = `marcadores.${dimension}`;
    const lista = crudo.marcadores[dimension];
    if (lista === undefined || lista.length === 0) {
      analisis.error("dimension-sin-marcadores", ruta, `la dimension ${dimension} no tiene marcadores definidos`);
      continue;
    }
    completos[dimension] = lista;
    lista.forEach((marcador, i) => {
      const rutaMarcador = `${ruta}[${i}]`;
      const k = normalizar(marcador);
      const previo = origen.get(k);
      if (previo === undefined) {
        origen.set(k, { dimension, ruta: rutaMarcador });
      } else if (previo.dimension === dimension) {
        analisis.advertencia("marcador-duplicado", rutaMarcador, `"${marcador}" ya aparece en ${previo.ruta}`);
      } else {
        analisis.error(
          "marcador-repetido",
          rutaMarcador,
          `"${marcador}" tambien es marcador de ${previo.dimension} (${previo.ruta})`,
        );
      }
    });
  }
  const { V, A, K } = completos;
  return V !== undefined && A !== undefined && K !== undefined ? { V, A, K } : undefined;
}

function advertirMarcadoresFuncionales(
  crudo: CatalogoCrudo,
  palabrasFuncionales: readonly string[],
  analisis: Analisis,
): void {
  const funcionales = new Set(palabrasFuncionales.map(normalizar));
  for (const dimension of DIMENSIONES) {
    crudo.marcadores[dimension]?.forEach((marcador, i) => {
      if (funcionales.has(normalizar(marcador))) {
        analisis.advertencia(
          "marcador-funcional",
          `marcadores.${dimension}[${i}]`,
          `"${marcador}" tambien es palabra funcional y no aporta evidencia de la dimension`,
        );
      }
    });
  }
}

function verificarOpcionesPorItem(opcionesPorItem: number, analisis: Analisis): void {
  if (opcionesPorItem < MINIMO_OPCIONES_POR_ITEM) {
    analisis.error(
      "opciones-insuficientes",
      "opcionesPorItem",
      `se requieren al menos ${MINIMO_OPCIONES_POR_ITEM} opciones para cubrir las tres dimensiones, se declararon ${opcionesPorItem}`,
    );
  }
}

interface EntradaRegla {
  readonly regla: ReglaCruda;
  readonly ruta: string;
}

interface Contexto {
  readonly crudo: CatalogoCrudo;
  readonly analisis: Analisis;
}

// Indexa una seccion del catalogo (reglas o banco) por id, reportando ids ausentes,
// desconocidos, duplicados y faltantes respecto al conjunto cerrado de la seccion.
function indexarPorId<I extends string>(
  lista: readonly ReglaCruda[],
  seccion: string,
  conocidos: readonly I[],
  nombres: { readonly entrada: string; readonly conjunto: string },
  analisis: Analisis,
): Map<I, EntradaRegla> {
  const porId = new Map<I, EntradaRegla>();
  lista.forEach((regla, i) => {
    const ruta = `${seccion}[${i}]`;
    if (regla.id === undefined) {
      analisis.error("id-ausente", ruta, `${nombres.entrada} no tiene id`);
      return;
    }
    const id = conocidos.find((conocido) => conocido === regla.id);
    if (id === undefined) {
      analisis.error("id-desconocido", `${ruta}.id`, `"${regla.id}" no es ninguna de ${nombres.conjunto}`);
      return;
    }
    const previa = porId.get(id);
    if (previa !== undefined) {
      analisis.error("id-duplicado", `${ruta}.id`, `"${id}" ya esta definida en ${previa.ruta}`);
      return;
    }
    porId.set(id, { regla, ruta });
  });
  for (const id of conocidos) {
    if (!porId.has(id)) {
      analisis.error("regla-faltante", seccion, `falta ${nombres.entrada} "${id}"`);
    }
  }
  return porId;
}

function verificarBanco(crudo: CatalogoCrudo, analisis: Analisis): ConfiguracionBanco | undefined {
  const porId = indexarPorId(
    crudo.banco,
    "banco",
    IDS_BANCO,
    { entrada: "la verificacion", conjunto: "las verificaciones de banco del motor" },
    analisis,
  );
  const entrada = porId.get("distribucion-posicional");
  const distribucion = entrada === undefined ? undefined : configurarDistribucionPosicional(entrada, analisis);
  return distribucion === undefined ? undefined : { "distribucion-posicional": distribucion };
}

// La mayor proporcion de una posicion es siempre al menos 1/3, porque las tres
// dimensiones suman 1: un umbral menor dispararia siempre y uno de 1 o mas nunca.
function configurarDistribucionPosicional(
  entrada: EntradaRegla,
  analisis: Analisis,
): ConfiguracionBanco["distribucion-posicional"] | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  const minimaPosible = 1 / DIMENSIONES.length;
  if (umbral !== undefined) {
    if (umbral < minimaPosible) {
      analisis.error(
        "umbral-fuera-de-rango",
        `${entrada.ruta}.umbral`,
        `la mayor proporcion de una posicion es al menos ${formatear(minimaPosible)}; con ${umbral} la alerta saltaria siempre`,
      );
    } else if (umbral >= 1) {
      analisis.error(
        "regla-inalcanzable",
        `${entrada.ruta}.umbral`,
        `una proporcion nunca supera 1; un umbral de ${umbral} no puede dispararse`,
      );
    }
  }
  const minimoItems = new Parametros(entrada, ["minimoItems"], analisis).entero("minimoItems", 1);
  if (umbral === undefined || minimoItems === undefined) {
    return undefined;
  }
  return { ...datosComunes("distribucion-posicional", entrada.regla), umbral, parametros: { minimoItems } };
}

function verificarReglas(crudo: CatalogoCrudo, analisis: Analisis): ConfiguracionReglas | undefined {
  const porId = indexarPorId(
    crudo.reglas,
    "reglas",
    IDS_REGLAS,
    { entrada: "la regla", conjunto: "las nueve reglas del motor" },
    analisis,
  );
  advertirReglasNoBloqueantes(porId, analisis);
  const contexto: Contexto = { crudo, analisis };
  const configurar = <T>(id: IdRegla, configurador: (entrada: EntradaRegla, contexto: Contexto) => T): T | undefined => {
    const entrada = porId.get(id);
    return entrada === undefined ? undefined : configurador(entrada, contexto);
  };
  const r1 = configurar("longitud-enunciado", configurarLongitudEnunciado);
  const r2 = configurar("legibilidad-nivel", configurarLegibilidad);
  const r3 = configurar("vocabulario-nivel", configurarVocabulario);
  const r4 = configurar("redaccion-positiva", configurarRedaccionPositiva);
  const r5 = configurar("longitud-opciones", configurarLongitudOpciones);
  const r6 = configurar("homogeneidad-opciones", configurarHomogeneidad);
  const r7 = configurar("exclusividad-opciones", (entrada, ctx) => configurarSimilitud("exclusividad-opciones", entrada, ctx));
  const r8 = configurar("independencia-banco", (entrada, ctx) => configurarSimilitud("independencia-banco", entrada, ctx));
  const r9 = configurar("correspondencia-dimension", configurarCorrespondencia);
  if (
    r1 === undefined ||
    r2 === undefined ||
    r3 === undefined ||
    r4 === undefined ||
    r5 === undefined ||
    r6 === undefined ||
    r7 === undefined ||
    r8 === undefined ||
    r9 === undefined
  ) {
    return undefined;
  }
  return {
    "longitud-enunciado": r1,
    "legibilidad-nivel": r2,
    "vocabulario-nivel": r3,
    "redaccion-positiva": r4,
    "longitud-opciones": r5,
    "homogeneidad-opciones": r6,
    "exclusividad-opciones": r7,
    "independencia-banco": r8,
    "correspondencia-dimension": r9,
  };
}

// Una regla con severidad advertencia se sigue evaluando, pero no puede rechazar
// ningun item: se avisa para que esa decision de calibracion quede a la vista.
function advertirReglasNoBloqueantes(porId: ReadonlyMap<IdRegla, EntradaRegla>, analisis: Analisis): void {
  for (const id of IDS_REGLAS) {
    const entrada = porId.get(id);
    if (entrada?.regla.severidad === "advertencia") {
      analisis.advertencia(
        "regla-no-bloqueante",
        `${entrada.ruta}.severidad`,
        `"${id}" tiene severidad advertencia: se evalua pero no puede rechazar items`,
      );
    }
  }
}

// Estos avisos solo se emiten donde la propia definicion de la regla fija el valor
// estricto: R3 exige "toda palabra" (0) y R4 define la doble negacion (2). Para R1 y
// el limite inferior de R2 no hay cota derivable y no se inventa ninguna.
function advertirUmbralPermisivo(entrada: EntradaRegla, umbral: number, estricto: number, consecuencia: string, analisis: Analisis): void {
  if (umbral > estricto) {
    analisis.advertencia("umbral-permisivo", `${entrada.ruta}.umbral`, `umbral ${umbral} mayor que ${estricto}: ${consecuencia}`);
  }
}

function datosComunes<I extends IdRegla | IdBanco>(id: I, regla: ReglaCruda) {
  return { id, descripcion: regla.descripcion, severidad: regla.severidad, fuente: regla.fuente };
}

class Parametros {
  private readonly valores: Readonly<Record<string, unknown>>;

  constructor(
    private readonly entrada: EntradaRegla,
    permitidos: readonly string[],
    private readonly analisis: Analisis,
  ) {
    this.valores = entrada.regla.parametros ?? {};
    for (const nombre of Object.keys(this.valores)) {
      if (!permitidos.includes(nombre)) {
        analisis.error("parametro-desconocido", this.ruta(nombre), `la regla no usa el parametro "${nombre}"`);
      }
    }
  }

  ruta(nombre: string): string {
    return `${this.entrada.ruta}.parametros.${nombre}`;
  }

  private requerido(nombre: string): unknown {
    if (!Object.hasOwn(this.valores, nombre)) {
      return this.analisis.error("parametro-faltante", this.ruta(nombre), `falta el parametro "${nombre}"`);
    }
    return this.valores[nombre];
  }

  listaTextos(nombre: string): readonly string[] | undefined {
    const valor = this.requerido(nombre);
    if (valor === undefined) {
      return undefined;
    }
    const ruta = this.ruta(nombre);
    if (!Array.isArray(valor) || !valor.every((x: unknown) => typeof x === "string" && x.trim() !== "")) {
      return this.analisis.error("parametro-invalido", ruta, "se esperaba una lista de textos no vacios");
    }
    if (valor.length === 0) {
      return this.analisis.error("parametro-invalido", ruta, "la lista esta vacia");
    }
    return valor as string[];
  }

  entero(nombre: string, minimo: number): number | undefined {
    const valor = this.requerido(nombre);
    if (valor === undefined) {
      return undefined;
    }
    if (typeof valor !== "number" || !Number.isInteger(valor) || valor < minimo) {
      return this.analisis.error(
        "parametro-invalido",
        this.ruta(nombre),
        `se esperaba un entero mayor o igual que ${minimo}`,
      );
    }
    return valor;
  }

  enumeracion<T extends string>(nombre: string, permitidos: readonly T[]): T | undefined {
    const valor = this.requerido(nombre);
    if (valor === undefined) {
      return undefined;
    }
    const elegido = permitidos.find((permitido) => permitido === valor);
    if (elegido === undefined) {
      return this.analisis.error(
        "parametro-invalido",
        this.ruta(nombre),
        `se esperaba ${permitidos.map((p) => `"${p}"`).join(" o ")}`,
      );
    }
    return elegido;
  }

  coeficientes(nombre: string): CoeficientesLegibilidad | undefined {
    const valor = this.requerido(nombre);
    if (valor === undefined) {
      return undefined;
    }
    const ruta = this.ruta(nombre);
    if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
      return this.analisis.error("parametro-invalido", ruta, "se esperaba un objeto con constante, silabas y frases");
    }
    const campos = valor as Readonly<Record<string, unknown>>;
    const nombres = ["constante", "silabas", "frases"] as const;
    for (const extra of Object.keys(campos)) {
      if (!(nombres as readonly string[]).includes(extra)) {
        this.analisis.error("parametro-desconocido", `${ruta}.${extra}`, `la formula no usa el coeficiente "${extra}"`);
      }
    }
    const leidos: Partial<Record<(typeof nombres)[number], number>> = {};
    for (const coeficiente of nombres) {
      const dato = campos[coeficiente];
      if (dato === undefined) {
        this.analisis.error("parametro-faltante", `${ruta}.${coeficiente}`, `falta el coeficiente "${coeficiente}"`);
      } else if (typeof dato !== "number" || !Number.isFinite(dato)) {
        this.analisis.error("parametro-invalido", `${ruta}.${coeficiente}`, "se esperaba un numero");
      } else {
        leidos[coeficiente] = dato;
      }
    }
    const { constante, silabas, frases } = leidos;
    return constante !== undefined && silabas !== undefined && frases !== undefined
      ? { constante, silabas, frases }
      : undefined;
  }
}

function umbralRequerido(entrada: EntradaRegla, analisis: Analisis): number | undefined {
  if (entrada.regla.umbral === undefined) {
    return analisis.error("parametro-faltante", `${entrada.ruta}.umbral`, "la regla requiere un umbral");
  }
  return entrada.regla.umbral;
}

function advertirUmbralIgnorado(entrada: EntradaRegla, analisis: Analisis): void {
  if (entrada.regla.umbral !== undefined) {
    analisis.advertencia(
      "umbral-ignorado",
      `${entrada.ruta}.umbral`,
      "esta regla toma sus limites de cada nivel; el umbral se ignora",
    );
  }
}

function exigirEntero(umbral: number, minimo: number, entrada: EntradaRegla, analisis: Analisis): boolean {
  if (!Number.isInteger(umbral) || umbral < minimo) {
    analisis.error(
      "umbral-fuera-de-rango",
      `${entrada.ruta}.umbral`,
      `se esperaba un entero mayor o igual que ${minimo}, se recibio ${umbral}`,
    );
    return false;
  }
  return true;
}

function configurarLongitudEnunciado(
  entrada: EntradaRegla,
  { analisis }: Contexto,
): ConfiguracionRegla<"longitud-enunciado"> {
  advertirUmbralIgnorado(entrada, analisis);
  new Parametros(entrada, [], analisis);
  return { ...datosComunes("longitud-enunciado", entrada.regla), parametros: {} };
}

function configurarLegibilidad(
  entrada: EntradaRegla,
  { crudo, analisis }: Contexto,
): ConfiguracionRegla<"legibilidad-nivel"> | undefined {
  advertirUmbralIgnorado(entrada, analisis);
  const parametros = new Parametros(entrada, ["coeficientes", "minimoPalabras"], analisis);
  const coeficientes = parametros.coeficientes("coeficientes");
  const minimoPalabras = parametros.entero("minimoPalabras", 1);
  if (coeficientes === undefined || minimoPalabras === undefined) {
    return undefined;
  }
  comprobarTechoLegibilidad(coeficientes, crudo.niveles, analisis);
  return { ...datosComunes("legibilidad-nivel", entrada.regla), parametros: { coeficientes, minimoPalabras } };
}

// L = constante - silabas * S - frases * F, con S (silabas por 100 palabras) >= 100
// porque toda palabra tiene al menos una silaba, y F (frases por 100 palabras) > 0.
// Con coeficientes no negativos, L nunca supera constante - 100 * silabas.
function comprobarTechoLegibilidad(
  coeficientes: CoeficientesLegibilidad,
  niveles: readonly NivelCrudo[],
  analisis: Analisis,
): void {
  if (coeficientes.silabas < 0 || coeficientes.frases < 0) {
    return;
  }
  const techo = coeficientes.constante - 100 * coeficientes.silabas;
  niveles.forEach((nivel, i) => {
    const rango = nivel.rangoLegibilidad;
    if (rango === undefined) {
      return;
    }
    const ruta = `niveles[${i}].rangoLegibilidad`;
    if (rango.min > techo) {
      analisis.error(
        "umbrales-contradictorios",
        `${ruta}.min`,
        `con estos coeficientes el indice nunca supera ${formatear(techo)}; un minimo de ${rango.min} hace que la regla dispare siempre`,
      );
    } else if (rango.max >= techo) {
      analisis.advertencia(
        "regla-inalcanzable",
        `${ruta}.max`,
        `con estos coeficientes el indice nunca supera ${formatear(techo)}; el limite superior ${rango.max} nunca dispara`,
      );
    }
  });
}

function configurarVocabulario(
  entrada: EntradaRegla,
  { analisis }: Contexto,
): ConfiguracionRegla<"vocabulario-nivel"> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  if (umbral !== undefined && exigirEntero(umbral, 0, entrada, analisis)) {
    advertirUmbralPermisivo(
      entrada,
      umbral,
      0,
      `la regla exige que toda palabra de contenido este en el vocabulario y se admitiran ${umbral} fuera de el`,
      analisis,
    );
  }
  const palabrasFuncionales = new Parametros(entrada, ["palabrasFuncionales"], analisis).listaTextos("palabrasFuncionales");
  if (umbral === undefined || palabrasFuncionales === undefined) {
    return undefined;
  }
  return { ...datosComunes("vocabulario-nivel", entrada.regla), umbral, parametros: { palabrasFuncionales } };
}

// El umbral cuenta negaciones independientes dentro de una misma clausula (o el
// cruce de enunciado negado con opcion negada); con 1 seria doble toda negacion simple.
function configurarRedaccionPositiva(
  entrada: EntradaRegla,
  { analisis }: Contexto,
): ConfiguracionRegla<"redaccion-positiva"> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  if (umbral !== undefined && exigirEntero(umbral, 2, entrada, analisis)) {
    advertirUmbralPermisivo(
      entrada,
      umbral,
      2,
      "una doble negacion ya no bloquea, solo se advierte",
      analisis,
    );
  }
  const nombres = ["negadores", "terminosNegativos", "conectores"] as const;
  const parametros = new Parametros(entrada, nombres, analisis);
  const [negadores, terminosNegativos, conectores] = nombres.map((nombre) => parametros.listaTextos(nombre));
  advertirSolapamientos(parametros, nombres, [negadores, terminosNegativos, conectores], "la lectura de esa palabra es ambigua", analisis);
  if (umbral === undefined || negadores === undefined || terminosNegativos === undefined || conectores === undefined) {
    return undefined;
  }
  return {
    ...datosComunes("redaccion-positiva", entrada.regla),
    umbral,
    parametros: { negadores, terminosNegativos, conectores },
  };
}

function advertirSolapamientos(
  parametros: Parametros,
  nombres: readonly string[],
  listas: ReadonlyArray<readonly string[] | undefined>,
  consecuencia: string,
  analisis: Analisis,
): void {
  const listaDe = new Map<string, string>();
  nombres.forEach((nombre, n) => {
    listas[n]?.forEach((palabra, i) => {
      const k = normalizar(palabra);
      const previa = listaDe.get(k);
      if (previa === undefined) {
        listaDe.set(k, nombre);
      } else if (previa !== nombre) {
        analisis.advertencia(
          "categorias-solapadas",
          `${parametros.ruta(nombre)}[${i}]`,
          `"${palabra}" tambien esta en ${previa}; ${consecuencia}`,
        );
      }
    });
  });
}

// Desviacion relativa |L - media| / media. Su supremo con n opciones es n - 1: una
// opcion concentra toda la longitud y las demas tienden a cero, sin llegar nunca
// porque toda opcion mide al menos una unidad.
function configurarLongitudOpciones(
  entrada: EntradaRegla,
  { crudo, analisis }: Contexto,
): ConfiguracionRegla<"longitud-opciones"> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  const n = crudo.opcionesPorItem;
  if (umbral !== undefined) {
    if (umbral <= 0) {
      analisis.error("umbral-fuera-de-rango", `${entrada.ruta}.umbral`, `debe ser mayor que 0, se recibio ${umbral}`);
    } else if (umbral >= n - 1) {
      analisis.error(
        "regla-inalcanzable",
        `${entrada.ruta}.umbral`,
        `con ${n} opciones la desviacion relativa nunca alcanza ${n - 1}; un umbral de ${umbral} no puede dispararse`,
      );
    }
  }
  const unidad = new Parametros(entrada, ["unidad"], analisis).enumeracion("unidad", UNIDADES_LONGITUD);
  if (umbral === undefined || unidad === undefined) {
    return undefined;
  }
  return { ...datosComunes("longitud-opciones", entrada.regla), umbral, parametros: { unidad } };
}

// El patron dominante agrupa siempre al menos 1/n de las opciones, asi que un
// umbral menor o igual que 1/n nunca dispara.
function configurarHomogeneidad(
  entrada: EntradaRegla,
  { crudo, analisis }: Contexto,
): ConfiguracionRegla<"homogeneidad-opciones"> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  const n = crudo.opcionesPorItem;
  if (umbral !== undefined) {
    if (umbral > 1) {
      analisis.error(
        "umbral-fuera-de-rango",
        `${entrada.ruta}.umbral`,
        `es una proporcion y no puede superar 1, se recibio ${umbral}`,
      );
    } else if (n > 0 && umbral <= 1 / n) {
      analisis.error(
        "regla-inalcanzable",
        `${entrada.ruta}.umbral`,
        `con ${n} opciones el patron dominante agrupa al menos ${formatear(1 / n)}; un umbral de ${umbral} no puede dispararse`,
      );
    }
  }
  const categorias = ["determinantes", "preposiciones", "pronombres"] as const;
  const sufijos = ["sufijosInfinitivo", "sufijosGerundio"] as const;
  const parametros = new Parametros(entrada, [...categorias, "cliticos", ...sufijos], analisis);
  const [determinantes, preposiciones, pronombres] = categorias.map((nombre) => parametros.listaTextos(nombre));
  const [sufijosInfinitivo, sufijosGerundio] = sufijos.map((nombre) => parametros.listaTextos(nombre));
  // Los cliticos coinciden a proposito con determinantes (lo, la, los, las) y
  // pronombres (me, te, se...): no entran en la comprobacion de solapamientos.
  const cliticos = parametros.listaTextos("cliticos");

  advertirSolapamientos(
    parametros,
    categorias,
    [determinantes, preposiciones, pronombres],
    "la clasificacion de ese inicio es ambigua",
    analisis,
  );

  if (
    umbral === undefined ||
    determinantes === undefined ||
    preposiciones === undefined ||
    pronombres === undefined ||
    cliticos === undefined ||
    sufijosInfinitivo === undefined ||
    sufijosGerundio === undefined
  ) {
    return undefined;
  }
  return {
    ...datosComunes("homogeneidad-opciones", entrada.regla),
    umbral,
    parametros: { determinantes, preposiciones, pronombres, cliticos, sufijosInfinitivo, sufijosGerundio },
  };
}

// La similitud esta en [0, 1] y la regla dispara cuando la alcanza o la supera.
function configurarSimilitud<I extends "exclusividad-opciones" | "independencia-banco">(
  id: I,
  entrada: EntradaRegla,
  { analisis }: Contexto,
): ConfiguracionRegla<I> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  if (umbral !== undefined) {
    if (umbral <= 0) {
      analisis.error(
        "umbral-fuera-de-rango",
        `${entrada.ruta}.umbral`,
        `debe ser mayor que 0; con ${umbral} la regla dispararia siempre`,
      );
    } else if (umbral > 1) {
      analisis.error(
        "regla-inalcanzable",
        `${entrada.ruta}.umbral`,
        `la similitud nunca supera 1; un umbral de ${umbral} no puede dispararse`,
      );
    }
  }
  const medida = new Parametros(entrada, ["medida"], analisis).enumeracion("medida", MEDIDAS_SIMILITUD);
  if (umbral === undefined || medida === undefined) {
    return undefined;
  }
  const configuracion: ConfiguracionRegla<"exclusividad-opciones" | "independencia-banco"> = {
    ...datosComunes(id, entrada.regla),
    umbral,
    parametros: { medida },
  };
  return configuracion as ConfiguracionRegla<I>;
}

function configurarCorrespondencia(
  entrada: EntradaRegla,
  { analisis }: Contexto,
): ConfiguracionRegla<"correspondencia-dimension"> | undefined {
  const umbral = umbralRequerido(entrada, analisis);
  if (umbral !== undefined) {
    if (!Number.isInteger(umbral)) {
      analisis.error("umbral-fuera-de-rango", `${entrada.ruta}.umbral`, `se esperaba un entero, se recibio ${umbral}`);
    } else if (umbral <= 0) {
      analisis.error(
        "regla-inalcanzable",
        `${entrada.ruta}.umbral`,
        `toda opcion contiene al menos 0 marcadores; un umbral de ${umbral} no puede dispararse`,
      );
    }
  }
  new Parametros(entrada, [], analisis);
  if (umbral === undefined) {
    return undefined;
  }
  return { ...datosComunes("correspondencia-dimension", entrada.regla), umbral, parametros: {} };
}
