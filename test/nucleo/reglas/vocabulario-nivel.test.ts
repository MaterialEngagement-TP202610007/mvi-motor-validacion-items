import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { vocabularioNivel } from "../../../src/nucleo/reglas/vocabulario-nivel.js";
import { catalogoPrueba, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

const vocabularioCompleto = [
  "como", "prefieres", "aprender", "un", "tema", "nuevo", "ver", "imagenes", "del",
  "mirar", "video", "escuchar", "una", "explicacion", "hacer", "experimento",
];

function conVocabulario(vocabulario: readonly string[], umbral = 0) {
  return catalogoPrueba((c) => {
    c.niveles[0].vocabulario = vocabulario;
    reglaCruda(c, "vocabulario-nivel").umbral = umbral;
  });
}

describe("vocabulario-nivel", () => {
  it("no dispara si toda palabra de contenido esta en el vocabulario", () => {
    const medicion = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabularioCompleto) });
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 0, 0]);
  });

  it("cuenta palabras distintas fuera del vocabulario en enunciado y opciones", () => {
    const vocabulario = vocabularioCompleto.filter((p) => p !== "nuevo" && p !== "experimento" && p !== "tema");
    const medicion = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabulario) });
    assert.equal(medicion.valorMedido, 3);
    assert.equal(medicion.dispara, true);
    assert.match(medicion.mensaje, /"tema", "nuevo", "experimento"/);
  });

  it("respeta el umbral del catalogo", () => {
    const vocabulario = vocabularioCompleto.filter((p) => p !== "nuevo");
    assert.equal(medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabulario, 1) }).dispara, false);
    assert.equal(medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabulario, 0) }).dispara, true);
  });

  it("ignora palabras funcionales y numeros", () => {
    const item = itemBase({ enunciado: "¿Como prefieres aprender el tema en 3 dias?" });
    const vocabulario = [...vocabularioCompleto, "dias"];
    assert.equal(medir(vocabularioNivel, item, { catalogo: conVocabulario(vocabulario) }).valorMedido, 0);
  });

  it("compara formas exactas: una flexion ausente queda fuera", () => {
    const item = itemBase({ enunciado: "¿Como prefiero aprender un tema nuevo?" });
    const medicion = medir(vocabularioNivel, item, { catalogo: conVocabulario(vocabularioCompleto) });
    assert.equal(medicion.valorMedido, 1);
    assert.match(medicion.mensaje, /"prefiero"/);
  });

  it("no distingue mayusculas pero si tildes", () => {
    const item = itemBase({ enunciado: "¿CÓMO prefieres aprender un tema nuevo?" });
    const medicion = medir(vocabularioNivel, item, { catalogo: conVocabulario(vocabularioCompleto) });
    assert.match(medicion.mensaje, /"cómo"/);
  });
});
