import { IDS_COMPROBACION, type IdComprobacion } from "../../src/nucleo/index.js";

// Item con las etiquetas de evaluacion. El contrato del item lo valida el motor;
// aqui solo se comprueban los campos de etiqueta.
export interface ItemEtiquetado {
  readonly id?: string;
  readonly enunciado: string;
  readonly dimensionDeclarada: string;
  readonly nivel: number;
  readonly opciones: ReadonlyArray<{ readonly texto: string; readonly dimension: string }>;
  readonly reglasVioladas?: readonly string[];
  readonly itemOrigen?: string;
  readonly manipulacion?: string;
  readonly origen?: string;
}

export function comoLista(valor: unknown, ruta: string): ItemEtiquetado[] {
  if (!Array.isArray(valor) || !valor.every((x) => typeof x === "object" && x !== null && !Array.isArray(x))) {
    throw new Error(`${ruta}: se esperaba una lista de items`);
  }
  return valor as ItemEtiquetado[];
}

export function etiquetaDe(item: ItemEtiquetado): IdComprobacion {
  return item.reglasVioladas![0] as IdComprobacion;
}

// Cada negativo construido debe violar exactamente una regla conocida y venir de
// un item aprobado, porque se evalua con el banco de aprobados menos su origen.
export function validarEtiquetas(lista: readonly ItemEtiquetado[], idsAprobados: ReadonlySet<string>): string[] {
  const errores: string[] = [];
  const vistos = new Set<string>();
  lista.forEach((item, i) => {
    const nombre = typeof item.id === "string" ? item.id : `[${i}]`;
    if (typeof item.id !== "string" || item.id.trim() === "") {
      errores.push(`${nombre}: falta el id`);
    } else if (vistos.has(item.id)) {
      errores.push(`${nombre}: id repetido`);
    } else {
      vistos.add(item.id);
    }
    const reglas = item.reglasVioladas;
    if (!Array.isArray(reglas) || reglas.length !== 1) {
      errores.push(`${nombre}: reglasVioladas debe tener exactamente una regla`);
    } else if (!IDS_COMPROBACION.some((id) => id === reglas[0])) {
      errores.push(`${nombre}: regla desconocida "${String(reglas[0])}"`);
    }
    if (typeof item.itemOrigen !== "string" || !idsAprobados.has(item.itemOrigen)) {
      errores.push(`${nombre}: itemOrigen "${String(item.itemOrigen)}" no es un item aprobado`);
    }
  });
  return errores;
}

function contenido(item: ItemEtiquetado): string {
  return JSON.stringify({ enunciado: item.enunciado, dimensionDeclarada: item.dimensionDeclarada, opciones: item.opciones });
}

// Una entrada de la plantilla esta sin editar si no describe su manipulacion o
// si su texto es identico al del item base.
export function entradasSinEditar(
  plantilla: readonly ItemEtiquetado[],
  aprobados: ReadonlyMap<string, ItemEtiquetado>,
): string[] {
  return plantilla
    .filter((entrada) => {
      const base = entrada.itemOrigen === undefined ? undefined : aprobados.get(entrada.itemOrigen);
      const sinDescribir = typeof entrada.manipulacion !== "string" || entrada.manipulacion.trim() === "";
      return sinDescribir || (base !== undefined && contenido(base) === contenido(entrada));
    })
    .map((entrada, i) => entrada.id ?? `[${i}]`);
}
