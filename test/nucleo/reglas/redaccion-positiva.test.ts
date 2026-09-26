import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { negacionesPorClausula, redaccionPositiva } from "../../../src/nucleo/reglas/redaccion-positiva.js";
import { conjuntoNormalizado } from "../../../src/nucleo/reglas/index.js";
import { catalogoPrueba, conTextos, itemBase, medir, reglaCruda } from "../../apoyo/reglas.js";

const parametros = catalogoPrueba().reglas["redaccion-positiva"].parametros;
const listas = {
  negadores: conjuntoNormalizado(parametros.negadores),
  terminosNegativos: conjuntoNormalizado(parametros.terminosNegativos),
  conectores: conjuntoNormalizado(parametros.conectores),
};

describe("negacionesPorClausula", () => {
  const casos: ReadonlyArray<readonly [string, number]> = [
    ["Me gusta leer", 0],
    ["No hago nada", 1],
    ["NO lo sé", 1],
    ["Nunca hago nada", 1],
    ["Nadie dijo nada", 1],
    ["No leo ni escribo", 1],
    ["Ni leo ni escribo", 1],
    ["No creo que nadie venga", 1],
    ["¿No crees que no es útil?", 2],
    ["No me gusta si no hay imágenes", 1],
    ["No leo, no escribo", 1],
    ["No leo y no escribo", 1],
    ["Nadie no vino", 2],
  ];
  for (const [texto, esperado] of casos) {
    it(`${JSON.stringify(texto)}: ${esperado}`, () => {
      assert.equal(negacionesPorClausula(texto, listas), esperado);
    });
  }
});

describe("redaccion-positiva", () => {
  it("no dispara sin negaciones y conserva la severidad del catalogo", () => {
    const medicion = medir(redaccionPositiva, itemBase());
    assert.deepEqual(
      [medicion.dispara, medicion.valorMedido, medicion.umbral, medicion.severidad],
      [false, 0, 2, "bloqueante"],
    );
  });

  it("advierte la negacion simple en una opcion", () => {
    const medicion = medir(redaccionPositiva, conTextos(["Ver imagenes", "No leer nada"]));
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.severidad], [true, 1, "advertencia"]);
    assert.match(medicion.mensaje, /negacion simple en opcion 2 \(1\)/);
  });

  it("no trata la concordancia negativa del enunciado como doble negacion", () => {
    const medicion = medir(redaccionPositiva, itemBase({ enunciado: "¿Que no te gusta hacer nunca en clase?" }));
    assert.deepEqual([medicion.valorMedido, medicion.severidad], [1, "advertencia"]);
  });

  it("bloquea la doble negacion dentro de una clausula", () => {
    const medicion = medir(redaccionPositiva, itemBase({ enunciado: "¿No crees que no es util ver videos?" }));
    assert.deepEqual([medicion.dispara, medicion.valorMedido, medicion.severidad], [true, 2, "bloqueante"]);
    assert.match(medicion.mensaje, /doble negacion en una misma clausula/);
  });

  it("bloquea el cruce de enunciado negado con opcion negada", () => {
    const item = conTextos(["Ver imagenes", "No leer", "Escuchar", "Hacer"], { enunciado: "¿Que no prefieres hacer?" });
    const medicion = medir(redaccionPositiva, item);
    assert.deepEqual([medicion.valorMedido, medicion.severidad], [2, "bloqueante"]);
    assert.match(medicion.mensaje, /entre el enunciado negado y opcion 2 negada/);
  });

  it("con umbral 3 una doble negacion queda como advertencia", () => {
    const catalogo = catalogoPrueba((c) => {
      reglaCruda(c, "redaccion-positiva").umbral = 3;
    });
    const medicion = medir(redaccionPositiva, itemBase({ enunciado: "¿No crees que no es util?" }), { catalogo });
    assert.deepEqual([medicion.valorMedido, medicion.umbral, medicion.severidad], [2, 3, "advertencia"]);
  });
});
