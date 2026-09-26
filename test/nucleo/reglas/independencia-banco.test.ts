import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { independenciaBanco } from "../../../src/nucleo/reglas/independencia-banco.js";
import { tokenizar } from "../../../src/nucleo/texto.js";
import { itemBase, medir } from "../../apoyo/reglas.js";

function comparable(origen: string, texto: string) {
  return { origen, tokens: tokenizar(texto) };
}

describe("independencia-banco", () => {
  it("no dispara sin textos con que comparar", () => {
    const medicion = medir(independenciaBanco, itemBase());
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 0, 0.8]);
    assert.equal(medicion.mensaje, "sin enunciados con que comparar");
  });

  it("dispara con un enunciado identico en el banco", () => {
    const comparables = [
      comparable("banco[0]", "¿Que haces en el recreo?"),
      comparable("banco[1]", "¿Como prefieres aprender un tema nuevo?"),
    ];
    const medicion = medir(independenciaBanco, itemBase(), { comparables });
    assert.deepEqual([medicion.dispara, medicion.valorMedido], [true, 1]);
    assert.match(medicion.mensaje, /similar por jaccard a: banco\[1\] \(1\)/);
  });

  it("reporta el comparable mas parecido cuando no dispara", () => {
    const comparables = [
      comparable("banco[0]", "¿Que haces en el recreo?"),
      comparable("lote[0]", "¿Como prefieres estudiar un tema?"),
    ];
    // {como, prefieres, aprender, un, tema, nuevo} frente a {como, prefieres, estudiar, un, tema}: 4 / 7.
    const medicion = medir(independenciaBanco, itemBase(), { comparables });
    assert.deepEqual([medicion.dispara, medicion.valorMedido], [false, 0.5714]);
    assert.match(medicion.mensaje, /0.5714 con lote\[0\]/);
  });
});
