import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { crearGenerador } from "../../bench/negativos/generador.js";
import type { ItemEtiquetado } from "../../bench/evaluacion/conjuntos.js";
import { disparaParaMetricas, evaluar } from "../../bench/evaluacion/evaluador.js";
import { componerInforme } from "../../bench/evaluacion/informe.js";
import type { Medicion } from "../../src/nucleo/index.js";
import { bancoSintetico, catalogoSintetico } from "../apoyo/evaluacion.js";

const aprobados = bancoSintetico() as ItemEtiquetado[];
const construidos = crearGenerador(bancoSintetico(), catalogoSintetico(), { porRegla: 2 }).generarTodo().construidos as ItemEtiquetado[];

function evaluacion(barridos: Parameters<typeof evaluar>[0]["barridos"] = [], umbralesBanco: number[] = []) {
  return evaluar({
    catalogo: catalogoSintetico(),
    aprobados: { ruta: "aprobados.json", items: aprobados },
    construidos: { ruta: "construidos.json", items: construidos },
    crudo: { ruta: "crudo.json", items: aprobados },
    barridos,
    umbralesBanco,
  });
}

describe("disparaParaMetricas", () => {
  const medicion = (dispara: boolean, severidad: "bloqueante" | "advertencia"): Medicion => ({ dispara, severidad, valorMedido: 1, umbral: 2, mensaje: "" });

  it("en redaccion-positiva solo cuenta el disparo bloqueante", () => {
    assert.equal(disparaParaMetricas("redaccion-positiva", medicion(true, "advertencia")), false);
    assert.equal(disparaParaMetricas("redaccion-positiva", medicion(true, "bloqueante")), true);
  });

  it("en vocabulario-nivel solo cuenta el disparo bloqueante: la banda de tolerancia es advertencia", () => {
    assert.equal(disparaParaMetricas("vocabulario-nivel", medicion(true, "advertencia")), false);
    assert.equal(disparaParaMetricas("vocabulario-nivel", medicion(true, "bloqueante")), true);
  });

  it("en las demas reglas cuenta cualquier disparo, tambien el de advertencia", () => {
    assert.equal(disparaParaMetricas("homogeneidad-opciones", medicion(true, "advertencia")), true);
    assert.equal(disparaParaMetricas("exclusividad-opciones", medicion(false, "bloqueante")), false);
  });
});

