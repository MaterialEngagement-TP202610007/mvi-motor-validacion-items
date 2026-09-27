import { IDS_COMPROBACION, type IdComprobacion } from "../../src/nucleo/index.js";
import { aCsv, type Celda } from "./csv.js";
import { resumir } from "./estadistica.js";
import { disparaParaMetricas, rechazado, type ConjuntoEvaluado, type ItemMedido, type ResultadoEvaluacion } from "./evaluador.js";
import { calcular, formatear, type Matriz } from "./metricas.js";

export interface ContextoInforme {
  readonly fecha: string;
  readonly rutaCatalogo: string;
  readonly plantilla: "incluida" | "excluida" | "ausente";
  readonly rutaPlantilla?: string;
  readonly ausentes: readonly string[];
  readonly provisionales: ReadonlyArray<readonly [string, number]>;
}

export interface Informe {
  readonly texto: string;
  readonly archivos: Readonly<Record<string, string>>;
}

function tabla(filas: ReadonlyArray<readonly string[]>): string {
  const anchos = filas[0]!.map((_, c) => Math.max(...filas.map((f) => (f[c] ?? "").length)));
  return filas.map((f) => f.map((celda, c) => (c === 0 ? celda.padEnd(anchos[c]!) : celda.padStart(anchos[c]!))).join("  ")).join("\n");
}

function filaMetricas(matriz: Matriz): string[] {
  const m = calcular(matriz);
  return [
    String(matriz.vp), String(matriz.fp), String(matriz.vn), String(matriz.fn),
    formatear(m.precision), formatear(m.recall), formatear(m.f1), formatear(m.tasaFalsosPositivos),
  ];
}

const numero = (x: number) => String(Number(x.toFixed(4)));
const valorNumerico = (item: ItemMedido, regla: IdComprobacion) => {
  const v = item.mediciones[regla].valorMedido;
  return typeof v === "number" ? v : undefined;
};

const NOTAS_METODO = [
  "Metodo:",
  "- positivos: se evaluan como un lote en el orden del archivo, sin banco externo; independencia-banco compara cada item con los anteriores. Verdad de referencia: ninguna regla debe disparar.",
  "- negativos-construidos: cada item se evalua por separado, con el banco formado por los aprobados menos su itemOrigen. Comparten enunciado con su item de origen y un mismo item base se repite entre reglas, asi que evaluarlos como lote haria disparar independencia-banco en casi todos. Verdad de referencia: solo dispara la regla de reglasVioladas.",
  "- lote-crudo: se evalua como un lote con el banco de aprobados, como lo haria el servicio. Sin etiquetas: solo se describe.",
  "- Una regla que no puede evaluarse sobre un item (legibilidad-nivel con menos palabras que minimoPalabras; composicion-dimensiones con otro numero de opciones) se excluye de la matriz de esa regla: no cuenta como \"no dispara\". Cada conjunto indica cuantos items quedaron fuera.",
  "- FP heredados (negativos construidos): falsos positivos de una regla que tambien dispara en el item base del negativo. La violacion estaba en el banco aprobado antes de la manipulacion, asi que no mide un error de la regla sobre el defecto construido; la precision de cada regla debe leerse junto a esta columna.",
  "- negativos-reales: conjunto anecdotico, sin metricas; se listan sus disparos.",
  "- redaccion-positiva cuenta como disparo solo cuando es bloqueante (doble negacion); la negacion simple se reporta aparte como advertencia. homogeneidad-opciones cuenta cualquier disparo aunque su severidad sea advertencia.",
  "- Cada regla compara contra el umbral el valor redondeado que reporta (4 decimales; 2 en legibilidad-nivel): el redondeo decide de que lado cae un valor en el borde.",
  "- Los negativos de longitud-enunciado se construyeron por repeticion controlada del enunciado para aislar la regla sin alterar vocabulario ni legibilidad: miden la deteccion de longitud excesiva, no el realismo del defecto.",
  "- n/d: la metrica no esta definida porque su denominador es cero (por ejemplo, precision y recall en un conjunto sin positivos).",
];

