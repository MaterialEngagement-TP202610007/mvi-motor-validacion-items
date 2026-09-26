import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { categoriaDeInicio, homogeneidadOpciones } from "../../../src/nucleo/reglas/homogeneidad-opciones.js";
import { catalogoPrueba, conTextos, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

const parametros = catalogoPrueba().reglas["homogeneidad-opciones"].parametros;

describe("categoriaDeInicio", () => {
  const casos: ReadonlyArray<readonly [string | undefined, string]> = [
    ["el", "determinante"],
    ["de", "preposicion"],
    ["yo", "pronombre"],
    ["escuchando", "gerundio"],
    ["aprendiendo", "gerundio"],
    ["ver", "infinitivo"],
    ["escuchar", "infinitivo"],
    ["escribir", "infinitivo"],
    ["veo", "otra"],
    ["ir", "otra"],
    ["3", "otra"],
    [undefined, "otra"],
  ];
  for (const [token, categoria] of casos) {
    it(`${String(token)}: ${categoria}`, () => {
      assert.equal(categoriaDeInicio(token, parametros), categoria);
    });
  }
});

describe("homogeneidad-opciones", () => {
  it("no dispara si todas las opciones comparten categoria de inicio", () => {
    const medicion = medir(homogeneidadOpciones, itemBase());
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 1, 1]);
  });

  it("dispara bajo el umbral con la severidad que fija el catalogo", () => {
    const catalogo = catalogoPrueba((c) => {
      reglaCruda(c, "homogeneidad-opciones").severidad = "advertencia";
    });
    const item = conTextos(["Ver imagenes", "Mirar videos", "Escuchando audios", "Hacer maquetas"]);
    const medicion = medir(homogeneidadOpciones, item, { catalogo });
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.severidad], [true, 0.75, "advertencia"]);
    assert.match(medicion.mensaje, /infinitivo, infinitivo, gerundio, infinitivo/);
  });

  it("no dispara con la proporcion exacta del umbral", () => {
    const catalogo = catalogoPrueba((c) => {
      reglaCruda(c, "homogeneidad-opciones").umbral = 0.75;
    });
    const item = conTextos(["Ver imagenes", "Mirar videos", "Escuchando audios", "Hacer maquetas"]);
    assert.equal(medir(homogeneidadOpciones, item, { catalogo }).dispara, false);
  });

  it("agrupa en otra los inicios no clasificables", () => {
    const item = conTextos(["Veo imagenes", "Miro videos", "Escucho audios", "Toco objetos"]);
    assert.equal(medir(homogeneidadOpciones, item).valorMedido, 1);
  });
});