describe("evaluar sobre el banco sintetico", () => {
  const resultado = evaluacion();
  const conjunto = (nombre: string) => resultado.conjuntos.find((c) => c.nombre === nombre)!;

  it("en los positivos ninguna regla dispara: cero falsos positivos en todas", () => {
    for (const [regla, m] of Object.entries(conjunto("positivos").matrices!)) {
      assert.deepEqual(m, { vp: 0, fp: 0, vn: 8, fn: 0 }, regla);
    }
  });

  it("en los negativos construidos cada regla detecta exactamente los suyos", () => {
    const matrices = conjunto("negativos-construidos").matrices!;
    for (const regla of ["longitud-enunciado", "longitud-opciones", "exclusividad-opciones", "independencia-banco", "correspondencia-dimension", "composicion-dimensiones"] as const) {
      assert.deepEqual(matrices[regla], { vp: 2, fp: 0, vn: 10, fn: 0 }, regla);
    }
    assert.deepEqual(matrices["vocabulario-nivel"], { vp: 0, fp: 0, vn: 12, fn: 0 });
    assert.ok(Object.values(conjunto("negativos-construidos").heredados!).every((n) => n === 0));
  });

  it("evalua cada negativo con el banco de aprobados menos su item de origen", () => {
    const r8 = conjunto("negativos-construidos").medidos.filter((m) => m.etiqueta !== "independencia-banco");
    assert.ok(r8.every((m) => !m.mediciones["independencia-banco"].dispara));
  });

  it("evalua el lote crudo como lote contra el banco de aprobados", () => {
    const crudo = conjunto("lote-crudo");
    assert.equal(crudo.matrices, undefined);
    assert.ok(crudo.medidos.every((m) => m.mediciones["independencia-banco"].dispara));
  });

  it("barre una regla reevaluando con su umbral y omite los valores que el verificador rechaza", () => {
    const { barrido } = evaluacion([{ regla: "exclusividad-opciones", valores: [0.5, 0.95, 1.5] }]);
    const [bajo, alto, invalido] = barrido;
    assert.deepEqual(bajo!.matrices["negativos-construidos"], { vp: 2, fp: 0, vn: 10, fn: 0 });
    assert.deepEqual(alto!.matrices["negativos-construidos"], { vp: 0, fp: 0, vn: 10, fn: 2 });
    assert.equal(alto!.disparosCrudo, 0);
    assert.match(invalido!.omitido!, /umbral no admitido/);
  });

  it("describe la verificacion de banco para cada umbral, sin etiquetas", () => {
    const { banco } = evaluacion([], [0.4, 0.9]);
    assert.deepEqual(banco.map((b) => [b.conjunto, b.umbral]), [
      ["positivos", 0.4],
      ["lote-crudo", 0.4],
      ["positivos", 0.9],
      ["lote-crudo", 0.9],
    ]);
    assert.ok(banco.every((b) => b.suficiente === false && b.alertas.length === 0));
  });

  it("excluye de la matriz de una regla los items en que no se evalua", () => {
    const catalogo = catalogoSintetico();
    catalogo.reglas.find((r: { id: string }) => r.id === "legibilidad-nivel").parametros.minimoPalabras = 9;
    const r = evaluar({ catalogo, aprobados: { ruta: "a", items: aprobados }, barridos: [], umbralesBanco: [] });
    const positivos = r.conjuntos.find((c) => c.nombre === "positivos")!;
    const noEvaluados = positivos.medidos.filter((m) => m.mediciones["legibilidad-nivel"].evaluada === false).length;
    assert.ok(noEvaluados > 0 && noEvaluados < 8);
    const m = positivos.matrices!["legibilidad-nivel"];
    assert.equal(m.vp + m.fp + m.vn + m.fn, 8 - noEvaluados);
    const texto = componerInforme(r, { fecha: "f", rutaCatalogo: "c", plantilla: "ausente", ausentes: [], provisionales: [] }).texto;
    assert.match(texto, new RegExp(`No evaluados, excluidos de la matriz de su regla: legibilidad-nivel ${noEvaluados}`));
  });

  it("rechaza un catalogo invalido", () => {
    const catalogo = catalogoSintetico();
    catalogo.reglas[6].umbral = "PENDIENTE";
    assert.throws(
      () => evaluar({ catalogo, aprobados: { ruta: "a", items: aprobados }, barridos: [], umbralesBanco: [] }),
      /no supera la verificacion/,
    );
  });
});

describe("componerInforme", () => {
  const informe = componerInforme(evaluacion([{ regla: "exclusividad-opciones", valores: [0.5, 0.95] }], [0.5]), {
    fecha: "2026-01-01T00-00-00",
    rutaCatalogo: "catalogo.json",
    plantilla: "excluida",
    ausentes: ["negativos-reales (x.json)"],
    provisionales: [["R5", 0.5]],
  });

  it("genera el resumen y los CSV esperados", () => {
    assert.deepEqual(Object.keys(informe.archivos).sort(), [
      "advertencias.csv", "banco.csv", "barrido.csv", "distribuciones.csv", "items.csv", "metricas-por-regla.csv", "r1.csv", "resumen.txt",
    ]);
    assert.match(informe.archivos["metricas-por-regla.csv"]!, /^conjunto,regla,vp,fp,vn,fn,precision,recall,f1,tasa_fp,n,fp_heredados\n/);
    assert.equal(informe.archivos["resumen.txt"], informe.texto);
  });

  it("declara el metodo, la plantilla, los conjuntos ausentes y los provisionales", () => {
    assert.match(informe.texto, /cada item se evalua por separado, con el banco formado por los aprobados menos su itemOrigen/);
    assert.match(informe.texto, /repeticion controlada del enunciado/);
    assert.match(informe.texto, /Plantilla excluida \(--sin-plantilla\)/);
    assert.match(informe.texto, /Conjunto no evaluado: negativos-reales/);
    assert.match(informe.texto, /Umbrales provisionales .*R5 = 0.5/);
    assert.match(informe.texto, /FP heredados/);
    assert.match(informe.texto, /Mayor F1 en negativos-construidos: umbral 0.5 \(F1 1\)/);
  });
});