export function componerInforme(resultado: ResultadoEvaluacion, contexto: ContextoInforme): Informe {
  const lineas: string[] = [];
  const archivos: Record<string, string> = {};
  const conjuntos = resultado.conjuntos;
  const buscar = (nombre: string) => conjuntos.find((c) => c.nombre === nombre);

  lineas.push(`Evaluacion del motor de validacion de items (${contexto.fecha})`);
  lineas.push(`Catalogo: ${contexto.rutaCatalogo} (version ${resultado.catalogo.version})`);
  for (const c of conjuntos) {
    lineas.push(`Conjunto ${c.nombre}: ${c.ruta} (${c.medidos.length} items)`);
  }
  if (contexto.plantilla === "incluida") {
    lineas.push(`Plantilla editada a mano incluida en negativos-construidos: ${contexto.rutaPlantilla}`);
  } else if (contexto.plantilla === "excluida") {
    lineas.push("Plantilla excluida (--sin-plantilla): las reglas vocabulario-nivel, legibilidad-nivel, redaccion-positiva y homogeneidad-opciones no tienen negativos construidos en esta evaluacion.");
  }
  for (const ausente of contexto.ausentes) {
    lineas.push(`Conjunto no evaluado: ${ausente}`);
  }
  if (contexto.provisionales.length > 0) {
    lineas.push(
      `Umbrales provisionales (el catalogo los tiene PENDIENTE): ${contexto.provisionales.map(([c, v]) => `${c} = ${v}`).join(", ")}. Afectan a las tasas por item y a las filas de esas reglas en las tablas por conjunto; no al barrido, donde cada regla solo depende de su propio umbral.`,
    );
  }
  lineas.push("", ...NOTAS_METODO);

  const filasCsvMetricas: Celda[][] = [];
  const encabezado = ["regla", "VP", "FP", "VN", "FN", "precision", "recall", "F1", "tasa FP"];
  for (const c of conjuntos) {
    lineas.push("", `== ${c.nombre} ==`);
    const rechazados = c.medidos.filter(rechazado).length;
    const etiqueta = c.nombre === "positivos" ? "rechazo indebido" : c.nombre === "lote-crudo" ? "rechazo" : "deteccion";
    lineas.push(`Items rechazados: ${rechazados} de ${c.medidos.length} (tasa de ${etiqueta}: ${formatear(c.medidos.length === 0 ? null : rechazados / c.medidos.length)})`);
    // Con pocos items una tasa cambia mucho con un solo item; se avisa por debajo de 30.
    if (c.nombre === "lote-crudo" && c.medidos.length < 30) {
      lineas.push(`n = ${c.medidos.length}: las tasas de disparo de este conjunto son orientativas.`);
    }
    const noEvaluados = IDS_COMPROBACION.map((r) => [r, c.medidos.filter((m) => m.mediciones[r].evaluada === false).length] as const).filter(([, n]) => n > 0);
    if (noEvaluados.length > 0) {
      lineas.push(`No evaluados, excluidos de la matriz de su regla: ${noEvaluados.map(([r, n]) => `${r} ${n}`).join(", ")}`);
    }
    if (c.matrices !== undefined) {
      const heredados = c.heredados;
      const filas: string[][] = [heredados === undefined ? encabezado : [...encabezado, "FP heredados"]];
      for (const regla of IDS_COMPROBACION.filter((r) => r !== "longitud-enunciado")) {
        filas.push([regla, ...filaMetricas(c.matrices[regla]), ...(heredados === undefined ? [] : [String(heredados[regla])])]);
      }
      lineas.push("Por regla (longitud-enunciado se reporta aparte):", tabla(filas));
      if (heredados !== undefined) {
        lineas.push("FP heredados: falsos positivos en los que el item base tambien dispara esa regla; la violacion viene del banco, no de la manipulacion.");
      }
      for (const regla of IDS_COMPROBACION) {
        const m = c.matrices[regla];
        const k = calcular(m);
        filasCsvMetricas.push([c.nombre, regla, m.vp, m.fp, m.vn, m.fn, k.precision, k.recall, k.f1, k.tasaFalsosPositivos, k.n, c.heredados?.[regla] ?? null]);
      }
    } else {
      const disparos = IDS_COMPROBACION.map((regla) => [regla, String(c.medidos.filter((m) => disparaParaMetricas(regla, m.mediciones[regla])).length)]);
      lineas.push("Items en que dispara cada regla (sin etiquetas, sin metricas):", tabla([["regla", "disparos"], ...disparos]));
    }
    if (c.nombre === "negativos-reales") {
      for (const m of c.medidos) {
        const disparadas = IDS_COMPROBACION.filter((r) => m.mediciones[r].dispara);
        lineas.push(`  ${m.id}: ${disparadas.length === 0 ? "ninguna regla dispara" : disparadas.join(", ")}`);
      }
    }
  }
  archivos["metricas-por-regla.csv"] = aCsv(
    ["conjunto", "regla", "vp", "fp", "vn", "fn", "precision", "recall", "f1", "tasa_fp", "n", "fp_heredados"],
    filasCsvMetricas,
  );

  lineas.push("", "== longitud-enunciado (R1), reportada aparte ==");
  lineas.push("La mezcla de formatos de enunciado en el banco (enunciados cortos y enunciados largos con escenario) es un hallazgo sobre el banco, no un fallo de la regla: R1 mide el total de palabras del enunciado.");
  const filasR1: Celda[][] = [];
  for (const c of conjuntos.filter((x) => x.nombre !== "negativos-reales")) {
    const palabras = c.medidos.map((m) => valorNumerico(m, "longitud-enunciado") ?? 0);
    if (palabras.length === 0) {
      continue;
    }
    const r = resumir(palabras);
    const disparos = c.medidos.filter((m) => disparaParaMetricas("longitud-enunciado", m.mediciones["longitud-enunciado"])).length;
    lineas.push(`${c.nombre}: palabras min ${r.min}, Q1 ${numero(r.q1)}, mediana ${numero(r.mediana)}, Q3 ${numero(r.q3)}, max ${r.max}; R1 dispara en ${disparos} de ${palabras.length}`);
    if (c.matrices !== undefined) {
      const heredadosR1 = c.heredados === undefined ? [] : [String(c.heredados["longitud-enunciado"])];
      lineas.push(tabla([["", "VP", "FP", "VN", "FN", "precision", "recall", "F1", "tasa FP", ...(c.heredados === undefined ? [] : ["FP heredados"])], ["R1", ...filaMetricas(c.matrices["longitud-enunciado"]), ...heredadosR1]]));
    }
    const tramos = new Map<number, number>();
    for (const p of palabras) {
      tramos.set(Math.floor((p - 1) / 10), (tramos.get(Math.floor((p - 1) / 10)) ?? 0) + 1);
    }
    for (const t of [...tramos.keys()].sort((a, b) => a - b)) {
      lineas.push(`  ${String(t * 10 + 1).padStart(3)}-${String(t * 10 + 10).padEnd(3)} palabras: ${"#".repeat(tramos.get(t)!)} ${tramos.get(t)}`);
    }
    const origenes = [...new Set(c.medidos.map((m) => m.origen).filter((o): o is string => o !== undefined))];
    for (const origen of origenes) {
      const grupo = c.medidos.filter((m) => m.origen === origen);
      const g = resumir(grupo.map((m) => valorNumerico(m, "longitud-enunciado") ?? 0));
      const d = grupo.filter((m) => disparaParaMetricas("longitud-enunciado", m.mediciones["longitud-enunciado"])).length;
      lineas.push(`  origen ${origen}: ${grupo.length} items, palabras ${g.min}-${g.max} (mediana ${numero(g.mediana)}), R1 dispara en ${d}`);
    }
    for (const m of c.medidos) {
      filasR1.push([c.nombre, m.id, m.origen ?? null, valorNumerico(m, "longitud-enunciado") ?? null, disparaParaMetricas("longitud-enunciado", m.mediciones["longitud-enunciado"])]);
    }
  }
  archivos["r1.csv"] = aCsv(["conjunto", "id", "origen", "palabras", "dispara"], filasR1);

  const filasAdvertencias: Celda[][] = [];
  lineas.push("", "== Advertencias ==");
  for (const c of conjuntos) {
    const negacionSimple = c.medidos.filter((m) => m.mediciones["redaccion-positiva"].dispara && m.mediciones["redaccion-positiva"].severidad === "advertencia");
    lineas.push(`${c.nombre}: negacion simple (redaccion-positiva, no cuenta como disparo) en ${negacionSimple.length} item(s)${negacionSimple.length > 0 ? `: ${negacionSimple.map((m) => m.id).join(", ")}` : ""}`);
    for (const m of c.medidos) {
      for (const regla of IDS_COMPROBACION) {
        const med = m.mediciones[regla];
        if (med.dispara && med.severidad === "advertencia") {
          filasAdvertencias.push([c.nombre, m.id, regla, med.valorMedido, med.umbral, med.mensaje]);
        }
      }
    }
  }
  archivos["advertencias.csv"] = aCsv(["conjunto", "id", "regla", "valor_medido", "umbral", "mensaje"], filasAdvertencias);

  const filasBarrido: Celda[][] = [];
  if (resultado.barrido.length > 0) {
    lineas.push("", "== Barrido de umbrales ==");
    lineas.push("Cada valor se evalua con una copia del catalogo en la que solo cambia el umbral de la regla barrida. El valor elegido lo decide el autor; el informe marca el de mayor F1 en negativos-construidos.");
    lineas.push("Limitacion: un F1 de 1 en un rango amplio de umbrales para longitud-opciones, exclusividad-opciones e independencia-banco refleja como se construyeron los negativos, por encima del maximo observado en los aprobados, y no el rendimiento del motor ante defectos reales. Es una limitacion del conjunto adversarial, no un resultado.");
    const reglas = [...new Set(resultado.barrido.map((p) => p.regla))];
    for (const regla of reglas) {
      const puntos = resultado.barrido.filter((p) => p.regla === regla);
      lineas.push("", `${regla}:`);
      const filas: string[][] = [["umbral", "VP", "FP", "VN", "FN", "precision", "recall", "F1", "FP positivos", "tasa FP positivos", "disparos crudo"]];
      for (const p of puntos) {
        if (p.omitido !== undefined) {
          filas.push([numero(p.umbral), "omitido: " + p.omitido]);
          continue;
        }
        const nc = p.matrices["negativos-construidos"];
        const pos = p.matrices.positivos!;
        filas.push([
          numero(p.umbral),
          ...(nc === undefined ? ["-", "-", "-", "-", "-", "-", "-"] : filaMetricas(nc).slice(0, 7)),
          String(pos.fp),
          formatear(calcular(pos).tasaFalsosPositivos),
          p.disparosCrudo === undefined ? "-" : String(p.disparosCrudo),
        ]);
        for (const [conjunto, matriz] of Object.entries(p.matrices)) {
          const k = calcular(matriz);
          filasBarrido.push([regla, p.umbral, conjunto, matriz.vp, matriz.fp, matriz.vn, matriz.fn, k.precision, k.recall, k.f1, k.tasaFalsosPositivos]);
        }
      }
      lineas.push(tabla(filas.map((f) => (f.length === 2 ? [f[0]!, f[1]!, ...Array(filas[0]!.length - 2).fill("")] : f))));
      const candidatos = puntos.filter((p) => p.omitido === undefined && p.matrices["negativos-construidos"] !== undefined);
      const conF1 = candidatos
        .map((p) => ({ p, f1: calcular(p.matrices["negativos-construidos"]!).f1, fpr: calcular(p.matrices.positivos!).tasaFalsosPositivos ?? 0 }))
        .filter((x): x is { p: (typeof candidatos)[number]; f1: number; fpr: number } => x.f1 !== null);
      if (conF1.length > 0) {
        conF1.sort((a, b) => b.f1 - a.f1 || a.fpr - b.fpr || a.p.umbral - b.p.umbral);
        const mejor = conF1[0]!;
        lineas.push(`Mayor F1 en negativos-construidos: umbral ${numero(mejor.p.umbral)} (F1 ${formatear(mejor.f1)}); tasa de falsos positivos en positivos con ese umbral: ${formatear(mejor.fpr)}`);
      }
    }
  }
  archivos["barrido.csv"] = aCsv(
    ["regla", "umbral", "conjunto", "vp", "fp", "vn", "fn", "precision", "recall", "f1", "tasa_fp"],
    filasBarrido,
  );

  if (resultado.banco.length > 0) {
    lineas.push("", "== Verificacion de banco (descriptiva, sin etiquetas) ==");
    for (const nombre of [...new Set(resultado.banco.map((b) => b.conjunto))]) {
      lineas.push(`${nombre}:`);
      for (const b of resultado.banco.filter((x) => x.conjunto === nombre)) {
        lineas.push(`  umbral ${numero(b.umbral)}: ${b.suficiente ? `${b.alertas.length} alerta(s)${b.alertas.length > 0 ? ` ${b.alertas.join(", ")}` : ""}` : "banco por debajo de minimoItems, sin alertas"}`);
      }
    }
  }
  archivos["banco.csv"] = aCsv(
    ["conjunto", "umbral", "suficiente", "alertas"],
    resultado.banco.map((b) => [b.conjunto, b.umbral, b.suficiente, b.alertas.join("; ")]),
  );

  const filasDistribucion: Celda[][] = [];
  for (const c of conjuntos) {
    for (const regla of IDS_COMPROBACION) {
      const valores = c.medidos.map((m) => valorNumerico(m, regla)).filter((v): v is number => v !== undefined);
      if (valores.length > 0) {
        const r = resumir(valores);
        filasDistribucion.push([c.nombre, regla, r.n, r.min, r.q1, r.mediana, r.q3, r.max, r.media]);
      }
    }
  }
  archivos["distribuciones.csv"] = aCsv(["conjunto", "regla", "n", "min", "q1", "mediana", "q3", "max", "media"], filasDistribucion);
  archivos["items.csv"] = aCsv(
    ["conjunto", "id", "origen", "etiqueta", "rechazado", "reglas_que_disparan"],
    conjuntos.flatMap((c: ConjuntoEvaluado) =>
      c.medidos.map((m) => [c.nombre, m.id, m.origen ?? null, m.etiqueta ?? null, rechazado(m), IDS_COMPROBACION.filter((r) => disparaParaMetricas(r, m.mediciones[r])).join(";")]),
    ),
  );

  const texto = lineas.join("\n") + "\n";
  archivos["resumen.txt"] = texto;
  return { texto, archivos };
}
