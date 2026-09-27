import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcular, formatear, matrizVacia, registrar } from "../../bench/evaluacion/metricas.js";

describe("metricas", () => {
  it("registra cada combinacion de verdad y prediccion en su celda", () => {
    const m = matrizVacia();
    registrar(m, true, true);
    registrar(m, true, false);
    registrar(m, false, true);
    registrar(m, false, false);
    registrar(m, false, false);
    assert.deepEqual(m, { vp: 1, fn: 1, fp: 1, vn: 2 });
  });

  it("calcula precision, recall, F1 y tasa de falsos positivos", () => {
    const k = calcular({ vp: 8, fp: 2, vn: 18, fn: 2 });
    assert.equal(k.precision, 0.8);
    assert.equal(k.recall, 0.8);
    assert.ok(Math.abs(k.f1! - 0.8) < 1e-12);
    assert.equal(k.tasaFalsosPositivos, 0.1);
    assert.equal(k.n, 30);
  });

  it("devuelve n/d cuando el denominador es cero, no 0", () => {
    const k = calcular({ vp: 0, fp: 0, vn: 44, fn: 0 });
    assert.equal(k.precision, null);
    assert.equal(k.recall, null);
    assert.equal(k.f1, null);
    assert.equal(k.tasaFalsosPositivos, 0);
    assert.equal(formatear(k.precision), "n/d");
  });

  it("da F1 = 0 si precision y recall son 0, y n/d si falta alguna", () => {
    assert.equal(calcular({ vp: 0, fp: 3, vn: 0, fn: 2 }).f1, 0);
    assert.equal(calcular({ vp: 0, fp: 3, vn: 10, fn: 0 }).f1, null);
  });

  it("formatea con cuatro decimales sin ceros sobrantes", () => {
    assert.equal(formatear(2 / 3), "0.6667");
    assert.equal(formatear(1), "1");
  });
});
