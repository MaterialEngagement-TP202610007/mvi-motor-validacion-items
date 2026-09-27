import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { medirLatencia } from "../../bench/evaluacion/latencia.js";
import { itemBase } from "../apoyo/reglas.js";
import { levantar, TOKEN } from "../apoyo/servidor.js";

describe("medirLatencia", () => {
  it("mide la primera peticion aparte y cada tamano de lote", async () => {
    const s = await levantar();
    try {
      const resultado = await medirLatencia({ url: s.url, token: TOKEN, items: [itemBase()], tamanos: [1, 3], repeticiones: 4, calentamiento: 1 });
      assert.ok(resultado.primera > 0);
      assert.deepEqual(resultado.porTamano.map((m) => [m.tamano, m.muestras.length]), [[1, 4], [3, 4]]);
      assert.ok(resultado.porTamano.every((m) => m.muestras.every((x) => x > 0)));
    } finally {
      await s.cerrar();
    }
  });

  it("falla con el estado y el cuerpo si el servicio no responde 200", async () => {
    const s = await levantar();
    try {
      await assert.rejects(
        medirLatencia({ url: s.url, token: "otro", items: [itemBase()], tamanos: [1], repeticiones: 1, calentamiento: 0 }),
        /POST \/validar respondio 401/,
      );
    } finally {
      await s.cerrar();
    }
  });
});
