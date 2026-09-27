import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { comoLista, entradasSinEditar, validarEtiquetas, type ItemEtiquetado } from "../../bench/evaluacion/conjuntos.js";
import { bancoSintetico } from "../apoyo/evaluacion.js";

const aprobados = bancoSintetico() as ItemEtiquetado[];
const porId = new Map(aprobados.map((a) => [a.id!, a]));

describe("validarEtiquetas", () => {
  it("acepta negativos con una regla conocida y un item de origen aprobado", () => {
    const n = { ...aprobados[0]!, id: "n1", reglasVioladas: ["exclusividad-opciones"], itemOrigen: "s1" };
    assert.deepEqual(validarEtiquetas([n], new Set(porId.keys())), []);
  });

  it("reporta cada problema de etiqueta con el id", () => {
    const base = aprobados[0]!;
    const errores = validarEtiquetas(
      [
        { ...base, id: "a", reglasVioladas: [], itemOrigen: "s1" },
        { ...base, id: "b", reglasVioladas: ["regla-inventada"], itemOrigen: "s1" },
        { ...base, id: "c", reglasVioladas: ["longitud-enunciado"], itemOrigen: "s99" },
        { ...base, id: "c", reglasVioladas: ["longitud-enunciado", "vocabulario-nivel"], itemOrigen: "s1" },
      ],
      new Set(porId.keys()),
    );
    assert.deepEqual(errores, [
      "a: reglasVioladas debe tener exactamente una regla",
      'b: regla desconocida "regla-inventada"',
      'c: itemOrigen "s99" no es un item aprobado',
      "c: id repetido",
      "c: reglasVioladas debe tener exactamente una regla",
    ]);
  });
});

describe("entradasSinEditar", () => {
  const entrada = (cambios: Partial<ItemEtiquetado>): ItemEtiquetado => ({
    ...aprobados[1]!,
    id: "np-1",
    reglasVioladas: ["vocabulario-nivel"],
    itemOrigen: "s2",
    manipulacion: "",
    ...cambios,
  });

  it("marca las entradas sin manipulacion descrita o con el texto del item base", () => {
    const sinDescribir = entrada({ id: "np-1" });
    const sinCambiarTexto = entrada({ id: "np-2", manipulacion: "cambio una palabra" });
    const editada = entrada({ id: "np-3", manipulacion: "cambio una palabra", enunciado: "¿Como prefieres repasar un capitulo extenso del libro?" });
    assert.deepEqual(entradasSinEditar([sinDescribir, sinCambiarTexto, editada], porId), ["np-1", "np-2"]);
  });
});

describe("comoLista", () => {
  it("exige una lista de objetos", () => {
    assert.throws(() => comoLista({ items: [] }, "x.json"), /x.json: se esperaba una lista de items/);
  });
});
