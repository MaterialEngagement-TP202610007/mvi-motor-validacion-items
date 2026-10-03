import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { medirLote, validarLote } from "../../src/nucleo/motor.js";
import { IDS_COMPROBACION, type Item } from "../../src/nucleo/tipos.js";
import { catalogoPrueba, conTextos, itemBase, reglaCruda } from "../apoyo/reglas.js";

const vocabulario = [
  "como", "prefieres", "aprender", "un", "tema", "nuevo", "ver", "imagenes", "del", "mirar", "video",
  "videos", "escuchar", "una", "explicacion", "hacer", "experimento", "no", "que", "haces", "recreo",
];
// R6 como advertencia, igual que en el catalogo por defecto, para probar que una
// advertencia no rechaza el item.
const catalogo = catalogoPrueba((c) => {
  for (const nivel of c.niveles) {
    nivel.vocabulario = vocabulario;
  }
  c.reglas.find((r: { id: string }) => r.id === "homogeneidad-opciones").severidad = "advertencia";
});

function validar(items: readonly Item[], banco?: readonly string[]) {
  const resultado = validarLote({ items, ...(banco !== undefined && { banco }) }, catalogo);
  assert.ok(resultado.ok, JSON.stringify(resultado));
  return resultado.valor;
}

function disparaIndependencia(items: readonly Item[]): boolean[] {
  return validar(items).resultados.map((r) => r.violaciones.some((v) => v.reglaId === "independencia-banco"));
}

