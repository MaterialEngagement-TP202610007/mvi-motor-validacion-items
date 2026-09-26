import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { verificarBanco } from "../../src/nucleo/banco.js";
import type { Dimension } from "../../src/nucleo/tipos.js";
import { catalogoPrueba } from "../apoyo/reglas.js";

function item(patron: string, declarada: Dimension) {
  return { dimensionDeclarada: declarada, opciones: [...patron].map((dimension) => ({ dimension })) };
}

function repetir(veces: number, patron: string, declarada: Dimension) {
  return Array.from({ length: veces }, () => item(patron, declarada));
}

function catalogoCon(umbral: number, minimoItems: number) {
  return catalogoPrueba((c) => {
    c.banco[0].umbral = umbral;
    c.banco[0].parametros.minimoItems = minimoItems;
  });
}

// 25 items con K en la ultima posicion en 18 de ellos (72 %), como en los items
// generados por IA. Declaraciones: V 9, A 8, K 8.
const sesgado = [
  ...repetir(6, "VAVK", "V"),
  ...repetir(6, "AVAK", "A"),
  ...repetir(6, "KVAK", "K"),
  ...repetir(3, "KVAV", "V"),
  ...repetir(2, "AKVA", "A"),
  ...repetir(2, "KKVA", "K"),
];

function reporte(items: unknown[], catalogo = catalogoCon(0.65, 10)) {
  const resultado = verificarBanco({ items }, catalogo);
  assert.ok(resultado.ok, JSON.stringify(resultado));
  return resultado.valor;
}

describe("verificarBanco", () => {
  it("alerta que K cae en la ultima posicion en el 72 % de los items", () => {
    const r = reporte(sesgado);
    assert.deepEqual(r.alertas, [
      { dimension: "K", posicion: 4, proporcion: 0.72, esperado: 0.33, umbral: 0.65, severidad: "advertencia" },
    ]);
    assert.equal(r.suficiente, true);
    assert.equal(r.analizados, 25);
  });

  it("reporta la matriz completa de conteos y proporciones por posicion", () => {
    const r = reporte(sesgado);
    assert.equal(r.matriz.length, 4);
    assert.deepEqual(r.matriz[3], {
      posicion: 4,
      V: { conteo: 3, proporcion: 0.12 },
      A: { conteo: 4, proporcion: 0.16 },
      K: { conteo: 18, proporcion: 0.72 },
    });
    for (const fila of r.matriz) {
      assert.equal(fila.V.conteo + fila.A.conteo + fila.K.conteo, 25);
    }
  });

  it("calcula el valor esperado con la proporcion real de declaraciones y la referencia de 1/3", () => {
    const r = reporte(sesgado);
    assert.deepEqual(r.declaraciones, { V: 0.36, A: 0.32, K: 0.32 });
    // V: 0.36 * 2/4 + 0.64 * 1/4 = 0.34; A y K: 0.32 * 2/4 + 0.68 * 1/4 = 0.33.
    assert.deepEqual(r.esperado, { V: 0.34, A: 0.33, K: 0.33 });
    assert.equal(r.referencia, 0.3333);
  });

  it("con declaraciones equilibradas el valor esperado es 1/3", () => {
    const r = reporte([...repetir(4, "VVAK", "V"), ...repetir(4, "AAVK", "A"), ...repetir(4, "KKVA", "K")]);
    assert.deepEqual(r.esperado, { V: 0.3333, A: 0.3333, K: 0.3333 });
  });

  it("no alerta cuando la proporcion iguala el umbral", () => {
    assert.deepEqual(reporte(sesgado, catalogoCon(0.72, 10)).alertas, []);
  });

  it("entrega la matriz sin alertas si el banco no alcanza el minimo", () => {
    const r = reporte(sesgado, catalogoCon(0.65, 30));
    assert.equal(r.suficiente, false);
    assert.deepEqual(r.alertas, []);
    assert.equal(r.matriz[3]?.K.proporcion, 0.72);
    assert.match(r.mensaje, /25 items analizados, menos que el minimo de 30/);
  });

  it("excluye los items con otro numero de opciones y reporta su indice", () => {
    const r = reporte([...sesgado, item("VAK", "V")]);
    assert.equal(r.total, 26);
    assert.equal(r.analizados, 25);
    assert.deepEqual(r.excluidos, [25]);
  });

  it("devuelve proporciones 0 si ningun item se puede analizar", () => {
    const r = reporte([item("VAK", "V")]);
    assert.equal(r.analizados, 0);
    assert.deepEqual(r.matriz[0]?.V, { conteo: 0, proporcion: 0 });
  });

  it("propaga los errores de entrada", () => {
    const resultado = verificarBanco({ items: [item("VAXK", "V")] }, catalogoCon(0.65, 10));
    assert.ok(!resultado.ok);
    assert.deepEqual(resultado.errores.map((e) => e.ruta), ["items[0].opciones[2].dimension"]);
  });
});
