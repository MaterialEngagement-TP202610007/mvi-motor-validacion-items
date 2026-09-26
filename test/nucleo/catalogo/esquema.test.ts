import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarEsquema, type ErrorCampo } from "../../../src/nucleo/catalogo/esquema.js";
import { rutaRepo } from "../../apoyo/rutas.js";

// Las pruebas manipulan el catalogo como JSON arbitrario para construir casos invalidos.
type CatalogoMutable = any;

function base(): CatalogoMutable {
  return JSON.parse(readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8"));
}

function errores(valor: unknown): readonly ErrorCampo[] {
  const resultado = validarEsquema(valor);
  assert.equal(resultado.ok, false, "se esperaba que el esquema rechazara el catalogo");
  return resultado.ok ? [] : resultado.errores;
}

function unicoError(valor: unknown): ErrorCampo {
  const lista = errores(valor);
  assert.equal(lista.length, 1, `se esperaba un solo error, hubo: ${JSON.stringify(lista)}`);
  return lista[0]!;
}

describe("validarEsquema: catalogo correcto", () => {
  it("acepta el catalogo de prueba y conserva sus valores", () => {
    const resultado = validarEsquema(base());
    assert.ok(resultado.ok);
    assert.equal(resultado.catalogo.version, "prueba");
    assert.equal(resultado.catalogo.opcionesPorItem, 4);
    assert.deepEqual(resultado.catalogo.marcadores.A, ["escuchar", "oir", "sonido"]);
    assert.deepEqual(resultado.catalogo.niveles[1]?.rangoLegibilidad, { min: 50, max: 85 });
    assert.equal(resultado.catalogo.reglas.length, 9);
    assert.equal(resultado.catalogo.reglas[5]?.severidad, "bloqueante");
  });

  it("deja pasar ausencias que corresponden al verificador", () => {
    const c = base();
    delete c.marcadores.K;
    delete c.niveles[0].vocabulario;
    delete c.niveles[0].rangoLegibilidad;
    delete c.niveles[1].maxPalabrasEnunciado;
    delete c.reglas[0].id;
    delete c.reglas[0].parametros;
    delete c.reglas[3].umbral;
    const resultado = validarEsquema(c);
    assert.ok(resultado.ok);
    assert.equal(resultado.catalogo.marcadores.K, undefined);
    assert.equal(Object.hasOwn(resultado.catalogo.niveles[0]!, "vocabulario"), false);
    assert.equal(Object.hasOwn(resultado.catalogo.reglas[0]!, "id"), false);
  });

  it("acepta listas vacias", () => {
    const c = base();
    c.marcadores.V = [];
    c.niveles = [];
    const resultado = validarEsquema(c);
    assert.ok(resultado.ok);
  });
});

describe("validarEsquema: errores estructurales", () => {
  it("rechaza una raiz que no es objeto", () => {
    assert.deepEqual(unicoError([]), { ruta: "", mensaje: "se esperaba un objeto, se recibio una lista", pendiente: false });
  });

  it("detecta campos requeridos ausentes", () => {
    const c = base();
    delete c.version;
    assert.deepEqual(unicoError(c), { ruta: "version", mensaje: "campo requerido ausente", pendiente: false });
  });

  it("detecta tipos incorrectos", () => {
    const c = base();
    c.opcionesPorItem = "4";
    assert.deepEqual(unicoError(c), {
      ruta: "opcionesPorItem",
      mensaje: 'se esperaba un numero, se recibio el texto "4"',
      pendiente: false,
    });
  });

  it("exige enteros donde corresponde", () => {
    const c = base();
    c.niveles[1].maxPalabrasEnunciado = 20.5;
    assert.equal(unicoError(c).ruta, "niveles[1].maxPalabrasEnunciado");
  });

  it("rechaza null en un campo numerico", () => {
    const c = base();
    c.reglas[6].umbral = null;
    assert.deepEqual(unicoError(c), {
      ruta: "reglas[6].umbral",
      mensaje: "se esperaba un numero, se recibio null",
      pendiente: false,
    });
  });

  it("rechaza campos desconocidos", () => {
    const c = base();
    c.reglas[0].umbrl = 3;
    assert.deepEqual(unicoError(c), { ruta: "reglas[0].umbrl", mensaje: "campo desconocido", pendiente: false });
  });

  it("rechaza dimensiones distintas de V, A y K en los marcadores", () => {
    const c = base();
    c.marcadores.R = ["leer"];
    assert.equal(unicoError(c).ruta, "marcadores.R");
  });

  it("rechaza severidades fuera de la union", () => {
    const c = base();
    c.reglas[2].severidad = "alta";
    assert.deepEqual(unicoError(c), {
      ruta: "reglas[2].severidad",
      mensaje: 'se esperaba "bloqueante" o "advertencia", se recibio el texto "alta"',
      pendiente: false,
    });
  });

  it("rechaza textos vacios", () => {
    const c = base();
    c.reglas[1].fuente = "   ";
    assert.deepEqual(unicoError(c), { ruta: "reglas[1].fuente", mensaje: "texto vacio", pendiente: false });
  });

  it("senala el elemento exacto de una lista", () => {
    const c = base();
    c.niveles[1].vocabulario[2] = 5;
    assert.equal(unicoError(c).ruta, "niveles[1].vocabulario[2]");
  });

  it("exige min y max en el rango de legibilidad", () => {
    const c = base();
    delete c.niveles[0].rangoLegibilidad.max;
    assert.equal(unicoError(c).ruta, "niveles[0].rangoLegibilidad.max");
  });

  it("exige que los parametros sean un objeto", () => {
    const c = base();
    c.reglas[4].parametros = ["palabras"];
    assert.equal(unicoError(c).ruta, "reglas[4].parametros");
  });

  it("acumula todos los errores en una sola pasada", () => {
    const c = base();
    c.version = 1;
    c.marcadores.V = "ver";
    c.niveles[0].nivel = "seis";
    c.reglas[8].severidad = "media";
    delete c.reglas[7].fuente;
    assert.deepEqual(
      errores(c).map((e) => e.ruta),
      ["version", "marcadores.V", "niveles[0].nivel", "reglas[7].fuente", "reglas[8].severidad"],
    );
  });
});

describe("validarEsquema: valores PENDIENTE", () => {
  it("reconoce PENDIENTE en campos numericos, listas, objetos y elementos", () => {
    const c = base();
    c.opcionesPorItem = "PENDIENTE";
    c.marcadores.K = "PENDIENTE";
    c.niveles[0].rangoLegibilidad = "PENDIENTE";
    c.niveles[1].vocabulario[0] = "PENDIENTE";
    const lista = errores(c);
    assert.ok(lista.every((e) => e.pendiente && e.mensaje === "valor PENDIENTE sin completar"));
    assert.deepEqual(
      lista.map((e) => e.ruta),
      ["marcadores.K", "opcionesPorItem", "niveles[0].rangoLegibilidad", "niveles[1].vocabulario[0]"],
    );
  });

  it("busca PENDIENTE a cualquier profundidad dentro de los parametros", () => {
    const c = base();
    c.reglas[1].parametros.coeficientes.silabas = "PENDIENTE";
    c.reglas[5].parametros.pronombres = ["yo", "PENDIENTE"];
    assert.deepEqual(
      errores(c).map((e) => [e.ruta, e.pendiente]),
      [
        ["reglas[1].parametros.coeficientes.silabas", true],
        ["reglas[5].parametros.pronombres[1]", true],
      ],
    );
  });

  it("no confunde la palabra pendiente en minusculas con el marcador", () => {
    const c = base();
    c.niveles[0].vocabulario.push("pendiente");
    assert.ok(validarEsquema(c).ok);
  });
});
