import {
  IDS_COMPROBACION,
  medirLote,
  verificarBanco,
  verificarCatalogo,
  type Catalogo,
  type IdComprobacion,
  type IdRegla,
  type Medicion,
} from "../../src/nucleo/index.js";
import { etiquetaDe, type ItemEtiquetado } from "./conjuntos.js";
import { matrizVacia, registrar, type Matriz } from "./metricas.js";

export type NombreConjunto = "positivos" | "negativos-construidos" | "negativos-reales" | "lote-crudo";

export interface ItemMedido {
  readonly id: string;
  readonly origen?: string;
  readonly etiqueta?: IdComprobacion;
  readonly itemOrigen?: string;
  readonly mediciones: Readonly<Record<IdComprobacion, Medicion>>;
}

export interface ConjuntoEvaluado {
  readonly nombre: NombreConjunto;
  readonly ruta: string;
  readonly medidos: readonly ItemMedido[];
  // Solo positivos y negativos construidos tienen verdad de referencia por regla.
  readonly matrices?: Readonly<Record<IdComprobacion, Matriz>>;
  // Negativos construidos: falsos positivos de cada regla en los que el item base
  // tambien la dispara. Son violaciones heredadas del banco, no de la manipulacion.
  readonly heredados?: Readonly<Record<IdComprobacion, number>>;
}

export interface PuntoBarrido {
  readonly regla: IdRegla;
  readonly umbral: number;
  readonly omitido?: string;
  readonly matrices: Readonly<Partial<Record<NombreConjunto, Matriz>>>;
  readonly disparosCrudo?: number;
}

export interface PuntoBanco {
  readonly conjunto: NombreConjunto;
  readonly umbral: number;
  readonly suficiente: boolean;
  readonly alertas: readonly string[];
}

export interface EntradaEvaluacion {
  readonly catalogo: unknown;
  readonly aprobados: { readonly ruta: string; readonly items: readonly ItemEtiquetado[] };
  readonly construidos?: { readonly ruta: string; readonly items: readonly ItemEtiquetado[] };
  readonly reales?: { readonly ruta: string; readonly items: readonly ItemEtiquetado[] };
  readonly crudo?: { readonly ruta: string; readonly items: readonly ItemEtiquetado[] };
  readonly barridos: ReadonlyArray<{ readonly regla: IdRegla; readonly valores: readonly number[] }>;
  readonly umbralesBanco: readonly number[];
}

export interface ResultadoEvaluacion {
  readonly catalogo: Catalogo;
  readonly conjuntos: readonly ConjuntoEvaluado[];
  readonly barrido: readonly PuntoBarrido[];
  readonly banco: readonly PuntoBanco[];
}

// R3 y R4 son reglas de dos bandas (ADR-0026, ADR-0010): solo cuentan como disparo
// cuando son bloqueantes; la banda de tolerancia (palabras fuera del vocabulario,
// negacion simple) es una advertencia que se reporta aparte. Las demas reglas cuentan
// cualquier disparo, incluida homogeneidad-opciones, cuya severidad es advertencia.
export function disparaParaMetricas(regla: IdComprobacion, medicion: Medicion): boolean {
  return regla === "redaccion-positiva" || regla === "vocabulario-nivel"
    ? medicion.dispara && medicion.severidad === "bloqueante"
    : medicion.dispara;
}

export function rechazado(item: ItemMedido): boolean {
  return IDS_COMPROBACION.some((id) => item.mediciones[id].dispara && item.mediciones[id].severidad === "bloqueante");
}

function medir(entrada: { items: readonly ItemEtiquetado[]; banco?: readonly string[] }, catalogo: Catalogo, ruta: string) {
  const resultado = medirLote(entrada, catalogo);
  if (!resultado.ok) {
    const detalle = resultado.errores.slice(0, 10).map((e) => `  ${e.ruta}: ${e.mensaje}`).join("\n");
    throw new Error(`${ruta}: la entrada no cumple el contrato del motor:\n${detalle}`);
  }
  return resultado.valor;
}

