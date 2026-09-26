import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cargarCatalogo, ErrorCatalogo, interpretarCatalogo } from "../../../src/nucleo/catalogo/cargador.js";
import { verificarCatalogo } from "../../../src/nucleo/catalogo/verificador.js";
import { IDS_REGLAS } from "../../../src/nucleo/tipos.js";
import { rutaRepo } from "../../apoyo/rutas.js";

function errorAlCargar(accion: () => unknown): ErrorCatalogo {
  try {
    accion();
  } catch (error) {
    assert.ok(error instanceof ErrorCatalogo, `se esperaba ErrorCatalogo, se obtuvo ${String(error)}`);
    return error;
  }
  assert.fail("se esperaba un ErrorCatalogo");
}

describe("cargarCatalogo", () => {
  it("carga un catalogo valido desde archivo", () => {
    const { catalogo, advertencias } = cargarCatalogo(rutaRepo("test/fixtures/catalogo-prueba.json"));
    assert.equal(catalogo.version, "prueba");
    assert.deepEqual(advertencias, []);
    assert.equal(catalogo.reglas["exclusividad-opciones"].umbral, 0.6);
    assert.deepEqual(
      catalogo.niveles.map((n) => n.nivel),
      [6, 7],
    );
  });

  it("informa el archivo y el codigo cuando no puede leerlo", () => {
    const ruta = rutaRepo("catalogos/no-existe.json");
    const error = errorAlCargar(() => cargarCatalogo(ruta));
    assert.equal(error.origen, ruta);
    assert.match(error.message, /no se pudo leer el archivo \(ENOENT\)/);
    assert.ok(error.message.includes(ruta));
  });
});

describe("interpretarCatalogo", () => {
  const textoBase = readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8");

  it("informa linea y columna de un JSON mal formado", () => {
    const error = errorAlCargar(() => interpretarCatalogo('{\n  "version": "x"\n  "marcadores": {}\n}', "cat.json"));
    assert.equal(
      error.message,
      "Catalogo invalido (cat.json), 1 error(es):\n  (raiz): se esperaba ',' o '}' (linea 3, columna 3) [json-mal-formado]",
    );
  });

  it("rechaza claves duplicadas", () => {
    const texto = textoBase.replace('"umbral": 0.6,', '"umbral": 0.6,\n      "umbral": 0.9,');
    const error = errorAlCargar(() => interpretarCatalogo(texto));
    assert.match(error.message, /clave duplicada "umbral"/);
  });

  it("acepta una marca de orden de bytes al inicio", () => {
    assert.equal(interpretarCatalogo(`\uFEFF${textoBase}`).catalogo.version, "prueba");
  });

  it("lista cada campo que falla con su ruta", () => {
    const c = JSON.parse(textoBase);
    c.opcionesPorItem = "tres";
    c.reglas[3].parametros = "PENDIENTE";
    const error = errorAlCargar(() => interpretarCatalogo(JSON.stringify(c), "cat.json"));
    assert.equal(error.hallazgos.length, 2);
    assert.equal(
      error.message,
      [
        "Catalogo invalido (cat.json), 2 error(es):",
        '  opcionesPorItem: se esperaba un numero, se recibio el texto "tres" [estructura]',
        "  reglas[3].parametros: valor PENDIENTE sin completar [pendiente]",
      ].join("\n"),
    );
  });
});

