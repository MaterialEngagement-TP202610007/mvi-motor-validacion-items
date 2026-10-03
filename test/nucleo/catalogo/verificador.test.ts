import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verificarCatalogo } from "../../../src/nucleo/catalogo/verificador.js";
import type { Hallazgo, SeveridadHallazgo, TipoHallazgo } from "../../../src/nucleo/tipos.js";
import { rutaRepo } from "../../apoyo/rutas.js";

// Las pruebas manipulan el catalogo como JSON arbitrario para construir casos invalidos.
type CatalogoMutable = any;

function base(): CatalogoMutable {
  return JSON.parse(readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8"));
}

function regla(c: CatalogoMutable, id: string): CatalogoMutable {
  return c.reglas.find((r: { id: string }) => r.id === id);
}

function hallazgos(c: CatalogoMutable): readonly Hallazgo[] {
  return verificarCatalogo(c).hallazgos;
}

function resumen(lista: readonly Hallazgo[]): Array<[TipoHallazgo, string, SeveridadHallazgo]> {
  return lista.map((h) => [h.tipo, h.ruta, h.severidad]);
}

function unico(c: CatalogoMutable): Hallazgo {
  const lista = hallazgos(c);
  assert.equal(lista.length, 1, `se esperaba un hallazgo, hubo: ${JSON.stringify(lista, null, 2)}`);
  return lista[0]!;
}

function esperarUnico(c: CatalogoMutable, tipo: TipoHallazgo, ruta: string, severidad: SeveridadHallazgo): Hallazgo {
  const hallazgo = unico(c);
  assert.deepEqual([hallazgo.tipo, hallazgo.ruta, hallazgo.severidad], [tipo, ruta, severidad]);
  const resultado = verificarCatalogo(c);
  assert.equal(resultado.valido, severidad !== "error");
  assert.equal(resultado.catalogo === undefined, severidad === "error");
  return hallazgo;
}

describe("verificarCatalogo: catalogo coherente", () => {
  it("acepta el catalogo de prueba sin hallazgos y lo devuelve indexado por regla", () => {
    const resultado = verificarCatalogo(base());
    assert.deepEqual(resultado.hallazgos, []);
    assert.ok(resultado.valido);
    const catalogo = resultado.catalogo;
    assert.ok(catalogo !== undefined);
    assert.equal(catalogo.reglas["longitud-opciones"].umbral, 0.5);
    assert.equal(catalogo.reglas["longitud-opciones"].parametros.unidad, "palabras");
    assert.deepEqual(catalogo.reglas["legibilidad-nivel"].parametros.coeficientes, {
      constante: 200,
      silabas: 0.5,
      frases: 1,
    });
    assert.equal(catalogo.reglas["homogeneidad-opciones"].severidad, "bloqueante");
    assert.equal(catalogo.reglas["exclusividad-opciones"].parametros.medida, "solapamiento");
    assert.equal(catalogo.reglas["independencia-banco"].parametros.medida, "jaccard");
    assert.deepEqual(catalogo.marcadores.K, ["tocar", "hacer", "mover"]);
    assert.equal(catalogo.niveles[0]?.maxPalabrasEnunciado, 20);
  });

  it("acepta las reglas en cualquier orden", () => {
    const c = base();
    c.reglas.reverse();
    assert.deepEqual(hallazgos(c), []);
  });
});

describe("verificarCatalogo: errores del esquema", () => {
  it("convierte los errores estructurales y los PENDIENTE en hallazgos sin analizar mas", () => {
    const c = base();
    c.opcionesPorItem = "cuatro";
    c.niveles[0].vocabulario = "PENDIENTE";
    c.reglas[0].id = "inventada";
    assert.deepEqual(resumen(hallazgos(c)), [
      ["estructura", "opcionesPorItem", "error"],
      ["pendiente", "niveles[0].vocabulario", "error"],
    ]);
  });
});

describe("verificarCatalogo: ids de reglas", () => {
  it("detecta una regla sin id, que ademas deja la regla faltante", () => {
    const c = base();
    delete c.reglas[2].id;
    assert.deepEqual(resumen(hallazgos(c)), [
      ["id-ausente", "reglas[2]", "error"],
      ["regla-faltante", "reglas", "error"],
    ]);
  });

  it("detecta ids desconocidos", () => {
    const c = base();
    c.reglas.push({ ...c.reglas[0], id: "longitud-respuesta" });
    esperarUnico(c, "id-desconocido", "reglas[9].id", "error");
  });

  it("detecta ids duplicados senalando la primera definicion", () => {
    const c = base();
    c.reglas.push({ ...c.reglas[6] });
    const hallazgo = esperarUnico(c, "id-duplicado", "reglas[9].id", "error");
    assert.match(hallazgo.detalle, /ya esta definida en reglas\[6\]/);
  });

  it("detecta cada regla faltante", () => {
    const c = base();
    c.reglas.splice(7, 2);
    const lista = hallazgos(c);
    assert.deepEqual(
      lista.map((h) => [h.tipo, h.detalle]),
      [
        ["regla-faltante", 'falta la regla "independencia-banco"'],
        ["regla-faltante", 'falta la regla "correspondencia-dimension"'],
      ],
    );
  });
});

describe("verificarCatalogo: parametros", () => {
  it("exige el umbral en las reglas que lo usan", () => {
    const c = base();
    delete regla(c, "exclusividad-opciones").umbral;
    esperarUnico(c, "parametro-faltante", "reglas[6].umbral", "error");
  });

  it("exige cada parametro requerido", () => {
    const c = base();
    delete regla(c, "redaccion-positiva").parametros.conectores;
    esperarUnico(c, "parametro-faltante", "reglas[3].parametros.conectores", "error");
  });

  it("trata la ausencia completa de parametros como parametros faltantes", () => {
    const c = base();
    delete regla(c, "vocabulario-nivel").parametros;
    esperarUnico(c, "parametro-faltante", "reglas[2].parametros.palabrasFuncionales", "error");
  });

  it("acepta reglas sin parametros propios aunque no declaren el objeto", () => {
    const c = base();
    delete regla(c, "longitud-enunciado").parametros;
    delete regla(c, "correspondencia-dimension").parametros;
    assert.deepEqual(hallazgos(c), []);
  });

  it("exige coeficientes completos y numericos para la legibilidad", () => {
    const c = base();
    const coeficientes = regla(c, "legibilidad-nivel").parametros.coeficientes;
    delete coeficientes.frases;
    coeficientes.silabas = "0.5";
    assert.deepEqual(resumen(hallazgos(c)), [
      ["parametro-invalido", "reglas[1].parametros.coeficientes.silabas", "error"],
      ["parametro-faltante", "reglas[1].parametros.coeficientes.frases", "error"],
    ]);
  });

  it("exige minimoPalabras entero y positivo en legibilidad-nivel", () => {
    const c = base();
    regla(c, "legibilidad-nivel").parametros.minimoPalabras = 0;
    esperarUnico(c, "parametro-invalido", "reglas[1].parametros.minimoPalabras", "error");
    delete regla(c, "legibilidad-nivel").parametros.minimoPalabras;
    esperarUnico(c, "parametro-faltante", "reglas[1].parametros.minimoPalabras", "error");
  });

  it("rechaza listas vacias o con elementos que no son texto", () => {
    const c = base();
    regla(c, "homogeneidad-opciones").parametros.pronombres = [];
    regla(c, "homogeneidad-opciones").parametros.sufijosGerundio = ["ando", 3];
    assert.deepEqual(resumen(hallazgos(c)), [
      ["parametro-invalido", "reglas[5].parametros.pronombres", "error"],
      ["parametro-invalido", "reglas[5].parametros.sufijosGerundio", "error"],
    ]);
  });

  it("rechaza unidades de longitud desconocidas", () => {
    const c = base();
    regla(c, "longitud-opciones").parametros.unidad = "silabas";
    esperarUnico(c, "parametro-invalido", "reglas[4].parametros.unidad", "error");
  });

  it("acepta caracteres como unidad de longitud", () => {
    const c = base();
    regla(c, "longitud-opciones").parametros.unidad = "caracteres";
    assert.deepEqual(hallazgos(c), []);
  });

  it("exige la medida de similitud en R7 y R8", () => {
    const c = base();
    delete regla(c, "exclusividad-opciones").parametros.medida;
    regla(c, "independencia-banco").parametros.medida = "coseno";
    assert.deepEqual(resumen(hallazgos(c)), [
      ["parametro-faltante", "reglas[6].parametros.medida", "error"],
      ["parametro-invalido", "reglas[7].parametros.medida", "error"],
    ]);
  });

  it("permite elegir la medida de cada regla por separado", () => {
    const c = base();
    regla(c, "exclusividad-opciones").parametros.medida = "jaccard";
    regla(c, "independencia-banco").parametros.medida = "solapamiento";
    const resultado = verificarCatalogo(c);
    assert.deepEqual(resultado.hallazgos, []);
    assert.equal(resultado.catalogo?.reglas["exclusividad-opciones"].parametros.medida, "jaccard");
    assert.equal(resultado.catalogo?.reglas["independencia-banco"].parametros.medida, "solapamiento");
  });

  it("rechaza parametros que la regla no usa", () => {
    const c = base();
    regla(c, "independencia-banco").parametros.umbrl = 0.5;
    regla(c, "legibilidad-nivel").parametros.coeficientes.palabras = 1;
    assert.deepEqual(resumen(hallazgos(c)), [
      ["parametro-desconocido", "reglas[1].parametros.coeficientes.palabras", "error"],
      ["parametro-desconocido", "reglas[7].parametros.umbrl", "error"],
    ]);
  });

  it("advierte el umbral en reglas que toman sus limites del nivel", () => {
    const c = base();
    regla(c, "longitud-enunciado").umbral = 20;
    esperarUnico(c, "umbral-ignorado", "reglas[0].umbral", "advertencia");
  });
});

describe("verificarCatalogo: rangos de umbral", () => {
  const casos: ReadonlyArray<readonly [string, number, TipoHallazgo | null]> = [
    ["vocabulario-nivel", 0, null],
    ["vocabulario-nivel", -1, "umbral-fuera-de-rango"],
    ["vocabulario-nivel", 0.5, "umbral-fuera-de-rango"],
    ["redaccion-positiva", 2, null],
    ["redaccion-positiva", 1, "umbral-fuera-de-rango"],
    ["redaccion-positiva", 2.5, "umbral-fuera-de-rango"],
    ["longitud-opciones", 0, "umbral-fuera-de-rango"],
    ["longitud-opciones", 2.99, null],
    ["longitud-opciones", 3, "regla-inalcanzable"],
    ["homogeneidad-opciones", 1, null],
    ["homogeneidad-opciones", 1.01, "umbral-fuera-de-rango"],
    ["homogeneidad-opciones", 0.26, null],
    ["homogeneidad-opciones", 0.25, "regla-inalcanzable"],
    ["exclusividad-opciones", 1, null],
    ["exclusividad-opciones", 1.01, "regla-inalcanzable"],
    ["exclusividad-opciones", 0, "umbral-fuera-de-rango"],
    ["independencia-banco", 0.01, null],
    ["independencia-banco", 2, "regla-inalcanzable"],
    ["independencia-banco", -0.5, "umbral-fuera-de-rango"],
    ["correspondencia-dimension", 1, null],
    ["correspondencia-dimension", 0, "regla-inalcanzable"],
    ["correspondencia-dimension", 1.5, "umbral-fuera-de-rango"],
  ];
  for (const [id, umbral, tipo] of casos) {
    it(`${id} con umbral ${umbral}: ${tipo ?? "valido"}`, () => {
      const c = base();
      regla(c, id).umbral = umbral;
      const lista = hallazgos(c);
      if (tipo === null) {
        assert.deepEqual(lista, []);
      } else {
        assert.deepEqual(
          lista.map((h) => [h.tipo, h.severidad]),
          [[tipo, "error"]],
        );
        assert.match(lista[0]!.ruta, /^reglas\[\d\]\.umbral$/);
      }
    });
  }

  it("calcula la alcanzabilidad de R5 y R6 con el numero de opciones del catalogo", () => {
    const c = base();
    c.opcionesPorItem = 5;
    regla(c, "longitud-opciones").umbral = 3;
    regla(c, "homogeneidad-opciones").umbral = 0.21;
    assert.deepEqual(hallazgos(c), []);
    regla(c, "longitud-opciones").umbral = 4;
    regla(c, "homogeneidad-opciones").umbral = 0.2;
    assert.deepEqual(
      hallazgos(c).map((h) => h.tipo),
      ["regla-inalcanzable", "regla-inalcanzable"],
    );
  });
});

describe("verificarCatalogo: legibilidad y coeficientes", () => {
  it("advierte un limite superior que el indice nunca alcanza", () => {
    const c = base();
    c.niveles[0].rangoLegibilidad.max = 150;
    const hallazgo = esperarUnico(c, "regla-inalcanzable", "niveles[0].rangoLegibilidad.max", "advertencia");
    assert.match(hallazgo.detalle, /nunca supera 150/);
  });

  it("rechaza un minimo por encima del techo del indice", () => {
    const c = base();
    c.niveles[1].rangoLegibilidad = { min: 151, max: 160 };
    esperarUnico(c, "umbrales-contradictorios", "niveles[1].rangoLegibilidad.min", "error");
  });

  it("no calcula techo cuando algun coeficiente es negativo", () => {
    const c = base();
    regla(c, "legibilidad-nivel").parametros.coeficientes.frases = -1;
    c.niveles[0].rangoLegibilidad.max = 500;
    assert.deepEqual(hallazgos(c), []);
  });

  it("rechaza rangos con min mayor que max", () => {
    const c = base();
    c.niveles[0].rangoLegibilidad = { min: 80, max: 70 };
    esperarUnico(c, "umbrales-contradictorios", "niveles[0].rangoLegibilidad", "error");
  });
});

describe("verificarCatalogo: marcadores", () => {
  it("detecta dimensiones sin clave o con lista vacia", () => {
    const c = base();
    delete c.marcadores.A;
    c.marcadores.K = [];
    assert.deepEqual(resumen(hallazgos(c)), [
      ["dimension-sin-marcadores", "marcadores.A", "error"],
      ["dimension-sin-marcadores", "marcadores.K", "error"],
    ]);
  });

  it("detecta marcadores repetidos entre dimensiones sin distinguir mayusculas", () => {
    const c = base();
    c.marcadores.K.push("Mirar");
    const hallazgo = esperarUnico(c, "marcador-repetido", "marcadores.K[3]", "error");
    assert.match(hallazgo.detalle, /tambien es marcador de V \(marcadores\.V\[1\]\)/);
  });

  it("advierte marcadores repetidos dentro de la misma dimension", () => {
    const c = base();
    c.marcadores.V.push(" ver ");
    esperarUnico(c, "marcador-duplicado", "marcadores.V[3]", "advertencia");
  });

  it("advierte marcadores que tambien son palabras funcionales", () => {
    const c = base();
    c.marcadores.A.push("en");
    esperarUnico(c, "marcador-funcional", "marcadores.A[3]", "advertencia");
  });
});

describe("verificarCatalogo: niveles", () => {
  it("rechaza un catalogo sin niveles", () => {
    const c = base();
    c.niveles = [];
    esperarUnico(c, "sin-niveles", "niveles", "error");
  });

  it("detecta niveles duplicados", () => {
    const c = base();
    c.niveles[1].nivel = 6;
    esperarUnico(c, "nivel-duplicado", "niveles[1].nivel", "error");
  });

  it("detecta niveles sin maximo, sin rango o sin vocabulario", () => {
    const c = base();
    delete c.niveles[0].maxPalabrasEnunciado;
    delete c.niveles[0].rangoLegibilidad;
    c.niveles[1].vocabulario = [];
    assert.deepEqual(resumen(hallazgos(c)), [
      ["nivel-sin-maximo", "niveles[0].maxPalabrasEnunciado", "error"],
      ["nivel-sin-rango", "niveles[0].rangoLegibilidad", "error"],
      ["nivel-sin-vocabulario", "niveles[1].vocabulario", "error"],
    ]);
  });

  it("rechaza un maximo de palabras menor que 1", () => {
    const c = base();
    c.niveles[1].maxPalabrasEnunciado = 0;
    esperarUnico(c, "umbral-fuera-de-rango", "niveles[1].maxPalabrasEnunciado", "error");
  });

  it("advierte palabras repetidas en el vocabulario", () => {
    const c = base();
    c.niveles[0].vocabulario.push("CLASE");
    esperarUnico(c, "vocabulario-duplicado", "niveles[0].vocabulario[6]", "advertencia");
  });
});

describe("verificarCatalogo: categorias de homogeneidad y opciones por item", () => {
  it("advierte una palabra presente en dos categorias gramaticales", () => {
    const c = base();
    regla(c, "homogeneidad-opciones").parametros.pronombres.push("la");
    const hallazgo = esperarUnico(c, "categorias-solapadas", "reglas[5].parametros.pronombres[1]", "advertencia");
    assert.match(hallazgo.detalle, /tambien esta en determinantes/);
  });

  it("advierte una palabra presente en dos listas de negacion", () => {
    const c = base();
    regla(c, "redaccion-positiva").parametros.conectores.push("ni");
    const hallazgo = esperarUnico(c, "categorias-solapadas", "reglas[3].parametros.conectores[11]", "advertencia");
    assert.match(hallazgo.detalle, /tambien esta en terminosNegativos/);
  });

  it("exige al menos tres opciones por item", () => {
    const c = base();
    c.opcionesPorItem = 3;
    regla(c, "longitud-opciones").umbral = 1.5;
    assert.deepEqual(hallazgos(c), []);
    c.opcionesPorItem = 2;
    regla(c, "longitud-opciones").umbral = 0.5;
    esperarUnico(c, "opciones-insuficientes", "opcionesPorItem", "error");
  });
});

describe("verificarCatalogo: reglas neutralizables", () => {
  it("advierte una regla con severidad advertencia sin invalidar el catalogo", () => {
    const c = base();
    regla(c, "homogeneidad-opciones").severidad = "advertencia";
    const hallazgo = esperarUnico(c, "regla-no-bloqueante", "reglas[5].severidad", "advertencia");
    assert.match(hallazgo.detalle, /se evalua pero no puede rechazar items/);
  });

  it("advierte cada regla no bloqueante por separado", () => {
    const c = base();
    regla(c, "vocabulario-nivel").severidad = "advertencia";
    regla(c, "correspondencia-dimension").severidad = "advertencia";
    assert.deepEqual(resumen(hallazgos(c)), [
      ["regla-no-bloqueante", "reglas[2].severidad", "advertencia"],
      ["regla-no-bloqueante", "reglas[8].severidad", "advertencia"],
    ]);
  });

  it("advierte un umbral de vocabulario mayor que 0", () => {
    const c = base();
    regla(c, "vocabulario-nivel").umbral = 3;
    const hallazgo = esperarUnico(c, "umbral-permisivo", "reglas[2].umbral", "advertencia");
    assert.match(hallazgo.detalle, /hasta 3 palabras fuera del vocabulario se reportan como advertencia y no rechazan el item/);
  });

  it("advierte un umbral de redaccion positiva mayor que 2", () => {
    const c = base();
    regla(c, "redaccion-positiva").umbral = 3;
    const hallazgo = esperarUnico(c, "umbral-permisivo", "reglas[3].umbral", "advertencia");
    assert.match(hallazgo.detalle, /una doble negacion ya no bloquea/);
  });

  it("no inventa cota para R1 ni para el limite inferior de R2", () => {
    const c = base();
    c.niveles[0].maxPalabrasEnunciado = 100000;
    c.niveles[0].rangoLegibilidad = { min: -1000000, max: 90 };
    assert.deepEqual(hallazgos(c), []);
  });
});

describe("verificarCatalogo: seccion banco", () => {
  it("devuelve la verificacion de banco configurada", () => {
    const resultado = verificarCatalogo(base());
    assert.deepEqual(resultado.catalogo?.banco["distribucion-posicional"].parametros, { minimoItems: 10 });
    assert.equal(resultado.catalogo?.banco["distribucion-posicional"].umbral, 0.5);
  });

  it("exige la seccion banco", () => {
    const c = base();
    delete c.banco;
    esperarUnico(c, "estructura", "banco", "error");
  });

  it("detecta la verificacion faltante y los ids desconocidos", () => {
    const c = base();
    c.banco[0].id = "distribucion-temporal";
    assert.deepEqual(
      hallazgos(c).map((h) => [h.tipo, h.ruta, h.detalle]),
      [
        ["id-desconocido", "banco[0].id", '"distribucion-temporal" no es ninguna de las verificaciones de banco del motor'],
        ["regla-faltante", "banco", 'falta la verificacion "distribucion-posicional"'],
      ],
    );
  });

  const casos: ReadonlyArray<readonly [number, TipoHallazgo | null]> = [
    [0.3333, "umbral-fuera-de-rango"],
    [0.34, null],
    [0.99, null],
    [1, "regla-inalcanzable"],
  ];
  for (const [umbral, tipo] of casos) {
    it(`distribucion-posicional con umbral ${umbral}: ${tipo ?? "valido"}`, () => {
      const c = base();
      c.banco[0].umbral = umbral;
      const lista = hallazgos(c);
      if (tipo === null) {
        assert.deepEqual(lista, []);
      } else {
        assert.deepEqual(resumen(lista), [[tipo, "banco[0].umbral", "error"]]);
      }
    });
  }

  it("exige minimoItems entero y positivo", () => {
    const c = base();
    c.banco[0].parametros.minimoItems = 0;
    esperarUnico(c, "parametro-invalido", "banco[0].parametros.minimoItems", "error");
    delete c.banco[0].parametros.minimoItems;
    esperarUnico(c, "parametro-faltante", "banco[0].parametros.minimoItems", "error");
  });
});