function aMedido(item: ItemEtiquetado, indice: number, mediciones: Readonly<Record<IdComprobacion, Medicion>>, conEtiqueta: boolean): ItemMedido {
  return {
    id: item.id ?? `#${indice}`,
    ...(item.origen !== undefined && { origen: item.origen }),
    ...(conEtiqueta && { etiqueta: etiquetaDe(item) }),
    ...(conEtiqueta && item.itemOrigen !== undefined && { itemOrigen: item.itemOrigen }),
    mediciones,
  };
}

// Un conjunto evaluado como lote: cada item se compara con el banco y con los
// items anteriores del mismo archivo, como lo haria el servicio.
function medirComoLote(items: readonly ItemEtiquetado[], banco: readonly string[], catalogo: Catalogo, ruta: string): ItemMedido[] {
  return medir({ items, banco }, catalogo, ruta).map((m, i) => aMedido(items[i]!, i, m.mediciones, false));
}

// Cada negativo construido se evalua por separado con el banco de aprobados
// menos su item de origen: comparten enunciado con el y un mismo item base se
// repite entre reglas, asi que evaluarlos como lote haria disparar R8 en casi todos.
function medirPorSeparado(
  items: readonly ItemEtiquetado[],
  aprobados: readonly ItemEtiquetado[],
  catalogo: Catalogo,
  ruta: string,
): ItemMedido[] {
  return items.map((item, i) => {
    const banco = aprobados.filter((a) => a.id !== item.itemOrigen).map((a) => a.enunciado);
    const [medido] = medir({ items: [item], banco }, catalogo, `${ruta} (${item.id ?? i})`);
    return aMedido(item, i, medido!.mediciones, true);
  });
}

export function matricesPorRegla(
  medidos: readonly ItemMedido[],
  esperado: (item: ItemMedido, regla: IdComprobacion) => boolean,
  reglas: readonly IdComprobacion[] = IDS_COMPROBACION,
): Record<IdComprobacion, Matriz> {
  const matrices = Object.fromEntries(reglas.map((id) => [id, matrizVacia()])) as Record<IdComprobacion, Matriz>;
  for (const item of medidos) {
    for (const regla of reglas) {
      // Una medicion no evaluada no es un "no dispara": se excluye de la matriz.
      if (item.mediciones[regla].evaluada !== false) {
        registrar(matrices[regla], esperado(item, regla), disparaParaMetricas(regla, item.mediciones[regla]));
      }
    }
  }
  return matrices;
}

export function falsosPositivosHeredados(
  construidos: readonly ItemMedido[],
  basesPorId: ReadonlyMap<string, ItemMedido>,
): Record<IdComprobacion, number> {
  const conteo = Object.fromEntries(IDS_COMPROBACION.map((id) => [id, 0])) as Record<IdComprobacion, number>;
  for (const item of construidos) {
    const base = item.itemOrigen === undefined ? undefined : basesPorId.get(item.itemOrigen);
    for (const regla of IDS_COMPROBACION) {
      if (item.etiqueta !== regla && disparaParaMetricas(regla, item.mediciones[regla]) && base !== undefined && disparaParaMetricas(regla, base.mediciones[regla])) {
        conteo[regla]++;
      }
    }
  }
  return conteo;
}

const ningunaDebeDisparar = () => false;
const soloLaEtiquetada = (item: ItemMedido, regla: IdComprobacion) => item.etiqueta === regla;

function verificado(crudo: unknown, contexto: string): Catalogo | string {
  const verificacion = verificarCatalogo(crudo);
  if (verificacion.valido && verificacion.catalogo !== undefined) {
    return verificacion.catalogo;
  }
  const errores = verificacion.hallazgos.filter((h) => h.severidad === "error");
  return `${contexto}: ${errores.map((h) => `${h.ruta} ${h.detalle}`).join("; ")}`;
}

function copiar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

