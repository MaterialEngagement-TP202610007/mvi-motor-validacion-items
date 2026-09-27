import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COMPOSICION, composicionDimensiones } from "../../../src/nucleo/reglas/composicion-dimensiones.js";
import type { Dimension, Item } from "../../../src/nucleo/tipos.js";
import { catalogoPrueba, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

function conDimensiones(dimensiones: readonly Dimension[], declarada: Dimension): Item {
  return {
    ...itemBase({ dimensionDeclarada: declarada }),
    opciones: dimensiones.map((dimension, i) => ({ texto: `opcion ${i}`, dimension })),
  };
}

describe("composicion-dimensiones", () => {
  it("acepta el reparto 2+1+1 con la dimension declarada repetida", () => {
    const medicion = medir(composicionDimensiones, conDimensiones(["V", "A", "V", "K"], "V"));
    assert.deepEqual(
      [medicion.dispara, medicion.valorMedido, medicion.umbral, medicion.severidad],
      [false, "V:2 A:1 K:1", "V:2 A:1 K:1", "bloqueante"],
    );
  });

  it("rechaza que se repita una dimension distinta de la declarada", () => {
    const medicion = medir(composicionDimensiones, conDimensiones(["V", "A", "A", "K"], "V"));
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [true, "V:1 A:2 K:1", "V:2 A:1 K:1"]);
  });

  it("rechaza una dimension ausente", () => {
    const medicion = medir(composicionDimensiones, conDimensiones(["K", "K", "K", "A"], "K"));
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [true, "V:0 A:1 K:3", "V:1 A:1 K:2"]);
  });

  it("deriva el reparto de opcionesPorItem: con 3 opciones espera 1+1+1", () => {
    const catalogo = catalogoPrueba((c) => {
      c.opcionesPorItem = 3;
      reglaCruda(c, "longitud-opciones").umbral = 1.5;
    });
    const medicion = medir(composicionDimensiones, conDimensiones(["A", "V", "K"], "A"), { catalogo });
    assert.deepEqual([medicion.dispara, medicion.umbral], [false, "V:1 A:1 K:1"]);
  });

  it("no evalua si el numero de opciones no coincide con el catalogo", () => {
    const medicion = medir(composicionDimensiones, conDimensiones(["V", "A", "K"], "V"));
    assert.equal(medicion.dispara, false);
    assert.equal(medicion.evaluada, false);
    assert.match(medicion.mensaje, /no evaluada/);
  });

  it("declara su fuente literal y su origen en el instrumento", () => {
    assert.equal(COMPOSICION.fuente, "Diseno del instrumento; no deriva de la literatura de construccion de items");
    assert.equal(COMPOSICION.origen, "instrumento");
  });
});
