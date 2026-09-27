import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { interpretarBarrido, rango, valoresHomogeneidad, valoresPorDefecto } from "../../bench/evaluacion/barrido.js";
import { aCsv } from "../../bench/evaluacion/csv.js";
import { cuantil, resumir } from "../../bench/evaluacion/estadistica.js";
import { aplicarProvisionales, interpretarProvisional } from "../../bench/evaluacion/provisionales.js";
import { resumirLatencia } from "../../bench/evaluacion/latencia.js";

describe("estadistica", () => {
  it("interpola linealmente los cuantiles", () => {
    const o = [1, 2, 3, 4];
    assert.equal(cuantil(o, 0), 1);
    assert.equal(cuantil(o, 0.5), 2.5);
    assert.equal(cuantil(o, 0.25), 1.75);
    assert.equal(cuantil(o, 1), 4);
    assert.throws(() => cuantil([], 0.5), /lista vacia/);
  });

  it("resume una lista sin importar su orden", () => {
    assert.deepEqual(resumir([5, 1, 3]), { n: 3, min: 1, q1: 2, mediana: 3, q3: 4, max: 5, media: 3 });
  });

  it("resume la latencia con percentiles", () => {
    const r = resumirLatencia(Array.from({ length: 101 }, (_, i) => i));
    assert.deepEqual([r.n, r.min, r.p50, r.p90, r.p95, r.p99, r.max, r.media], [101, 0, 50, 90, 95, 99, 100, 50]);
  });
});

describe("csv", () => {
  it("escapa comas, comillas y saltos de linea, y deja vacio el null", () => {
    const texto = aCsv(["a", "b", "c", "d"], [["simple", 'con "comillas"', "uno, dos", null], ["linea\nnueva", 0.5, true, "x"]]);
    assert.equal(texto, 'a,b,c,d\nsimple,"con ""comillas""","uno, dos",\n"linea\nnueva",0.5,true,x\n');
  });
});

describe("barrido", () => {
  it("genera rangos sin errores de redondeo acumulados", () => {
    assert.deepEqual(rango(0.05, 0.3, 0.05), [0.05, 0.1, 0.15, 0.2, 0.25, 0.3]);
    assert.equal(rango(0.05, 1, 0.05).length, 20);
    assert.throws(() => rango(0.5, 0.1, 0.05), /rango invalido/);
  });

  it("para homogeneidad solo usa los valores k/n alcanzables", () => {
    assert.deepEqual(valoresHomogeneidad(4), [0.5, 0.75, 1]);
    assert.deepEqual(valoresHomogeneidad(3), [0.6667, 1]);
    assert.deepEqual(valoresPorDefecto("homogeneidad-opciones", 4), [0.5, 0.75, 1]);
  });

  it("acepta la regla por alias o por id", () => {
    assert.deepEqual(interpretarBarrido("R7=0.1:0.3:0.1"), { regla: "exclusividad-opciones", valores: [0.1, 0.2, 0.3] });
    assert.equal(interpretarBarrido("independencia-banco=0.5:0.5:0.1").regla, "independencia-banco");
    assert.throws(() => interpretarBarrido("R7=0.1:0.3"), /mal formado/);
    assert.throws(() => interpretarBarrido("R0=0.1:0.3:0.1"), /regla desconocida/);
  });
});

describe("provisionales", () => {
  const catalogo = () => ({
    reglas: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ id: ["longitud-enunciado", "legibilidad-nivel", "vocabulario-nivel", "redaccion-positiva", "longitud-opciones", "homogeneidad-opciones", "exclusividad-opciones", "independencia-banco", "correspondencia-dimension"][n - 1]!, umbral: n >= 5 && n <= 8 ? "PENDIENTE" : 1 })),
    banco: [{ umbral: "PENDIENTE", parametros: { minimoItems: 20 } }],
  });

  it("exige un valor para cada umbral PENDIENTE y los nombra", () => {
    assert.throws(() => aplicarProvisionales(catalogo(), new Map([["R5", 0.5]])), /sin valor provisional: R6, R7, R8, banco-umbral/);
  });

  it("aplica los provisionales a una copia y registra cuales uso", () => {
    const original = catalogo();
    const { catalogo: aplicado, usados } = aplicarProvisionales(original, new Map([["R5", 0.5], ["R6", 0.75], ["R7", 0.6], ["R8", 0.4], ["banco-umbral", 0.5], ["banco-minimo", 99]]));
    const c = aplicado as ReturnType<typeof catalogo>;
    assert.deepEqual(c.reglas.slice(4, 8).map((r) => r.umbral), [0.5, 0.75, 0.6, 0.4]);
    assert.equal(c.banco[0]!.parametros.minimoItems, 20);
    assert.deepEqual(usados.map(([k]) => k), ["R5", "R6", "R7", "R8", "banco-umbral"]);
    assert.equal(original.reglas[4]!.umbral, "PENDIENTE");
  });

  it("interpreta clave=valor y rechaza claves desconocidas", () => {
    assert.deepEqual(interpretarProvisional("banco-minimo=30"), ["banco-minimo", 30]);
    assert.throws(() => interpretarProvisional("R9=1"), /mal formado/);
  });
});