export function evaluar(entrada: EntradaEvaluacion): ResultadoEvaluacion {
  const catalogo = verificado(entrada.catalogo, "el catalogo de evaluacion no supera la verificacion");
  if (typeof catalogo === "string") {
    throw new Error(catalogo);
  }
  const aprobados = entrada.aprobados.items;
  const enunciadosAprobados = aprobados.map((a) => a.enunciado);

  const evaluarConjuntos = (cat: Catalogo) => {
    const positivos = medirComoLote(aprobados, [], cat, entrada.aprobados.ruta);
    const construidos =
      entrada.construidos === undefined ? undefined : medirPorSeparado(entrada.construidos.items, aprobados, cat, entrada.construidos.ruta);
    const crudo = entrada.crudo === undefined ? undefined : medirComoLote(entrada.crudo.items, enunciadosAprobados, cat, entrada.crudo.ruta);
    return { positivos, construidos, crudo };
  };

  const base = evaluarConjuntos(catalogo);
  const conjuntos: ConjuntoEvaluado[] = [
    {
      nombre: "positivos",
      ruta: entrada.aprobados.ruta,
      medidos: base.positivos,
      matrices: matricesPorRegla(base.positivos, ningunaDebeDisparar),
    },
  ];
  if (entrada.construidos !== undefined && base.construidos !== undefined) {
    const positivosPorId = new Map(base.positivos.map((p) => [p.id, p]));
    conjuntos.push({
      nombre: "negativos-construidos",
      ruta: entrada.construidos.ruta,
      medidos: base.construidos,
      matrices: matricesPorRegla(base.construidos, soloLaEtiquetada),
      heredados: falsosPositivosHeredados(base.construidos, positivosPorId),
    });
  }
  if (entrada.reales !== undefined) {
    conjuntos.push({
      nombre: "negativos-reales",
      ruta: entrada.reales.ruta,
      medidos: medirComoLote(entrada.reales.items, enunciadosAprobados, catalogo, entrada.reales.ruta),
    });
  }
  if (entrada.crudo !== undefined && base.crudo !== undefined) {
    conjuntos.push({ nombre: "lote-crudo", ruta: entrada.crudo.ruta, medidos: base.crudo });
  }

  // El barrido reevalua con una copia verificada del catalogo en la que solo
  // cambia el umbral de la regla barrida: la comparacion sigue dentro de la regla.
  const barrido: PuntoBarrido[] = [];
  for (const { regla, valores } of entrada.barridos) {
    for (const umbral of valores) {
      const crudo = copiar(entrada.catalogo) as { reglas: Array<{ id: string; umbral?: number }> };
      const destino = crudo.reglas.find((r) => r.id === regla);
      if (destino === undefined) {
        throw new Error(`el catalogo no tiene la regla ${regla}`);
      }
      destino.umbral = umbral;
      const modificado = verificado(crudo, "umbral no admitido por el verificador");
      if (typeof modificado === "string") {
        barrido.push({ regla, umbral, omitido: modificado, matrices: {} });
        continue;
      }
      const medidos = evaluarConjuntos(modificado);
      barrido.push({
        regla,
        umbral,
        matrices: {
          positivos: matricesPorRegla(medidos.positivos, ningunaDebeDisparar, [regla])[regla],
          ...(medidos.construidos !== undefined && {
            "negativos-construidos": matricesPorRegla(medidos.construidos, soloLaEtiquetada, [regla])[regla],
          }),
        },
        ...(medidos.crudo !== undefined && {
          disparosCrudo: medidos.crudo.filter((m) => disparaParaMetricas(regla, m.mediciones[regla])).length,
        }),
      });
    }
  }

  // La verificacion de banco no tiene etiquetas: el barrido es descriptivo.
  const banco: PuntoBanco[] = [];
  const bancos: Array<[NombreConjunto, readonly ItemEtiquetado[]]> = [["positivos", aprobados]];
  if (entrada.crudo !== undefined) {
    bancos.push(["lote-crudo", entrada.crudo.items]);
  }
  for (const umbral of entrada.umbralesBanco) {
    const crudo = copiar(entrada.catalogo) as { banco: Array<{ umbral?: number }> };
    crudo.banco[0]!.umbral = umbral;
    const modificado = verificado(crudo, "umbral de banco no admitido");
    if (typeof modificado === "string") {
      continue;
    }
    for (const [nombre, items] of bancos) {
      const resultado = verificarBanco({ items }, modificado);
      if (!resultado.ok) {
        throw new Error(`${nombre}: la entrada no cumple el contrato de la verificacion de banco`);
      }
      banco.push({
        conjunto: nombre,
        umbral,
        suficiente: resultado.valor.suficiente,
        alertas: resultado.valor.alertas.map((a) => `${a.dimension}@${a.posicion} (${a.proporcion})`),
      });
    }
  }

  return { catalogo, conjuntos, barrido, banco };
}
