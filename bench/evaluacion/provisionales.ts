import { IDS_REGLAS } from "../../src/nucleo/index.js";

// Umbrales que el catalogo por defecto deja en PENDIENTE hasta el barrido. Para
// evaluar hace falta un valor en cada uno; se exige explicito y se registra en el
// informe. Las metricas por regla del barrido no dependen de ellos: cada regla
// solo lee su propio umbral.
export const CLAVES_PROVISIONALES = ["R5", "R6", "R7", "R8", "banco-umbral", "banco-minimo"] as const;
export type ClaveProvisional = (typeof CLAVES_PROVISIONALES)[number];

type CatalogoCrudo = {
  reglas: Array<{ id: string; umbral?: unknown }>;
  banco: Array<{ umbral?: unknown; parametros?: { minimoItems?: unknown } }>;
};

function acceso(catalogo: CatalogoCrudo, clave: ClaveProvisional): { leer(): unknown; escribir(v: number): void } {
  if (clave === "banco-umbral") {
    return { leer: () => catalogo.banco[0]?.umbral, escribir: (v) => (catalogo.banco[0]!.umbral = v) };
  }
  if (clave === "banco-minimo") {
    return {
      leer: () => catalogo.banco[0]?.parametros?.minimoItems,
      escribir: (v) => (catalogo.banco[0]!.parametros!.minimoItems = v),
    };
  }
  const id = IDS_REGLAS[Number(clave.slice(1)) - 1];
  const regla = catalogo.reglas.find((r) => r.id === id);
  return { leer: () => regla?.umbral, escribir: (v) => (regla!.umbral = v) };
}

export function interpretarProvisional(texto: string): [ClaveProvisional, number] {
  const coincidencia = /^([^=]+)=(.+)$/.exec(texto.trim());
  const clave = CLAVES_PROVISIONALES.find((c) => c.toLowerCase() === coincidencia?.[1]?.trim().toLowerCase());
  const valor = Number(coincidencia?.[2]);
  if (coincidencia === null || clave === undefined || !Number.isFinite(valor)) {
    throw new Error(`provisional mal formado "${texto}": se esperaba ${CLAVES_PROVISIONALES.join(", ")}=numero`);
  }
  return [clave, valor];
}

// Devuelve una copia del catalogo con los provisionales aplicados y la lista de
// los que se usaron; falla si queda algun PENDIENTE sin valor.
export function aplicarProvisionales(
  catalogo: unknown,
  provisionales: ReadonlyMap<ClaveProvisional, number>,
): { catalogo: unknown; usados: Array<[ClaveProvisional, number]> } {
  const copia = JSON.parse(JSON.stringify(catalogo)) as CatalogoCrudo;
  const usados: Array<[ClaveProvisional, number]> = [];
  const faltan: ClaveProvisional[] = [];
  for (const clave of CLAVES_PROVISIONALES) {
    const campo = acceso(copia, clave);
    if (campo.leer() !== "PENDIENTE") {
      continue;
    }
    const valor = provisionales.get(clave);
    if (valor === undefined) {
      faltan.push(clave);
    } else {
      campo.escribir(valor);
      usados.push([clave, valor]);
    }
  }
  if (faltan.length > 0) {
    throw new Error(
      `el catalogo tiene umbrales PENDIENTE sin valor provisional: ${faltan.join(", ")}. Indicalos con --provisional ${faltan.map((c) => `${c}=<valor>`).join(" --provisional ")}`,
    );
  }
  return { catalogo: copia, usados };
}
