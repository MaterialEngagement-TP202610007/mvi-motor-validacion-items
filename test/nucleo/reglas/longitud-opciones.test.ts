import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { longitudOpciones } from "../../../src/nucleo/reglas/longitud-opciones.js";
import { catalogoPrueba, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

function conUmbral(umbral: number, unidad = "palabras") {
  return catalogoPrueba((c) => {
    reglaCruda(c, "longitud-opciones").umbral = umbral;
    reglaCruda(c, "longitud-opciones").parametros.unidad = unidad;
  });
}

// Longitudes en palabras del item base: 4, 5, 3 y 3; media 3.75.
describe("longitud-opciones", () => {
  it("mide la maxima desviacion relativa respecto a la media", () => {
    const medicion = medir(longitudOpciones, itemBase());
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 0.3333, 0.5]);
    assert.match(medicion.mensaje, /opcion 2 mide 5 palabras frente a una media de 3.75/);
  });

  it("dispara al superar el umbral y no en el borde", () => {
    assert.equal(medir(longitudOpciones, itemBase(), { catalogo: conUmbral(0.3) }).dispara, true);
    assert.equal(medir(longitudOpciones, itemBase(), { catalogo: conUmbral(0.3333) }).dispara, false);
  });

  it("mide en caracteres sin contar espacios ni puntuacion", () => {
    // 18, 19, 22 y 18 caracteres; media 19.25; mayor desviacion 2.75 / 19.25.
    const medicion = medir(longitudOpciones, itemBase(), { catalogo: conUmbral(0.5, "caracteres") });
    assert.equal(medicion.valorMedido, 0.1429);
  });

  it("dispara si el numero de opciones no coincide con el catalogo", () => {
    const item = itemBase();
    const medicion = medir(longitudOpciones, { ...item, opciones: item.opciones.slice(0, 3) });
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [true, 3, 4]);
    assert.match(medicion.mensaje, /tiene 3 opciones; el catalogo exige 4/);
  });
});
