import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describirReglas } from "../../src/nucleo/descripcion.js";
import { IDS_COMPROBACION } from "../../src/nucleo/tipos.js";
import { catalogoPrueba } from "../apoyo/reglas.js";

describe("describirReglas", () => {
  const descripcion = describirReglas(catalogoPrueba());

  it("incluye version, opciones por item, marcadores y niveles", () => {
    assert.equal(descripcion.version, "prueba");
    assert.equal(descripcion.opcionesPorItem, 4);
    assert.deepEqual(descripcion.marcadores.V, ["ver", "mirar", "imagen"]);
    assert.deepEqual(descripcion.niveles.map((n) => n.nivel), [6, 7]);
  });

  it("describe las nueve reglas y la composicion en orden", () => {
    assert.deepEqual(descripcion.reglas.map((r) => r.id), [...IDS_COMPROBACION]);
    const r3 = descripcion.reglas[2];
    assert.deepEqual([r3?.umbral, r3?.severidad, r3?.fuente], [0, "bloqueante", "prueba"]);
    assert.deepEqual(descripcion.reglas[6]?.parametros, { medida: "solapamiento" });
  });

  it("indica que R1 y R2 toman el limite de cada nivel", () => {
    assert.equal(descripcion.reglas[0]?.umbral, "maxPalabrasEnunciado de cada nivel");
    assert.equal(descripcion.reglas[1]?.umbral, "rangoLegibilidad de cada nivel");
  });

  it("distingue el origen de cada comprobacion", () => {
    const origenes = Object.fromEntries(descripcion.reglas.map((r) => [r.id, r.origen]));
    assert.equal(origenes["composicion-dimensiones"], "instrumento");
    assert.ok(descripcion.reglas.slice(0, 9).every((r) => r.origen === "literatura"));
    assert.equal(
      descripcion.reglas[9]?.fuente,
      "Diseno del instrumento; no deriva de la literatura de construccion de items",
    );
  });

  it("expone los fundamentos de la lengua con su fuente", () => {
    assert.deepEqual(
      descripcion.fundamentosLengua.map((f) => [f.tema, f.fuente]),
      [
        ["silabeo", "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2010). Ortografia de la lengua espanola. Madrid: Espasa"],
        ["legibilidad", "formula de Fernandez Huerta (1959)"],
        ["listas-funcionales", "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa"],
        ["concordancia-negativa", "Real Academia Espanola y Asociacion de Academias de la Lengua Espanola (2009). Nueva gramatica de la lengua espanola. Madrid: Espasa"],
      ],
    );
  });

  it("describe la verificacion de banco aparte", () => {
    assert.deepEqual(descripcion.banco, [
      {
        id: "distribucion-posicional",
        descripcion: "prueba",
        umbral: 0.5,
        severidad: "advertencia",
        fuente: "prueba",
        parametros: { minimoItems: 10 },
        origen: "literatura",
      },
    ]);
  });
});
