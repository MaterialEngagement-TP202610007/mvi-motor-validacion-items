import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { origenDe, REGLAS } from "../../../src/nucleo/reglas/index.js";
import { IDS_REGLAS } from "../../../src/nucleo/tipos.js";

describe("registro de reglas", () => {
  it("contiene las nueve reglas en orden y la composicion al final", () => {
    assert.deepEqual(
      REGLAS.map((regla) => regla.id),
      [...IDS_REGLAS, "composicion-dimensiones"],
    );
  });

  it("distingue el origen bibliografico del origen en el instrumento", () => {
    for (const id of IDS_REGLAS) {
      assert.equal(origenDe(id), "literatura");
    }
    assert.equal(origenDe("composicion-dimensiones"), "instrumento");
  });
});
