import { contarMarcadores } from "../../src/nucleo/reglas/correspondencia-dimension.js";
import { categoriaDeInicio } from "../../src/nucleo/reglas/homogeneidad-opciones.js";
import { negacionesPorClausula } from "../../src/nucleo/reglas/redaccion-positiva.js";
import { contarFrases, contarSilabas, esAlfabetico, normalizar, similitud, tokenizar } from "../../src/nucleo/texto.js";
import type { Dimension, ParametrosReglas } from "../../src/nucleo/tipos.js";

// Construye negativos a partir de los items aprobados: cada uno rompe una sola
// regla. "Una sola regla" se comprueba con invariantes que no dependen de los
// valores PENDIENTE del catalogo: cada medida de las demas reglas debe quedar
// dentro del rango observado en los aprobados, y cada opcion debe conservar un
// texto que en el banco tenia su misma dimension. Si el catalogo ya tiene
// marcadores, se exige ademas que la manipulacion no deje sin marcadores propios
// ninguna opcion que los tenia. El modulo no lee ni escribe archivos.

export interface Opcion {
  texto: string;
  dimension: Dimension;
}

export interface ItemAprobado {
  id: string;
  enunciado: string;
  dimensionDeclarada: Dimension;
  nivel: number;
  opciones: Opcion[];
}

export interface Negativo {
  id: string;
  reglasVioladas: [string];
  itemOrigen: string;
  manipulacion: string;
  revisar?: string;
  enunciado: string;
  dimensionDeclarada: Dimension;
  nivel: number;
  opciones: Opcion[];
}

export interface CatalogoParaGenerar {
  readonly marcadores: Readonly<Record<Dimension, unknown>>;
  readonly reglas: ReadonlyArray<{ readonly id: string; readonly parametros: Readonly<Record<string, unknown>> }>;
  readonly niveles?: ReadonlyArray<{
    readonly maxPalabrasEnunciado?: unknown;
    readonly rangoLegibilidad?: unknown;
    readonly vocabulario?: unknown;
  }>;
}

export interface OpcionesGenerador {
  // Negativos por regla y entradas de plantilla por regla.
  readonly porRegla?: number;
  // Los enunciados de hasta este numero de palabras son del formato corto;
  // independencia-banco toma el enunciado donante del mismo formato.
  readonly palabrasEnunciadoCorto?: number;
}

export interface ResultadoGeneracion {
  readonly construidos: Negativo[];
  readonly plantilla: Negativo[];
  readonly resumen: string[];
  readonly sinVerificarMarcadores: number;
}

