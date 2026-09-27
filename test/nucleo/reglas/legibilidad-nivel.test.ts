import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { legibilidadNivel } from "../../../src/nucleo/reglas/legibilidad-nivel.js";
import { catalogoPrueba, itemBase, medir } from "../../apoyo/reglas.js";

function conRango(min: number, max: number) {
  return catalogoPrueba((c) => {
    c.niveles[0].rangoLegibilidad = { min, max };
  });
}

// Con los coeficientes de prueba (200, 0.5, 1), "¿Como prefieres aprender un tema
// nuevo?" tiene 6 palabras, 13 silabas y 1 frase:
// L = 200 - 0.5 * (1300 / 6) - 1 * (100 / 6) = 75.
describe("legibilidad-nivel", () => {
  it("calcula el indice con los coeficientes del catalogo", () => {
    const medicion = medir(legibilidadNivel, itemBase());
    assert.equal(medicion.valorMedido, 75);
    assert.equal(medicion.dispara, false);
  });

  it("reporta el limite mas cercano cuando no dispara", () => {
    assert.equal(medir(legibilidadNivel, itemBase(), { catalogo: conRango(70, 90) }).umbral, 70);
    assert.equal(medir(legibilidadNivel, itemBase(), { catalogo: conRango(50, 80) }).umbral, 80);
  });

  it("dispara por debajo del minimo y reporta el minimo", () => {
    const medicion = medir(legibilidadNivel, itemBase(), { catalogo: conRango(80, 90) });
    assert.deepEqual([medicion.dispara, medicion.umbral], [true, 80]);
    assert.match(medicion.mensaje, /por debajo del minimo 80/);
  });

  it("dispara por encima del maximo y reporta el maximo", () => {
    const medicion = medir(legibilidadNivel, itemBase(), { catalogo: conRango(40, 70) });
    assert.deepEqual([medicion.dispara, medicion.umbral], [true, 70]);
    assert.match(medicion.mensaje, /por encima del maximo 70/);
  });

  it("no dispara en los bordes exactos del rango", () => {
    assert.equal(medir(legibilidadNivel, itemBase(), { catalogo: conRango(75, 90) }).dispara, false);
    assert.equal(medir(legibilidadNivel, itemBase(), { catalogo: conRango(40, 75) }).dispara, false);
  });

  it("excluye los tokens numericos del calculo", () => {
    // 4 palabras (como, prefieres, aprender, temas) con 10 silabas y 1 frase: L = 200 - 125 - 25.
    const medicion = medir(legibilidadNivel, itemBase({ enunciado: "¿Como prefieres aprender 3 temas?" }));
    assert.equal(medicion.valorMedido, 50);
  });

  it("no evalua enunciados con menos palabras que minimoPalabras", () => {
    const catalogo = catalogoPrueba((c) => {
      c.reglas.find((r: { id: string }) => r.id === "legibilidad-nivel").parametros.minimoPalabras = 10;
    });
    const medicion = medir(legibilidadNivel, itemBase(), { catalogo });
    assert.deepEqual(
      [medicion.dispara, medicion.evaluada, medicion.valorMedido, medicion.umbral],
      [false, false, "no evaluada", 10],
    );
    assert.match(medicion.mensaje, /el enunciado tiene 6 palabras, menos que el minimo de 10/);
  });

  it("evalua a partir de exactamente minimoPalabras palabras", () => {
    const catalogo = catalogoPrueba((c) => {
      c.reglas.find((r: { id: string }) => r.id === "legibilidad-nivel").parametros.minimoPalabras = 6;
    });
    const medicion = medir(legibilidadNivel, itemBase(), { catalogo });
    assert.equal(medicion.evaluada, undefined);
    assert.equal(medicion.valorMedido, 75);
  });

  it("solo mide el enunciado, no las opciones", () => {
    const opcionesLargas = itemBase().opciones.map((opcion) => ({
      ...opcion,
      texto: `${opcion.texto} extraordinariamente incomprensiblemente`,
    }));
    assert.equal(medir(legibilidadNivel, itemBase({ opciones: opcionesLargas })).valorMedido, 75);
  });
});
