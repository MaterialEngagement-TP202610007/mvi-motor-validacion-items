import { validarEntradaLote, type EntradaLote } from "./entrada.js";
import { crearContexto, prepararItem, REGLAS, type Comparable, type Medicion } from "./reglas/index.js";
import { tokenizar } from "./texto.js";
import {
  IDS_COMPROBACION,
  type Catalogo,
  type ConteoViolaciones,
  type IdComprobacion,
  type Nivel,
  type ResultadoItem,
  type ResumenLote,
  type Violacion,
} from "./tipos.js";
import type { AvisoCampo, ErrorCampo } from "./validacion.js";

export interface MedicionesItem {
  readonly indice: number;
  readonly id?: string;
  readonly mediciones: Readonly<Record<IdComprobacion, Medicion>>;
}

export interface ResultadoLote {
  readonly resultados: readonly ResultadoItem[];
  readonly resumen: ResumenLote;
}

export type Resultado<T> =
  | { readonly ok: true; readonly valor: T; readonly avisos: readonly AvisoCampo[] }
  | { readonly ok: false; readonly errores: readonly ErrorCampo[] };

export function medirLote(valor: unknown, catalogo: Catalogo): Resultado<readonly MedicionesItem[]> {
  const entrada = validarEntradaLote(valor, catalogo);
  if (!entrada.ok) {
    return entrada;
  }
  return { ok: true, valor: medirEntrada(entrada.entrada, catalogo), avisos: entrada.avisos };
}

export function validarLote(valor: unknown, catalogo: Catalogo): Resultado<ResultadoLote> {
  const medido = medirLote(valor, catalogo);
  if (!medido.ok) {
    return medido;
  }
  const resultados = medido.valor.map(aResultado);
  return { ok: true, valor: { resultados, resumen: resumir(resultados) }, avisos: medido.avisos };
}

// Cada item se compara con el banco completo y solo con los items anteriores del
// lote: de dos items casi identicos se rechaza el segundo y sobrevive el primero.
function medirEntrada(entrada: EntradaLote, catalogo: Catalogo): MedicionesItem[] {
  const niveles = new Map<number, Nivel>(catalogo.niveles.map((nivel) => [nivel.nivel, nivel]));
  const comparables: Comparable[] = entrada.banco.map((enunciado, k) => ({
    origen: `banco[${k}]`,
    tokens: tokenizar(enunciado),
  }));
  return entrada.items.map((item, indice) => {
    const nivel = niveles.get(item.nivel);
    if (nivel === undefined) {
      throw new Error(`motor: el nivel ${item.nivel} paso la validacion de entrada sin estar en el catalogo`);
    }
    const preparado = prepararItem(item);
    const contexto = crearContexto(catalogo, nivel, comparables);
    const mediciones = Object.fromEntries(
      REGLAS.map((regla) => [regla.id, regla.medir(preparado, contexto)]),
    ) as Record<IdComprobacion, Medicion>;
    comparables.push({ origen: `lote[${indice}]`, tokens: preparado.tokensEnunciado });
    return { indice, ...(item.id !== undefined && { id: item.id }), mediciones };
  });
}

function aResultado(medido: MedicionesItem): ResultadoItem {
  const violaciones: Violacion[] = IDS_COMPROBACION.flatMap((reglaId) => {
    const medicion = medido.mediciones[reglaId];
    if (!medicion.dispara) {
      return [];
    }
    const { mensaje, valorMedido, umbral, severidad } = medicion;
    return [{ reglaId, mensaje, valorMedido, umbral, severidad }];
  });
  return {
    ...(medido.id !== undefined && { id: medido.id }),
    indice: medido.indice,
    aprobado: !violaciones.some((violacion) => violacion.severidad === "bloqueante"),
    violaciones,
  };
}

function resumir(resultados: readonly ResultadoItem[]): ResumenLote {
  const porRegla = Object.fromEntries(
    IDS_COMPROBACION.map((id) => [id, { bloqueantes: 0, advertencias: 0 }]),
  ) as Record<IdComprobacion, { bloqueantes: number; advertencias: number }>;
  for (const resultado of resultados) {
    for (const violacion of resultado.violaciones) {
      const conteo = porRegla[violacion.reglaId];
      if (violacion.severidad === "bloqueante") {
        conteo.bloqueantes++;
      } else {
        conteo.advertencias++;
      }
    }
  }
  const aprobados = resultados.filter((resultado) => resultado.aprobado).length;
  return {
    total: resultados.length,
    aprobados,
    rechazados: resultados.length - aprobados,
    porRegla: porRegla as Readonly<Record<IdComprobacion, ConteoViolaciones>>,
  };
}
