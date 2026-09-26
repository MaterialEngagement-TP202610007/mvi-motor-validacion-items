import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validarEntradaBanco, validarEntradaLote } from "../../src/nucleo/entrada.js";
import type { ErrorCampo } from "../../src/nucleo/validacion.js";
import { catalogoPrueba, itemBase } from "../apoyo/reglas.js";

const catalogo = catalogoPrueba();

// Las pruebas construyen entradas invalidas como JSON arbitrario.
type EntradaMutable = any;

function lote(): EntradaMutable {
  return JSON.parse(JSON.stringify({ items: [itemBase({ id: "q1" }), itemBase({ nivel: 7 })] }));
}

function errores(valor: unknown): Array<[string, string]> {
  const resultado = validarEntradaLote(valor, catalogo);
  assert.equal(resultado.ok, false, "se esperaba que la entrada se rechazara");
  return resultado.ok ? [] : resultado.errores.map((e: ErrorCampo) => [e.ruta, e.mensaje]);
}

describe("validarEntradaLote", () => {
  it("acepta un lote valido y completa el banco vacio", () => {
    const resultado = validarEntradaLote(lote(), catalogo);
    assert.ok(resultado.ok);
    assert.equal(resultado.entrada.items.length, 2);
    assert.equal(resultado.entrada.items[0]?.id, "q1");
    assert.equal(Object.hasOwn(resultado.entrada.items[1]!, "id"), false);
    assert.deepEqual(resultado.entrada.banco, []);
    assert.deepEqual(resultado.avisos, []);
  });

  it("rechaza una raiz que no es objeto y un lote sin items", () => {
    assert.deepEqual(errores([]), [["", "se esperaba un objeto, se recibio una lista"]]);
    assert.deepEqual(errores({}), [["items", "campo requerido ausente"]]);
    assert.deepEqual(errores({ items: [] }), [["items", "la lista esta vacia"]]);
  });

  it("exige un enunciado con al menos una palabra", () => {
    const e = lote();
    e.items[0].enunciado = "¿? 3";
    assert.deepEqual(errores(e), [["items[0].enunciado", "el enunciado no contiene ninguna palabra"]]);
  });

  it("exige opciones no vacias con texto", () => {
    const e = lote();
    e.items[0].opciones = [];
    e.items[1].opciones[1].texto = "...";
    assert.deepEqual(errores(e), [
      ["items[0].opciones", "la lista esta vacia"],
      ["items[1].opciones[1].texto", "la opcion no contiene ninguna palabra"],
    ]);
  });

  it("rechaza dimensiones distintas de V, A y K", () => {
    const e = lote();
    e.items[0].opciones[2].dimension = "R";
    e.items[1].dimensionDeclarada = "visual";
    assert.deepEqual(errores(e), [
      ["items[0].opciones[2].dimension", 'se esperaba "V", "A" o "K", se recibio el texto "R"'],
      ["items[1].dimensionDeclarada", 'se esperaba "V", "A" o "K", se recibio el texto "visual"'],
    ]);
  });

  it("rechaza niveles que no estan en el catalogo y lista los validos", () => {
    const e = lote();
    e.items[0].nivel = 5;
    e.items[1].nivel = "6";
    assert.deepEqual(errores(e), [
      ["items[0].nivel", "el nivel 5 no esta definido en el catalogo (niveles: 6, 7)"],
      ["items[1].nivel", 'se esperaba un numero, se recibio el texto "6"'],
    ]);
  });

  it("comprueba el tipo del id y del banco", () => {
    const e = lote();
    e.items[0].id = 3;
    e.banco = ["¿Que haces?", ""];
    assert.deepEqual(errores(e), [
      ["items[0].id", "se esperaba texto, se recibio el numero 3"],
      ["banco[1]", "texto vacio"],
    ]);
  });

  it("ignora y avisa los campos desconocidos con su ruta", () => {
    const e = lote();
    e.generador = "prueba";
    e.items[0].modelo = "x";
    e.items[0].temperatura = 0.7;
    e.items[1].opciones[0].peso = 1;
    const resultado = validarEntradaLote(e, catalogo);
    assert.ok(resultado.ok);
    assert.deepEqual(
      resultado.avisos.map((a) => [a.ruta, a.mensaje]),
      [
        ["generador", "campo desconocido, se ignora"],
        ["items[0].modelo", "campo desconocido, se ignora"],
        ["items[0].temperatura", "campo desconocido, se ignora"],
        ["items[1].opciones[0].peso", "campo desconocido, se ignora"],
      ],
    );
    assert.equal(Object.hasOwn(resultado.entrada.items[0]!, "modelo"), false);
    assert.equal(Object.hasOwn(resultado.entrada.items[1]!.opciones[0]!, "peso"), false);
  });

  it("trata PENDIENTE como un texto mas", () => {
    const e = lote();
    e.items[0].enunciado = "PENDIENTE";
    assert.ok(validarEntradaLote(e, catalogo).ok);
  });
});

describe("validarEntradaBanco", () => {
  it("solo exige las dimensiones", () => {
    const resultado = validarEntradaBanco({
      items: [{ dimensionDeclarada: "V", opciones: [{ dimension: "V" }, { dimension: "A" }] }],
    });
    assert.ok(resultado.ok);
    assert.deepEqual(resultado.entrada.items[0], {
      dimensionDeclarada: "V",
      opciones: [{ dimension: "V" }, { dimension: "A" }],
    });
  });

  it("acepta los items completos de validar sin comprobar el nivel contra el catalogo", () => {
    assert.ok(validarEntradaBanco({ items: [itemBase({ id: "q1", nivel: 99 })] }).ok);
  });

  it("comprueba el tipo de los campos opcionales si vienen", () => {
    const resultado = validarEntradaBanco({
      items: [{ dimensionDeclarada: "V", enunciado: 3, nivel: 6.5, opciones: [{ dimension: "V", texto: [] }] }],
    });
    assert.ok(!resultado.ok);
    assert.deepEqual(
      resultado.errores.map((e) => e.ruta),
      ["items[0].enunciado", "items[0].opciones[0].texto", "items[0].nivel"],
    );
  });

  it("exige dimensionDeclarada y la dimension de cada opcion", () => {
    const resultado = validarEntradaBanco({ items: [{ opciones: [{ texto: "Ver" }] }] });
    assert.ok(!resultado.ok);
    assert.deepEqual(
      resultado.errores.map((e) => [e.ruta, e.mensaje]),
      [
        ["items[0].opciones[0].dimension", "campo requerido ausente"],
        ["items[0].dimensionDeclarada", "campo requerido ausente"],
      ],
    );
  });

  it("rechaza un banco vacio y avisa los campos desconocidos", () => {
    assert.ok(!validarEntradaBanco({ items: [] }).ok);
    const resultado = validarEntradaBanco({ items: [{ dimensionDeclarada: "A", intento: 2, opciones: [{ dimension: "A" }] }] });
    assert.ok(resultado.ok);
    assert.deepEqual(resultado.avisos.map((a) => a.ruta), ["items[0].intento"]);
  });
});