export function crearGenerador(
  aprobados: readonly ItemAprobado[],
  catalogo: CatalogoParaGenerar,
  opciones: OpcionesGenerador = {},
) {
  const POR_REGLA = opciones.porRegla ?? 10;
  const PALABRAS_CORTO = opciones.palabrasEnunciadoCorto ?? 13;
  const marcadores = (["V", "A", "K"] as const).every((d) => Array.isArray(catalogo.marcadores[d]))
    ? (catalogo.marcadores as Record<Dimension, string[]>)
    : undefined;
  const marcadoresPropios = (o: Opcion) =>
    marcadores === undefined ? 0 : contarMarcadores(tokenizar(o.texto), marcadores[o.dimension]);

  function parametrosDe(id: string): Readonly<Record<string, unknown>> {
    const regla = catalogo.reglas.find((r) => r.id === id);
    if (regla === undefined) {
      throw new Error(`el catalogo no tiene la regla ${id}`);
    }
    return regla.parametros;
  }

  const conjunto = (lista: unknown) => new Set((lista as string[]).map(normalizar));
  const parametrosR6 = parametrosDe("homogeneidad-opciones") as unknown as ParametrosReglas["homogeneidad-opciones"];
  const funcionales = conjunto(parametrosDe("vocabulario-nivel")["palabrasFuncionales"]);
  const parametrosR4 = parametrosDe("redaccion-positiva");
  const listasR4 = {
    negadores: conjunto(parametrosR4["negadores"]),
    terminosNegativos: conjunto(parametrosR4["terminosNegativos"]),
    conectores: conjunto(parametrosR4["conectores"]),
  };

  // Si el catalogo ya calibra R1, R2 y R3, las violaciones se juzgan como las
  // juzga el motor; si no, contra los rangos observados en los aprobados.
  const esNumero = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
  const nivelCatalogo = catalogo.niveles?.[0];
  const parametrosR2 = parametrosDe("legibilidad-nivel");
  const coeficientesR2 = parametrosR2["coeficientes"] as { constante?: unknown; silabas?: unknown; frases?: unknown } | undefined;
  const rangoR2 = nivelCatalogo?.rangoLegibilidad as { min?: unknown; max?: unknown } | undefined;
  const legibilidadCalibrada =
    coeficientesR2 !== undefined &&
    esNumero(coeficientesR2.constante) && esNumero(coeficientesR2.silabas) && esNumero(coeficientesR2.frases) &&
    esNumero(rangoR2?.min) && esNumero(rangoR2?.max);
  const minimoPalabrasR2 = esNumero(parametrosR2["minimoPalabras"]) ? parametrosR2["minimoPalabras"] : 1;
  const maximoPalabrasR1 = esNumero(nivelCatalogo?.maxPalabrasEnunciado) ? nivelCatalogo.maxPalabrasEnunciado : undefined;
  const vocabularioCatalogo = Array.isArray(nivelCatalogo?.vocabulario) ? conjunto(nivelCatalogo.vocabulario) : undefined;

  interface Perfil {
    palabras: number;
    alfabeticas: number;
    silabasPor100: number;
    frasesPor100: number;
    contenido: Set<string>;
    negaciones: number;
    desviacion: number;
    homogeneidad: number;
    solapamiento: number;
    composicionCorrecta: boolean;
  }

  function perfil(item: { enunciado: string; opciones: Opcion[]; dimensionDeclarada: Dimension }): Perfil {
    const tokens = tokenizar(item.enunciado);
    const alfabeticas = tokens.filter(esAlfabetico);
    const silabas = alfabeticas.reduce((suma, palabra) => suma + contarSilabas(palabra), 0);
    const frases = Math.max(1, contarFrases(item.enunciado));
    const tokensOpciones = item.opciones.map((o) => tokenizar(o.texto));
    const contenido = new Set(
      [tokens, ...tokensOpciones].flat().filter((t) => esAlfabetico(t) && !funcionales.has(t)),
    );

    const enEnunciado = negacionesPorClausula(item.enunciado, listasR4);
    const enOpciones = item.opciones.map((o) => negacionesPorClausula(o.texto, listasR4));
    const cruzada = enEnunciado > 0 && enOpciones.some((n) => n > 0) ? 2 : 0;

    const longitudes = tokensOpciones.map((t) => t.length);
    const media = longitudes.reduce((a, b) => a + b, 0) / longitudes.length;
    const categorias = tokensOpciones.map((t) => categoriaDeInicio(t, parametrosR6));
    const frecuencias = new Map<string, number>();
    for (const c of categorias) {
      frecuencias.set(c, (frecuencias.get(c) ?? 0) + 1);
    }
    let solapamiento = 0;
    for (let i = 0; i < tokensOpciones.length; i++) {
      for (let j = i + 1; j < tokensOpciones.length; j++) {
        solapamiento = Math.max(solapamiento, similitud(tokensOpciones[i]!, tokensOpciones[j]!, "solapamiento", funcionales));
      }
    }
    const reparto: Record<Dimension, number> = { V: 0, A: 0, K: 0 };
    for (const o of item.opciones) {
      reparto[o.dimension]++;
    }
    const composicionCorrecta =
      item.opciones.length === 4 &&
      (["V", "A", "K"] as const).every((d) => reparto[d] === (d === item.dimensionDeclarada ? 2 : 1));

    return {
      palabras: tokens.length,
      alfabeticas: alfabeticas.length,
      silabasPor100: (100 * silabas) / alfabeticas.length,
      frasesPor100: (100 * frases) / alfabeticas.length,
      contenido,
      negaciones: Math.max(enEnunciado, ...enOpciones, cruzada),
      desviacion: Math.max(...longitudes.map((l) => Math.abs(l - media) / media)),
      homogeneidad: Math.max(...frecuencias.values()) / categorias.length,
      solapamiento,
      composicionCorrecta,
    };
  }

  function similitudConBanco(enunciado: string, excluir: string): number {
    const tokens = tokenizar(enunciado);
    return Math.max(
      0,
      ...aprobados.filter((a) => a.id !== excluir).map((a) => similitud(tokens, tokenizar(a.enunciado), "jaccard", funcionales)),
    );
  }

  const perfiles = new Map(aprobados.map((a) => [a.id, perfil(a)]));
  const valores = (f: (p: Perfil) => number) => [...perfiles.values()].map(f);
  const limites = {
    palabras: Math.max(...valores((p) => p.palabras)),
    silabas: [Math.min(...valores((p) => p.silabasPor100)), Math.max(...valores((p) => p.silabasPor100))],
    frases: [Math.min(...valores((p) => p.frasesPor100)), Math.max(...valores((p) => p.frasesPor100))],
    desviacion: Math.max(...valores((p) => p.desviacion)),
    solapamiento: Math.max(...valores((p) => p.solapamiento)),
    independencia: Math.max(...aprobados.map((a) => similitudConBanco(a.enunciado, a.id))),
  };
  const contenidoBanco = new Set([...perfiles.values()].flatMap((p) => [...p.contenido]));
  const vocabulario = vocabularioCatalogo ?? contenidoBanco;

  // Mismo calculo que legibilidad-nivel: redondeo a 2 decimales y sin evaluar por
  // debajo de minimoPalabras.
  function legibilidadFueraDeRango(p: Perfil): boolean {
    if (!legibilidadCalibrada || p.alfabeticas < minimoPalabrasR2) {
      return false;
    }
    const c = coeficientesR2 as { constante: number; silabas: number; frases: number };
    const indice = Number((c.constante - c.silabas * p.silabasPor100 - c.frases * p.frasesPor100).toFixed(2));
    const rango = rangoR2 as { min: number; max: number };
    return indice < rango.min || indice > rango.max;
  }
  const dimensionesDeTexto = new Map<string, Set<Dimension>>();
  for (const a of aprobados) {
    for (const o of a.opciones) {
      const clave = normalizar(o.texto);
      dimensionesDeTexto.set(clave, (dimensionesDeTexto.get(clave) ?? new Set()).add(o.dimension));
    }
  }

  interface Verificacion {
    objetivo: boolean;
    alteradas: string[];
    opcionesSinVerificar: number[];
  }

  const dentro = (valor: number, [min, max]: number[]) => valor >= min! - 1e-9 && valor <= max! + 1e-9;

  function verificar(negativo: Negativo): Verificacion {
    const regla = negativo.reglasVioladas[0];
    const p = perfil(negativo);
    const base = perfiles.get(negativo.itemOrigen)!;
    const independencia = similitudConBanco(negativo.enunciado, negativo.itemOrigen);

    // Una opcion conserva sus marcadores si su texto es, o contiene integro, un texto
    // aprobado de su misma dimension (caso de la opcion repetida en longitud-opciones).
    const opcionesSinVerificar: number[] = [];
    let marcadoresAlterados = false;
    const itemBase = aprobados.find((a) => a.id === negativo.itemOrigen)!;
    const marcadoresPerdidos =
      marcadores !== undefined &&
      negativo.opciones.some((o, i) => marcadoresPropios(itemBase.opciones[i]!) > 0 && marcadoresPropios(o) === 0);
    negativo.opciones.forEach((o, i) => {
      const texto = normalizar(o.texto);
      const dims = dimensionesDeTexto.get(texto);
      if (dims !== undefined) {
        marcadoresAlterados ||= !dims.has(o.dimension);
        return;
      }
      const contiene = [...dimensionesDeTexto].some(([aprobado, d]) => d.has(o.dimension) && texto.includes(aprobado));
      if (!contiene && marcadores === undefined) {
        opcionesSinVerificar.push(i + 1);
      }
    });

    // Con catalogo calibrado, una violacion cuenta si la regla dispara en el negativo
    // y no en su item base: la heredada no la introduce la manipulacion.
    const rompe: Record<string, boolean> = {
      "longitud-enunciado":
        maximoPalabrasR1 === undefined ? p.palabras > limites.palabras : p.palabras > maximoPalabrasR1 && base.palabras <= maximoPalabrasR1,
      "legibilidad-nivel": legibilidadCalibrada
        ? legibilidadFueraDeRango(p) && !legibilidadFueraDeRango(base)
        : !dentro(p.silabasPor100, limites.silabas) || !dentro(p.frasesPor100, limites.frases),
      "vocabulario-nivel": [...p.contenido].some((t) => !vocabulario.has(t)),
      "redaccion-positiva": p.negaciones >= 2,
      "longitud-opciones": p.desviacion > limites.desviacion + 1e-9,
      "homogeneidad-opciones": Math.abs(p.homogeneidad - base.homogeneidad) > 1e-9,
      "exclusividad-opciones": p.solapamiento > limites.solapamiento + 1e-9,
      "independencia-banco": independencia > limites.independencia + 1e-9,
      "correspondencia-dimension": marcadoresAlterados || marcadoresPerdidos,
      "composicion-dimensiones": !p.composicionCorrecta,
    };
    const objetivos: Record<string, boolean> = {
      "longitud-enunciado": p.palabras >= 2 * limites.palabras,
      "longitud-opciones": p.desviacion > limites.desviacion + 1e-9,
      "exclusividad-opciones": p.solapamiento >= 0.75 && p.solapamiento > limites.solapamiento + 1e-9,
      "independencia-banco": independencia >= 1 - 1e-9,
      "correspondencia-dimension": marcadoresAlterados && (marcadores === undefined || marcadoresPerdidos),
      "composicion-dimensiones": !p.composicionCorrecta,
      // Reglas de la plantilla, editadas a mano.
      "vocabulario-nivel": rompe["vocabulario-nivel"]!,
      "legibilidad-nivel": legibilidadCalibrada && legibilidadFueraDeRango(p) && !legibilidadFueraDeRango(base),
      "redaccion-positiva": p.negaciones >= 2,
      "homogeneidad-opciones": p.homogeneidad < base.homogeneidad - 1e-9,
    };
    return {
      objetivo: objetivos[regla] ?? false,
      alteradas: Object.keys(rompe).filter((r) => r !== regla && rompe[r]),
      opcionesSinVerificar,
    };
  }

  const primeraPalabra = (texto: string) => texto.trim().split(/\s+/)[0] ?? "";
  const restoTrasPrimera = (texto: string) => texto.trim().split(/\s+/).slice(1).join(" ");
  const porId = [...aprobados].sort((a, b) => Number(a.id) - Number(b.id));
  const copiar = (a: ItemAprobado) => JSON.parse(JSON.stringify(a)) as ItemAprobado;

  function negativo(regla: string, n: number, base: ItemAprobado, cambios: Partial<ItemAprobado>, manipulacion: string): Negativo {
    const item = { ...copiar(base), ...cambios };
    return {
      id: `nc-${regla}-${String(n).padStart(2, "0")}`,
      reglasVioladas: [regla],
      itemOrigen: base.id,
      manipulacion,
      enunciado: item.enunciado,
      dimensionDeclarada: item.dimensionDeclarada,
      nivel: item.nivel,
      opciones: item.opciones,
    };
  }

  // Cada generador propone un candidato por item base; solo se aceptan los que
  // rompen su regla y dejan intactas las demas segun verificar().
  type Generador = (base: ItemAprobado, n: number, usados: Set<string>) => Negativo | undefined;

  const generadores: Record<string, { orden: ItemAprobado[]; generar: Generador }> = {
    "longitud-enunciado": {
      orden: [...porId].sort((a, b) => perfiles.get(b.id)!.palabras - perfiles.get(a.id)!.palabras),
      generar: (base, n) => {
        const palabras = perfiles.get(base.id)!.palabras;
        const veces = Math.ceil((2 * limites.palabras) / palabras);
        return negativo("longitud-enunciado", n, base, { enunciado: Array(veces).fill(base.enunciado.trim()).join(" ") },
          `enunciado completo repetido ${veces} veces, de ${palabras} a ${palabras * veces} palabras; mismo vocabulario y misma proporcion de silabas y frases`);
      },
    },
    "longitud-opciones": {
      orden: porId,
      generar: (base, n) => {
        const longitudes = base.opciones.map((o) => tokenizar(o.texto).length);
        const media = longitudes.reduce((a, b) => a + b, 0) / longitudes.length;
        const i = longitudes.indexOf(Math.min(...longitudes));
        const veces = Math.ceil((3 * media) / longitudes[i]!);
        const opciones = copiar(base).opciones;
        opciones[i]!.texto = Array(veces).fill(base.opciones[i]!.texto.trim()).join(" ");
        return negativo("longitud-opciones", n, base, { opciones },
          `opcion ${i + 1} repetida ${veces} veces, de ${longitudes[i]} a ${longitudes[i]! * veces} palabras (media original ${media.toFixed(2)}); las otras tres sin cambios`);
      },
    },
    "exclusividad-opciones": {
      orden: porId,
      generar: (base, n) => {
        const [i, j] = base.opciones.flatMap((o, k) => (o.dimension === base.dimensionDeclarada ? [k] : []));
        if (i === undefined || j === undefined) {
          return undefined;
        }
        const resto = restoTrasPrimera(base.opciones[i]!.texto);
        const nuevo = `${primeraPalabra(base.opciones[j]!.texto)} ${resto}`;
        if (resto === "" || normalizar(nuevo) === normalizar(base.opciones[i]!.texto)) {
          return undefined;
        }
        const opciones = copiar(base).opciones;
        opciones[j]!.texto = nuevo;
        return negativo("exclusividad-opciones", n, base, { opciones },
          `opcion ${j + 1} reescrita con el texto de la opcion ${i + 1} (misma dimension ${base.dimensionDeclarada}) conservando solo su primera palabra`);
      },
    },
    "independencia-banco": {
      orden: porId,
      generar: (base, n, usados) => {
        const corto = perfiles.get(base.id)!.palabras <= PALABRAS_CORTO;
        for (const donante of porId) {
          if (donante.id === base.id || usados.has(donante.id) || (perfiles.get(donante.id)!.palabras <= PALABRAS_CORTO) !== corto) {
            continue;
          }
          // el y un son articulos de una silaba: el cambio no altera la legibilidad.
          let cambios = 0;
          const enunciado = donante.enunciado.replace(/(^|[^\p{L}])(el|un)(?=$|[^\p{L}])/giu, (_, previo: string, palabra: string) => {
            cambios++;
            const sustituto = palabra.toLowerCase() === "el" ? "un" : "el";
            return previo + (palabra[0] === palabra[0]!.toUpperCase() ? sustituto[0]!.toUpperCase() + sustituto.slice(1) : sustituto);
          });
          if (cambios === 0) {
            continue;
          }
          const candidato = negativo("independencia-banco", n, base, { enunciado },
            `enunciado copiado del item ${donante.id} cambiando solo articulos el/un (${cambios} sustitucion(es)); opciones del item ${base.id} sin cambios`);
          const v = verificar(candidato);
          if (v.objetivo && v.alteradas.length === 0) {
            usados.add(donante.id);
            return candidato;
          }
        }
        return undefined;
      },
    },
    "correspondencia-dimension": {
      orden: porId,
      generar: (base, n) => {
        const a = base.opciones.findIndex((o) => o.dimension === base.dimensionDeclarada);
        const b = base.opciones.findIndex((o) => o.dimension !== base.dimensionDeclarada);
        const opciones = copiar(base).opciones;
        const [da, db] = [opciones[a]!.dimension, opciones[b]!.dimension];
        opciones[a]!.dimension = db;
        opciones[b]!.dimension = da;
        return negativo("correspondencia-dimension", n, base, { opciones },
          `intercambiado el campo dimension de la opcion ${a + 1} (${da}) y la opcion ${b + 1} (${db}); textos sin cambios`);
      },
    },
    "composicion-dimensiones": {
      orden: porId,
      generar: (base, n, usados) => {
        const d = base.dimensionDeclarada;
        const k = base.opciones.map((o, i) => (o.dimension !== d ? i : -1)).filter((i) => i >= 0).pop()!;
        const quitada = base.opciones[k]!.dimension;
        const categoria = categoriaDeInicio(tokenizar(base.opciones[k]!.texto), parametrosR6);
        for (const donante of porId) {
          if (donante.id === base.id) {
            continue;
          }
          for (const [m, o] of donante.opciones.entries()) {
            const clave = `${donante.id}/${m}`;
            if (o.dimension !== d || usados.has(clave) || categoriaDeInicio(tokenizar(o.texto), parametrosR6) !== categoria) {
              continue;
            }
            const opciones = copiar(base).opciones;
            opciones[k] = { texto: o.texto, dimension: d };
            const otra = (["V", "A", "K"] as const).find((x) => x !== d && x !== quitada)!;
            const candidato = negativo("composicion-dimensiones", n, base, { opciones },
              `opcion ${k + 1} (${quitada}) sustituida por la opcion ${m + 1} (${d}) del item ${donante.id} y marcada ${d}: reparto ${d}:3 ${otra}:1 ${quitada}:0`);
            const v = verificar(candidato);
            if (v.objetivo && v.alteradas.length === 0) {
              usados.add(clave);
              return candidato;
            }
          }
        }
        return undefined;
      },
    },
  };

  // Se conserva el orden de campos del archivo: revisar va junto a manipulacion.
  function conRevision(n: Negativo, opciones: number[]): Negativo {
    const { enunciado, dimensionDeclarada, nivel, opciones: lista, ...cabecera } = n;
    return {
      ...cabecera,
      revisar: `marcadores sin verificar: la opcion ${opciones.join(", ")} tiene texto nuevo; comprobar que conserva marcadores de su dimension una vez cargado el catalogo`,
      enunciado,
      dimensionDeclarada,
      nivel,
      opciones: lista,
    };
  }

  function aceptable(candidato: Negativo | undefined): Verificacion | undefined {
    const v = candidato === undefined ? undefined : verificar(candidato);
    return v !== undefined && v.objetivo && v.alteradas.length === 0 ? v : undefined;
  }

  function reemplazar(existentes: readonly Negativo[], ids: readonly string[]): { resultado: Negativo[]; mensajes: string[] } {
    const resultado = [...existentes];
    const mensajes: string[] = [];
    for (const id of ids) {
      const posicion = resultado.findIndex((n) => n.id === id);
      if (posicion === -1) {
        throw new Error(`no existe el negativo ${id}`);
      }
      const anterior = resultado[posicion]!;
      const regla = anterior.reglasVioladas[0];
      const generador = generadores[regla];
      if (generador === undefined) {
        throw new Error(`${id}: la regla ${regla} no tiene generador automatico`);
      }
      const usadas = new Set(resultado.filter((n) => n.reglasVioladas[0] === regla).map((n) => n.itemOrigen));
      const numero = Number(id.slice(id.lastIndexOf("-") + 1));
      let sustituto: Negativo | undefined;
      for (const base of generador.orden) {
        if (usadas.has(base.id)) {
          continue;
        }
        const candidato = generador.generar(base, numero, new Set());
        if (aceptable(candidato) !== undefined) {
          sustituto = candidato;
          break;
        }
      }
      if (sustituto === undefined) {
        mensajes.push(`${id}: no hay otra base valida para ${regla}; se conserva`);
        continue;
      }
      resultado[posicion] = sustituto;
      mensajes.push(`${id}: sustituido (base ${anterior.itemOrigen} -> ${sustituto.itemOrigen})`);
    }
    return { resultado, mensajes };
  }

  function generarTodo(): ResultadoGeneracion {
    const construidos: Negativo[] = [];
    const resumen: string[] = [];
    let sinVerificarMarcadores = 0;
    for (const [regla, { orden, generar }] of Object.entries(generadores)) {
      const usados = new Set<string>();
      const aceptados: Negativo[] = [];
      let descartados = 0;
      for (const base of orden) {
        if (aceptados.length === POR_REGLA) {
          break;
        }
        const candidato = generar(base, aceptados.length + 1, usados);
        const v = aceptable(candidato);
        if (candidato === undefined || v === undefined) {
          descartados++;
          continue;
        }
        if (v.opcionesSinVerificar.length > 0) {
          sinVerificarMarcadores++;
          aceptados.push(conRevision(candidato, v.opcionesSinVerificar));
        } else {
          aceptados.push(candidato);
        }
      }
      construidos.push(...aceptados);
      resumen.push(`${regla}: ${aceptados.length} generados, ${descartados} bases descartadas por la verificacion`);
    }

    const plantilla: Negativo[] = [];
    const bases: Record<string, (a: ItemAprobado) => boolean> = {
      "vocabulario-nivel": () => true,
      // R2 no se evalua en enunciados cortos: la base debe superar el minimo de
      // palabras y estar dentro del rango, para que la manipulacion sea la que lo saque.
      "legibilidad-nivel": (a) =>
        !legibilidadCalibrada || (perfiles.get(a.id)!.alfabeticas >= minimoPalabrasR2 && !legibilidadFueraDeRango(perfiles.get(a.id)!)),
      "redaccion-positiva": (a) => perfiles.get(a.id)!.negaciones === 0,
      "homogeneidad-opciones": (a) => perfiles.get(a.id)!.homogeneidad === 1,
    };
    for (const [regla, admite] of Object.entries(bases)) {
      porId.filter(admite).slice(0, POR_REGLA).forEach((base, i) => {
        const entrada = negativo(regla, i + 1, base, {}, "");
        plantilla.push({ ...entrada, id: `np-${regla}-${String(i + 1).padStart(2, "0")}` });
      });
    }

    return { construidos, plantilla, resumen, sinVerificarMarcadores };
  }

  function verificarTodos(existentes: readonly Negativo[]): { correctos: number; fallos: string[] } {
    let correctos = 0;
    const fallos: string[] = [];
    for (const n of existentes) {
      const v = verificar(n);
      if (v.objetivo && v.alteradas.length === 0) {
        correctos++;
      } else {
        const motivos = [...(v.objetivo ? [] : [`no rompe ${n.reglasVioladas[0]}`]), ...v.alteradas.map((r) => `rompe tambien ${r}`)];
        fallos.push(`${n.id} (base ${n.itemOrigen}): ${motivos.join("; ")}`);
      }
    }
    return { correctos, fallos };
  }

  return { limites, conMarcadores: marcadores !== undefined, verificar, generarTodo, reemplazar, verificarTodos };
}
