import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { categoriaDeInicio, homogeneidadOpciones } from "../../../src/nucleo/reglas/homogeneidad-opciones.js";
import { tokenizar } from "../../../src/nucleo/texto.js";
import { catalogoPrueba, conTextos, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

const parametros = catalogoPrueba().reglas["homogeneidad-opciones"].parametros;

describe("categoriaDeInicio", () => {
  const casos: ReadonlyArray<readonly [string, string]> = [
    ["el libro", "determinante"],
    ["de noche", "preposicion"],
    ["yo leo", "pronombre"],
    ["escuchando musica", "gerundio"],
    ["aprendiendo", "gerundio"],
    ["ver videos", "infinitivo"],
    ["escuchar", "infinitivo"],
    ["escribir", "infinitivo"],
    ["veo", "otra"],
    ["ir", "otra"],
    ["3 veces", "otra"],
    ["", "otra"],
  ];
  for (const [texto, categoria] of casos) {
    it(`${JSON.stringify(texto)}: ${categoria}`, () => {
      assert.equal(categoriaDeInicio(tokenizar(texto), parametros), categoria);
    });
  }

  describe("cliticos procliticos: la categoria la da el verbo", () => {
    const procliticos: ReadonlyArray<readonly [string, string]> = [
      ["Lo entenderia mejor", "otra"],
      ["Me quedaria en casa", "otra"],
      ["Se lo explico a otros", "otra"],
      ["Te ayudaria a practicar", "otra"],
      ["Les contaria la historia", "otra"],
      ["Me gustaria escuchando musica", "otra"],
    ];
    for (const [texto, categoria] of procliticos) {
      it(`${JSON.stringify(texto)}: ${categoria}`, () => {
        assert.equal(categoriaDeInicio(tokenizar(texto), parametros), categoria);
      });
    }

    it("\"Lo entenderia\" y \"Me quedaria\" tienen la misma categoria", () => {
      assert.equal(
        categoriaDeInicio(tokenizar("Lo entenderia"), parametros),
        categoriaDeInicio(tokenizar("Me quedaria"), parametros),
      );
    });

    it("un clitico sin palabra posterior se clasifica por las listas cerradas", () => {
      assert.equal(categoriaDeInicio(tokenizar("la"), parametros), "determinante");
    });

    it("lo, la, los y las se leen como cliticos aunque puedan ser articulos (costo documentado)", () => {
      assert.equal(categoriaDeInicio(tokenizar("La imagen del tema"), parametros), "otra");
    });
  });

  describe("cliticos encliticos unidos a gerundio o infinitivo", () => {
    const encliticos: ReadonlyArray<readonly [string, string]> = [
      ["Practicandolo en clase", "gerundio"],
      ["Practicándolo en clase", "gerundio"],
      ["Haciéndolo yo mismo", "gerundio"],
      ["Observando el proceso", "gerundio"],
      ["Dándoselo a un amigo", "gerundio"],
      ["Hacerlo con las manos", "infinitivo"],
      ["Explicármelo despacio", "infinitivo"],
      ["Escucharlas otra vez", "infinitivo"],
    ];
    for (const [texto, categoria] of encliticos) {
      it(`${JSON.stringify(texto)}: ${categoria}`, () => {
        assert.equal(categoriaDeInicio(tokenizar(texto), parametros), categoria);
      });
    }

    it("no separa cliticos de palabras que no quedan como gerundio o infinitivo", () => {
      assert.equal(categoriaDeInicio(tokenizar("Escuela nueva"), parametros), "otra");
    });
  });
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