describe("catalogo por defecto vak-primaria.json", () => {
  const ruta = rutaRepo("catalogos/vak-primaria.json");
  const crudo = JSON.parse(readFileSync(ruta, "utf8"));

  it("solo falla por valores PENDIENTE, sin errores estructurales", () => {
    const error = errorAlCargar(() => cargarCatalogo(ruta));
    assert.ok(error.hallazgos.every((h) => h.tipo === "pendiente" && h.severidad === "error"));
    assert.deepEqual(
      error.hallazgos.map((h) => h.ruta),
      [
        "marcadores.V",
        "marcadores.A",
        "marcadores.K",
        "niveles[0].maxPalabrasEnunciado",
        "niveles[0].rangoLegibilidad.min",
        "niveles[0].rangoLegibilidad.max",
        "niveles[0].vocabulario",
        "niveles[1].maxPalabrasEnunciado",
        "niveles[1].rangoLegibilidad.min",
        "niveles[1].rangoLegibilidad.max",
        "niveles[1].vocabulario",
        "reglas[1].parametros.coeficientes.constante",
        "reglas[1].parametros.coeficientes.silabas",
        "reglas[1].parametros.coeficientes.frases",
        "reglas[4].umbral",
        "reglas[5].umbral",
        "reglas[6].umbral",
        "reglas[7].umbral",
        "banco[0].umbral",
        "banco[0].parametros.minimoItems",
      ],
    );
  });

  it("una vez completados los PENDIENTE solo advierte que R6 no es bloqueante", () => {
    // Valores ficticios solo para comprobar que todo lo ya definido en el catalogo es coherente.
    const c = JSON.parse(readFileSync(ruta, "utf8"));
    c.marcadores = { V: ["mirar"], A: ["escuchar"], K: ["tocar"] };
    for (const nivel of c.niveles) {
      nivel.maxPalabrasEnunciado = 30;
      nivel.rangoLegibilidad = { min: 10, max: 40 };
      nivel.vocabulario = ["clase"];
    }
    c.reglas[1].parametros.coeficientes = { constante: 100, silabas: 0.5, frases: 0.5 };
    for (const indice of [4, 5, 6, 7]) {
      c.reglas[indice].umbral = 0.5;
    }
    c.banco[0].umbral = 0.5;
    c.banco[0].parametros.minimoItems = 30;
    const resultado = verificarCatalogo(c);
    assert.deepEqual(
      resultado.hallazgos.map((h) => [h.tipo, h.ruta, h.severidad]),
      [["regla-no-bloqueante", "reglas[5].severidad", "advertencia"]],
    );
    assert.ok(resultado.valido);
  });

  it("contiene solo los niveles 6 y 7 con cuatro opciones por item", () => {
    assert.deepEqual(
      crudo.niveles.map((n: { nivel: number }) => n.nivel),
      [6, 7],
    );
    assert.equal(crudo.opcionesPorItem, 4);
  });

  it("usa solapamiento en exclusividad-opciones y jaccard en independencia-banco", () => {
    const medidas = Object.fromEntries(
      (crudo.reglas as Array<{ id: string; parametros: { medida?: string } }>).map((r) => [r.id, r.parametros.medida]),
    );
    assert.equal(medidas["exclusividad-opciones"], "solapamiento");
    assert.equal(medidas["independencia-banco"], "jaccard");
  });

  it("declara la verificacion de banco con su fuente literal y severidad de advertencia", () => {
    assert.deepEqual(
      crudo.banco.map((v: { id: string; fuente: string; severidad: string }) => [v.id, v.fuente, v.severidad]),
      [["distribucion-posicional", "Moreno, Martinez y Muniz (2015), directriz 9, cuestion 9.9", "advertencia"]],
    );
  });

  it("marca homogeneidad-opciones como advertencia y las demas reglas como bloqueantes", () => {
    for (const regla of crudo.reglas as Array<{ id: string; severidad: string }>) {
      const esperada = regla.id === "homogeneidad-opciones" ? "advertencia" : "bloqueante";
      assert.equal(regla.severidad, esperada, `severidad de ${regla.id}`);
    }
  });

  it("declara las nueve reglas con la fuente literal de cada una", () => {
    const fuentes: Record<string, string> = {
      "longitud-enunciado":
        "Haladyna, Downing y Rodriguez (2002), pautas 13 y 16; Moreno, Martinez y Muniz (2015), directriz 5",
      "legibilidad-nivel":
        "Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1; formula de Fernandez Huerta (1959)",
      "vocabulario-nivel": "Haladyna et al. (2002), pauta 8; Moreno et al. (2015), directriz 1",
      "redaccion-positiva": "Haladyna et al. (2002), pautas 17 y 27; Moreno et al. (2015), directrices 5 y 8",
      "longitud-opciones":
        "Haladyna et al. (2002), pauta 24; Moreno et al. (2015), directriz 9, cuestiones 9.6 y 9.8",
      "homogeneidad-opciones": "Haladyna et al. (2002), pauta 23; Moreno et al. (2015), directriz 9, cuestion 9.4",
      "exclusividad-opciones": "Haladyna et al. (2002), pauta 22; Moreno et al. (2015), directriz 9, cuestion 9.2",
      "independencia-banco": "Haladyna et al. (2002), pauta 4; Moreno et al. (2015), directriz 6, cuestion 6.1",
      "correspondencia-dimension":
        "Haladyna et al. (2002), pauta 1; Moreno et al. (2015), directriz 4, cuestion 4.1",
    };
    const reglas: Array<{ id: string; fuente: string }> = crudo.reglas;
    assert.deepEqual(
      reglas.map((r) => r.id),
      [...IDS_REGLAS],
    );
    for (const regla of reglas) {
      assert.equal(regla.fuente, fuentes[regla.id], `fuente de ${regla.id}`);
    }
  });
});
