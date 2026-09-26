import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { contarMarcadores, correspondenciaDimension } from "../../../src/nucleo/reglas/correspondencia-dimension.js";
import { tokenizar } from "../../../src/nucleo/texto.js";
import { catalogoPrueba, conTextos, itemBase, medir } from "../../apoyo/reglas.js";

describe("contarMarcadores", () => {
  it("cuenta marcadores distintos", () => {
    assert.equal(contarMarcadores(tokenizar("ver y ver otra vez"), ["ver", "mirar"]), 1);
    assert.equal(contarMarcadores(tokenizar("ver y mirar"), ["ver", "mirar"]), 2);
  });

  it("busca los marcadores de varias palabras como secuencia contigua", () => {
    const marcadores = ["prestar atención"];
    assert.equal(contarMarcadores(tokenizar("Prestar atención al profesor"), marcadores), 1);
    assert.equal(contarMarcadores(tokenizar("atención al prestar"), marcadores), 0);
    assert.equal(contarMarcadores(tokenizar("prestar mucha atención"), marcadores), 0);
  });
});

describe("correspondencia-dimension", () => {
  it("no dispara si cada opcion tiene marcadores de su dimension", () => {
    const medicion = medir(correspondenciaDimension, itemBase());
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 1, 1]);
  });

  it("exige marcadores en las dos opciones de la dimension declarada", () => {
    const medicion = medir(correspondenciaDimension, conTextos(["Ver imagenes", "Leer un libro"]));
    assert.deepEqual([medicion.dispara, medicion.valorMedido], [true, 0]);
    assert.match(medicion.mensaje, /opcion 2 \(V\) tiene 0/);
  });

  it("no acepta marcadores de otra dimension", () => {
    const medicion = medir(correspondenciaDimension, conTextos(["Ver imagenes", "Mirar", "Tocar el sonido"]));
    assert.deepEqual([medicion.dispara, medicion.valorMedido], [false, 1]);
    const cruzado = medir(correspondenciaDimension, conTextos(["Ver imagenes", "Mirar", "Tocar un tambor"]));
    assert.match(cruzado.mensaje, /opcion 3 \(A\) tiene 0/);
  });

  it("aplica el umbral del catalogo", () => {
    const catalogo = catalogoPrueba((c) => {
      c.reglas.find((r: { id: string }) => r.id === "correspondencia-dimension").umbral = 2;
    });
    const medicion = medir(correspondenciaDimension, conTextos(["Ver y mirar imagenes"]), { catalogo });
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [true, 1, 2]);
  });
});
