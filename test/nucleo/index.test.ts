import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as nucleo from "../../src/nucleo/index.js";

describe("API publica del nucleo", () => {
  it("exporta exactamente las funciones y constantes previstas", () => {
    assert.deepEqual(Object.keys(nucleo).sort(), [
      "DIMENSIONES",
      "ErrorCatalogo",
      "ErrorJson",
      "IDS_COMPROBACION",
      "IDS_REGLAS",
      "cargarCatalogo",
      "describirReglas",
      "interpretarCatalogo",
      "interpretarJson",
      "medirLote",
      "validarLote",
      "verificarBanco",
      "verificarCatalogo",
    ]);
  });
});