describe("validarLote", () => {
  it("aprueba un item que cumple todas las reglas", () => {
    const { resultados } = validar([itemBase({ id: "q1" })]);
    assert.deepEqual(resultados, [{ id: "q1", indice: 0, aprobado: true, violaciones: [] }]);
  });

  it("conserva el orden de los items y omite el id si no vino", () => {
    const { resultados } = validar([
      itemBase({ id: "a" }),
      itemBase({ enunciado: "¿Que haces en el recreo?" }),
      itemBase({ id: "c", enunciado: "¿Como prefieres aprender?" }),
    ]);
    assert.deepEqual(
      resultados.map((r) => [r.indice, r.id]),
      [
        [0, "a"],
        [1, undefined],
        [2, "c"],
      ],
    );
    assert.equal(Object.hasOwn(resultados[1]!, "id"), false);
  });

  it("reporta cada violacion con su valor medido, umbral y severidad", () => {
    const item = itemBase({ enunciado: "¿Como prefieres aprender un tema nuevo y raro?" });
    const [resultado] = validar([item]).resultados;
    assert.deepEqual(resultado?.violaciones, [
      {
        reglaId: "vocabulario-nivel",
        mensaje: '1 palabra(s) fuera del vocabulario del nivel 6: "raro"',
        valorMedido: 1,
        umbral: 0,
        severidad: "bloqueante",
      },
    ]);
    assert.equal(resultado?.aprobado, false);
  });

  it("aprueba un item con palabras fuera del vocabulario dentro de la tolerancia de R3 y las lista", () => {
    const conTolerancia = catalogoPrueba((c) => {
      c.niveles[0].vocabulario = vocabulario;
      reglaCruda(c, "vocabulario-nivel").umbral = 2;
    });
    const items = [
      itemBase({ id: "dentro", enunciado: "¿Como prefieres aprender un tema nuevo y raro?" }),
      itemBase({ id: "fuera", enunciado: "¿Como prefieres aprender un tema nuevo raro y extrano?" }),
      itemBase({ id: "sobre", enunciado: "¿Como prefieres aprender un tema nuevo raro extrano y lejano?" }),
    ];
    // Un lote por item: R8 compara cada item con los anteriores del lote.
    const lotes = items.map((item) => validarLote({ items: [item] }, conTolerancia));
    assert.ok(lotes.every((lote) => lote.ok));
    const [dentro, limite, sobre] = lotes.map((lote) => (lote.ok ? lote.valor.resultados[0] : undefined));
    assert.deepEqual(dentro?.violaciones, [
      {
        reglaId: "vocabulario-nivel",
        mensaje: '1 palabra(s) fuera del vocabulario del nivel 6 (tolerancia 2): "raro"',
        valorMedido: 1,
        umbral: 2,
        severidad: "advertencia",
      },
    ]);
    assert.deepEqual([dentro?.aprobado, limite?.aprobado, sobre?.aprobado], [true, true, false]);
    assert.equal(sobre?.violaciones[0]?.severidad, "bloqueante");
    const resumen = validarLote({ items: [items[0]!] }, conTolerancia);
    assert.ok(resumen.ok);
    assert.deepEqual(resumen.valor.resumen.porRegla["vocabulario-nivel"], { bloqueantes: 0, advertencias: 1 });
  });

  it("no rechaza un item por advertencias", () => {
    // "No mirar videos" es negacion simple (R4) y empieza distinto que las demas opciones (R6).
    const item = conTextos(["Ver imagenes del tema", "No mirar videos"]);
    const [resultado] = validar([item]).resultados;
    assert.deepEqual(
      resultado?.violaciones.map((v) => [v.reglaId, v.severidad]),
      [
        ["redaccion-positiva", "advertencia"],
        ["homogeneidad-opciones", "advertencia"],
      ],
    );
    assert.equal(resultado?.aprobado, true);
  });

  it("compara cada item con los anteriores del lote: de dos casi identicos solo rechaza el segundo", () => {
    const repetido = "¿Como prefieres aprender un tema nuevo?";
    const disparos = disparaIndependencia([
      itemBase({ enunciado: repetido }),
      itemBase({ enunciado: "¿Que haces en el recreo?" }),
      itemBase({ enunciado: repetido }),
    ]);
    assert.deepEqual(disparos, [false, false, true]);
    const [, , tercero] = validar([
      itemBase({ enunciado: repetido }),
      itemBase({ enunciado: "¿Que haces en el recreo?" }),
      itemBase({ enunciado: repetido }),
    ]).resultados;
    assert.match(tercero?.violaciones[0]?.mensaje ?? "", /lote\[0\] \(1\)/);
  });

  it("compara con el banco recibido", () => {
    const { resultados } = validar([itemBase()], ["¿Que haces?", "¿Como prefieres aprender un tema nuevo?"]);
    assert.match(resultados[0]?.violaciones[0]?.mensaje ?? "", /banco\[1\] \(1\)/);
  });

  it("resume aprobados, rechazados y violaciones por regla separando severidades", () => {
    // UMBRAL ALTERADO A PROPOSITO: independencia-banco sube a 1 (solo dispara con enunciados
    // identicos) para que los tres enunciados parecidos de este lote no se rechacen entre si y
    // el resumen cuente solo las violaciones que esta prueba quiere medir. Esta prueba NO cubre
    // R8; su cobertura esta en las pruebas de comparacion con el lote y con el banco.
    const catalogoResumen = catalogoPrueba((c) => {
      for (const nivel of c.niveles) {
        nivel.vocabulario = vocabulario;
      }
      c.reglas.find((r: { id: string }) => r.id === "independencia-banco").umbral = 1;
      c.reglas.find((r: { id: string }) => r.id === "homogeneidad-opciones").severidad = "advertencia";
    });
    const resultado = validarLote(
      {
        items: [
          itemBase(),
          conTextos(["Ver imagenes del tema", "No mirar videos"], { enunciado: "¿Como prefieres aprender un tema?" }),
          itemBase({ enunciado: "¿Como prefieres aprender un tema nuevo y raro?" }),
        ],
      },
      catalogoResumen,
    );
    assert.ok(resultado.ok);
    const { resumen } = resultado.valor;
    assert.equal(resumen.total, 3);
    assert.equal(resumen.aprobados, 2);
    assert.equal(resumen.rechazados, 1);
    assert.deepEqual(Object.keys(resumen.porRegla), [...IDS_COMPROBACION]);
    assert.deepEqual(resumen.porRegla["redaccion-positiva"], { bloqueantes: 0, advertencias: 1 });
    assert.deepEqual(resumen.porRegla["homogeneidad-opciones"], { bloqueantes: 0, advertencias: 1 });
    assert.deepEqual(resumen.porRegla["vocabulario-nivel"], { bloqueantes: 1, advertencias: 0 });
    assert.deepEqual(resumen.porRegla["composicion-dimensiones"], { bloqueantes: 0, advertencias: 0 });
  });

  it("propaga los errores de entrada sin evaluar", () => {
    const resultado = validarLote({ items: [] }, catalogo);
    assert.ok(!resultado.ok);
    assert.deepEqual(resultado.errores.map((e) => e.ruta), ["items"]);
  });

  it("propaga los avisos de campos desconocidos", () => {
    const resultado = validarLote({ items: [{ ...itemBase(), modelo: "x" }] }, catalogo);
    assert.ok(resultado.ok);
    assert.deepEqual(resultado.avisos.map((a) => a.ruta), ["items[0].modelo"]);
  });
});

describe("medirLote", () => {
  const items = [
    itemBase({ id: "q1" }),
    conTextos(["Ver imagenes del tema", "No mirar videos"]),
    conTextos(["Ver", "Oir", "Escuchar", "Tocar"], { enunciado: "¿Como prefieres aprender un tema nuevo y raro?" }),
  ];

  it("devuelve las diez mediciones de cada item, disparen o no", () => {
    const resultado = medirLote({ items }, catalogo);
    assert.ok(resultado.ok);
    for (const medido of resultado.valor) {
      assert.deepEqual(Object.keys(medido.mediciones), [...IDS_COMPROBACION]);
    }
    assert.equal(resultado.valor[0]?.id, "q1");
    assert.equal(resultado.valor[0]?.mediciones["longitud-enunciado"].valorMedido, 6);
  });

  it("es coherente con validarLote: cada medicion que dispara es una violacion y ninguna otra", () => {
    const medido = medirLote({ items }, catalogo);
    const validado = validarLote({ items }, catalogo);
    assert.ok(medido.ok && validado.ok);
    medido.valor.forEach((item, i) => {
      const disparadas = IDS_COMPROBACION.filter((id) => item.mediciones[id].dispara);
      assert.deepEqual(
        validado.valor.resultados[i]?.violaciones.map((v) => v.reglaId),
        disparadas,
      );
    });
  });
});
