import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { longitudEnunciado } from "../../../src/nucleo/reglas/longitud-enunciado.js";
import { catalogoPrueba, itemBase, medir } from "../../apoyo/reglas.js";

function conMaximo(maximo: number) {
  return catalogoPrueba((c) => {
    c.niveles[0].maxPalabrasEnunciado = maximo;
  });
}

describe("longitud-enunciado", () => {
  it("cuenta las palabras del enunciado y no dispara bajo el maximo del nivel", () => {
    const medicion = medir(longitudEnunciado, itemBase());
    assert.deepEqual(
      { dispara: medicion.dispara, valorMedido: medicion.valorMedido, umbral: medicion.umbral },
      { dispara: false, valorMedido: 6, umbral: 20 },
    );
  });

  it("no dispara con exactamente el maximo", () => {
    assert.equal(medir(longitudEnunciado, itemBase(), { catalogo: conMaximo(6) }).dispara, false);
  });

  it("dispara al superar el maximo con la severidad del catalogo", () => {
    const medicion = medir(longitudEnunciado, itemBase(), { catalogo: conMaximo(5) });
    assert.equal(medicion.dispara, true);
    assert.equal(medicion.umbral, 5);
    assert.equal(medicion.severidad, "bloqueante");
    assert.match(medicion.mensaje, /6 palabras; el maximo para el nivel 6 es 5/);
  });

  it("usa el maximo del nivel del item", () => {
    const medicion = medir(longitudEnunciado, itemBase({ nivel: 7 }));
    assert.equal(medicion.umbral, 25);
  });

  it("cuenta los numeros como palabras", () => {
    assert.equal(medir(longitudEnunciado, itemBase({ enunciado: "Lee 3 veces el texto" })).valorMedido, 5);
  });
});
