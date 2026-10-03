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

  it("dentro de la banda de tolerancia reporta advertencia con las palabras y la tolerancia", () => {
    const vocabulario = vocabularioCompleto.filter((p) => p !== "nuevo" && p !== "tema");
    const medicion = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabulario, 2) });
    assert.deepEqual(
      [medicion.dispara, medicion.valorMedido, medicion.umbral, medicion.severidad],
      [true, 2, 2, "advertencia"],
    );
    assert.match(medicion.mensaje, /2 palabra\(s\) fuera del vocabulario del nivel 6 \(tolerancia 2\): "tema", "nuevo"/);
  });

  it("el limite de la banda sigue siendo advertencia y un exceso es bloqueante", () => {
    const sin = (...palabras: string[]) => vocabularioCompleto.filter((p) => !palabras.includes(p));
    const enLimite = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(sin("nuevo"), 1) });
    assert.deepEqual([enLimite.dispara, enLimite.severidad], [true, "advertencia"]);
    const excedido = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(sin("nuevo", "tema"), 1) });
    assert.deepEqual([excedido.dispara, excedido.valorMedido, excedido.severidad], [true, 2, "bloqueante"]);
    assert.match(excedido.mensaje, /2 palabra\(s\) fuera del vocabulario del nivel 6 \(tolerancia 1\): "tema", "nuevo"/);
  });

  it("con umbral 0 cualquier palabra fuera del vocabulario es bloqueante y el mensaje no cambia", () => {
    const vocabulario = vocabularioCompleto.filter((p) => p !== "nuevo");
    const medicion = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabulario, 0) });
    assert.deepEqual([medicion.dispara, medicion.severidad], [true, "bloqueante"]);
    assert.equal(medicion.mensaje, '1 palabra(s) fuera del vocabulario del nivel 6: "nuevo"');
  });

  it("sin palabras fuera del vocabulario no dispara aunque haya tolerancia", () => {
    const medicion = medir(vocabularioNivel, itemBase(), { catalogo: conVocabulario(vocabularioCompleto, 2) });
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.umbral], [false, 0, 2]);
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
