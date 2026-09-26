import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { exclusividadOpciones } from "../../../src/nucleo/reglas/exclusividad-opciones.js";
import { catalogoPrueba, conTextos, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

describe("exclusividad-opciones", () => {
  it("reporta la maxima similitud entre pares por solapamiento", () => {
    // Opciones 1 y 2 comparten "del" y "tema": 2 / min(4, 5).
    const medicion = medir(exclusividadOpciones, itemBase());
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 0.5, 0.6]);
    assert.match(medicion.mensaje, /opcion 1 y opcion 2 \(0.5\)/);
  });

  it("dispara cuando una opcion esta contenida en otra", () => {
    const item = conTextos(["Ver imagenes", "Ver imagenes y mapas"]);
    const medicion = medir(exclusividadOpciones, item);
    assert.deepEqual([medicion.dispara, medicion.valorMedido], [true, 1]);
    assert.match(medicion.mensaje, /opciones solapadas por solapamiento: opcion 1 y opcion 2 \(1\)/);
  });

  it("dispara en el umbral exacto", () => {
    const catalogo = catalogoPrueba((c) => {
      reglaCruda(c, "exclusividad-opciones").umbral = 0.5;
    });
    assert.equal(medir(exclusividadOpciones, itemBase(), { catalogo }).dispara, true);
  });

  it("usa la medida configurada", () => {
    const catalogo = catalogoPrueba((c) => {
      reglaCruda(c, "exclusividad-opciones").parametros.medida = "jaccard";
    });
    const item = conTextos(["Ver imagenes", "Ver imagenes y mapas"]);
    // Sin "y" (funcional): {ver, imagenes} frente a {ver, imagenes, mapas}.
    assert.equal(medir(exclusividadOpciones, item, { catalogo }).valorMedido, 0.6667);
  });

  it("ignora las palabras funcionales del catalogo", () => {
    const item = conTextos(["Ver en la clase", "Escuchar en la clase", "Tocar", "Hacer"]);
    // Sin "en" ni "la": {ver, clase} frente a {escuchar, clase}.
    assert.equal(medir(exclusividadOpciones, item).valorMedido, 0.5);
  });
});
