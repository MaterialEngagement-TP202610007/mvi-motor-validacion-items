import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ErrorJson, interpretarJson } from "../../src/nucleo/json.js";

function errorDe(texto: string, profundidadMaxima?: number): ErrorJson {
  try {
    interpretarJson(texto, profundidadMaxima === undefined ? {} : { profundidadMaxima });
  } catch (error) {
    assert.ok(error instanceof ErrorJson);
    return error;
  }
  assert.fail(`se esperaba un error al interpretar ${texto}`);
}

describe("interpretarJson: documentos validos", () => {
  const documentos = [
    "null",
    "true",
    "false",
    "0",
    "-0.5",
    "12e3",
    "1.5E-2",
    '""',
    '"texto con \\"comillas\\", \\\\ y \\/ \\b\\f\\n\\r\\t"',
    '"\\u00e1rbol \\ud83d\\ude00"',
    "[]",
    "{}",
    ' \n\t{ "a" : [ 1 , { "b" : null } ] , "c" : "ñandú" } \r\n',
    '[[[[["profundo"]]]]]',
  ];
  for (const documento of documentos) {
    it(`coincide con JSON.parse en ${JSON.stringify(documento)}`, () => {
      assert.deepEqual(interpretarJson(documento), JSON.parse(documento));
    });
  }

  it("guarda __proto__ como propiedad propia sin alterar el prototipo", () => {
    const resultado = interpretarJson('{"__proto__": {"x": 1}}') as Record<string, unknown>;
    assert.ok(Object.hasOwn(resultado, "__proto__"));
    assert.equal(Object.getPrototypeOf(resultado), Object.prototype);
  });
});

describe("interpretarJson: errores", () => {
  const casos: ReadonlyArray<readonly [string, string, number, number]> = [
    ["", "fin inesperado", 1, 1],
    ['{"a": 1,}', "se esperaba una clave", 1, 9],
    ["[1, 2,]", "caracter inesperado", 1, 7],
    ['{"a" 1}', "se esperaba ':'", 1, 6],
    ['{"a": 1 "b": 2}', "se esperaba ',' o '}'", 1, 9],
    ["[1 2]", "se esperaba ',' o ']'", 1, 4],
    ['"abierta', "cadena sin cerrar", 1, 1],
    ['"con\tcontrol"', "caracter de control", 1, 5],
    ['"\\x"', "secuencia de escape invalida", 1, 2],
    ['"\\u12G4"', "secuencia \\u invalida", 1, 2],
    ["-", "numero mal formado", 1, 1],
    ["01", "contenido sobrante", 1, 2],
    ["tru", "valor no reconocido", 1, 1],
    ["{} {}", "contenido sobrante", 1, 4],
    ["'simple'", "caracter inesperado", 1, 1],
  ];
  for (const [texto, detalle, linea, columna] of casos) {
    it(`${JSON.stringify(texto)}: ${detalle}`, () => {
      const error = errorDe(texto);
      assert.match(error.detalle, new RegExp(escaparRegExp(detalle)));
      assert.deepEqual([error.linea, error.columna], [linea, columna]);
    });
  }

  it("rechaza claves duplicadas senalando la segunda aparicion", () => {
    const error = errorDe('{\n  "umbral": 1,\n  "umbral": 2\n}');
    assert.equal(error.detalle, 'clave duplicada "umbral"');
    assert.deepEqual([error.linea, error.columna], [3, 3]);
  });

  it("calcula linea y columna en documentos de varias lineas", () => {
    const error = errorDe('{\n  "a": 1\n  "b": 2\n}');
    assert.deepEqual([error.linea, error.columna], [3, 3]);
  });

  it("limita la profundidad de anidamiento", () => {
    assert.deepEqual(interpretarJson("[[[]]]", { profundidadMaxima: 3 }), [[[]]]);
    assert.match(errorDe("[[[[]]]]", 3).detalle, /anidamiento superior a 3/);
  });

  it("incluye linea y columna en el mensaje", () => {
    assert.equal(errorDe("[1 2]").message, "se esperaba ',' o ']' (linea 1, columna 4)");
  });
});

function escaparRegExp(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
