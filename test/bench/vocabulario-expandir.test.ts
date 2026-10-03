import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ADVERBIOS_CERRADOS,
  candidatosInfinitivo,
  conjugarRegular,
  expandirNominal,
  expandirVocabulario,
  formatearLista,
  reemplazarVocabulario,
} from "../../bench/vocabulario/expandir.js";
import { rutaRepo } from "../apoyo/rutas.js";

function leerLista(relativa: string): string[] {
  return JSON.parse(readFileSync(rutaRepo(relativa), "utf8")) as string[];
}

describe("expandirNominal", () => {
  it("flexiona genero y numero de las formas en -o/-a/-os/-as", () => {
    const formas = expandirNominal("claro");
    for (const esperada of ["claro", "clara", "claros", "claras"]) assert.ok(formas.includes(esperada), esperada);
    assert.ok(expandirNominal("claras").includes("claro"));
  });

  it("pluraliza y singulariza las formas terminadas en consonante", () => {
    assert.ok(expandirNominal("grupal").includes("grupales"));
    assert.ok(expandirNominal("colores").includes("color"));
    assert.ok(expandirNominal("papel").includes("papeles"));
  });

  it("alterna -e y -es", () => {
    assert.ok(expandirNominal("importante").includes("importantes"));
    assert.ok(expandirNominal("importantes").includes("importante"));
  });

  it("alterna z y c ante e", () => {
    assert.ok(expandirNominal("luz").includes("luces"));
    assert.ok(expandirNominal("veces").includes("vez"));
  });

  it("mueve la tilde en las palabras agudas terminadas en n o s", () => {
    assert.ok(expandirNominal("organización").includes("organizaciones"));
    assert.ok(expandirNominal("organizaciones").includes("organización"));
    assert.ok(expandirNominal("interés").includes("intereses"));
    assert.ok(expandirNominal("intereses").includes("interés"));
  });

  it("pone la tilde en el plural de las llanas en -en y la quita al volver", () => {
    assert.ok(expandirNominal("imagen").includes("imágenes"));
    assert.ok(expandirNominal("jóvenes").includes("joven"));
  });

  it("deriva adverbios en -mente desde el adjetivo y el adjetivo desde el adverbio", () => {
    assert.ok(expandirNominal("correcto").includes("correctamente"));
    assert.ok(expandirNominal("clara").includes("claramente"));
    assert.ok(expandirNominal("fácil").includes("fácilmente"));
    const inversas = expandirNominal("claramente");
    assert.ok(inversas.includes("clara"));
    assert.ok(inversas.includes("claro"));
  });

  it("flexiona el femenino de los nombres agentivos", () => {
    assert.ok(expandirNominal("profesor").includes("profesora"));
    assert.ok(expandirNominal("profesora").includes("profesores"));
  });
});

describe("candidatosInfinitivo", () => {
  it("acepta un infinitivo, con o sin enclitico", () => {
    assert.deepEqual(candidatosInfinitivo("organizar"), ["organizar"]);
    assert.deepEqual(candidatosInfinitivo("organizarlo"), ["organizar"]);
    assert.deepEqual(candidatosInfinitivo("recogerse"), ["recoger"]);
  });

  it("deduce el infinitivo de una desinencia verbal inequivoca", () => {
    assert.ok(candidatosInfinitivo("organizando").includes("organizar"));
    assert.ok(candidatosInfinitivo("recorriendo").includes("recorrer"));
    assert.ok(candidatosInfinitivo("buscaban").includes("buscar"));
    assert.ok(candidatosInfinitivo("llegaron").includes("llegar"));
    assert.ok(candidatosInfinitivo("recorremos").includes("recorrer"));
  });

  it("revierte los cambios ortograficos de los verbos", () => {
    assert.ok(candidatosInfinitivo("busquemos").includes("buscar"));
    assert.ok(candidatosInfinitivo("organicemos").includes("organizar"));
    assert.ok(candidatosInfinitivo("recojamos").includes("recoger"));
    assert.ok(candidatosInfinitivo("llegamos").includes("llegar"));
  });

  it("no infiere verbos de terminaciones ambiguas ni de sustantivos", () => {
    for (const nombre of ["mesa", "libro", "casas", "mapas", "colores", "bloque", "mueven"]) {
      assert.deepEqual(candidatosInfinitivo(nombre), [], nombre);
    }
  });

  it("no usa infinitivos demasiado cortos", () => {
    assert.deepEqual(candidatosInfinitivo("ser"), []);
    assert.deepEqual(candidatosInfinitivo("dar"), []);
  });
});

describe("conjugarRegular", () => {
  it("genera el paradigma de un verbo en -ar", () => {
    const formas = conjugarRegular("organizar");
    for (const e of [
      "organizar", "organiza", "organizas", "organizamos", "organizáis", "organizan", "organizo",
      "organizó", "organizaste", "organizaron", "organizaba", "organizábamos", "organizaré",
      "organizará", "organizarían", "organizaría", "organizando", "organizado", "organizada",
      "organizados", "organizadas", "organizad", "organizara", "organizáramos",
    ]) {
      assert.ok(formas.includes(e), e);
    }
  });

  it("aplica los cambios c->qu, g->gu y z->c ante e", () => {
    const buscar = conjugarRegular("buscar");
    assert.ok(buscar.includes("busqué") && buscar.includes("busque") && buscar.includes("busquemos"));
    assert.ok(!buscar.includes("buscé") && !buscar.includes("busce"));
    const llegar = conjugarRegular("llegar");
    assert.ok(llegar.includes("llegué") && llegar.includes("llegues"));
    const organizar = conjugarRegular("organizar");
    assert.ok(organizar.includes("organicé") && organizar.includes("organice") && organizar.includes("organicen"));
    assert.ok(!organizar.includes("organizé"));
  });

  it("genera el paradigma regular de un verbo en -er", () => {
    const formas = conjugarRegular("recorrer");
    for (const e of ["recorremos", "recorres", "recorrió", "recorrieron", "recorría", "recorreré", "recorriendo", "recorrido", "recorred", "recorriera"]) {
      assert.ok(formas.includes(e), e);
    }
  });

  it("genera el paradigma regular de un verbo en -ir", () => {
    const formas = conjugarRegular("elegir");
    for (const e of ["elegimos", "elegís", "elegiré", "elegía", "elegiremos", "elegiría", "elegido", "elegid", "elegiendo", "elegiste"]) {
      assert.ok(formas.includes(e), e);
    }
  });

  it("aplica g->j y c->z ante o/a en los verbos en -er/-ir", () => {
    const recoger = conjugarRegular("recoger");
    assert.ok(recoger.includes("recojo") && recoger.includes("recoja") && !recoger.includes("recogo"));
    const vencer = conjugarRegular("vencer");
    assert.ok(vencer.includes("venzo") && vencer.includes("venza") && vencer.includes("vences"));
  });
});

describe("ADVERBIOS_CERRADOS", () => {
  it("conserva las tildes y es alfabetico", () => {
    for (const e of ["más", "también", "aquí", "después", "así", "muy", "no", "sí"]) assert.ok(ADVERBIOS_CERRADOS.includes(e), e);
    for (const a of ADVERBIOS_CERRADOS) assert.match(a, /^\p{L}+$/u);
  });
});

describe("expandirVocabulario", () => {
  const base = leerLista("catalogos/derivacion/vocabulario-base-nivel-6.json");

  it("la lista base versionada tiene 1149 formas unicas y ordenadas", () => {
    assert.equal(base.length, 1149);
    assert.equal(new Set(base).size, 1149);
    assert.deepEqual([...base].sort((a, b) => a.localeCompare(b, "es")), base);
  });

  it("es un superconjunto de la base, ordenado, sin duplicados, NFC y alfabetico", () => {
    const { vocabulario } = expandirVocabulario(base);
    const conjunto = new Set(vocabulario);
    for (const b of base) assert.ok(conjunto.has(b), b);
    assert.equal(conjunto.size, vocabulario.length);
    assert.deepEqual([...vocabulario].sort((a, b) => a.localeCompare(b, "es")), vocabulario);
    for (const palabra of vocabulario) {
      assert.equal(palabra, palabra.normalize("NFC"));
      assert.match(palabra, /^\p{L}+$/u);
    }
  });

  it("es determinista", () => {
    assert.deepEqual(expandirVocabulario(base), expandirVocabulario(base));
    assert.deepEqual(expandirVocabulario([...base].reverse()).vocabulario, expandirVocabulario(base).vocabulario);
  });

  it("incorpora las formas esperadas y los adverbios cerrados", () => {
    const { vocabulario } = expandirVocabulario(["claro", "grupal", "organizar", "organización", "luz", "recorremos"]);
    const conjunto = new Set(vocabulario);
    for (const e of ["claras", "grupales", "organiza", "organizaciones", "luces", "recorrer", "muy", "más", "también"]) {
      assert.ok(conjunto.has(e), e);
    }
  });

  it("no infiere verbos de un sustantivo como mesa", () => {
    const { vocabulario } = expandirVocabulario(["mesa"]);
    assert.ok(!vocabulario.includes("mesar") && !vocabulario.includes("mesamos"));
    assert.ok(vocabulario.includes("mesas"));
  });

  it("informa los conteos por etapa", () => {
    const { conteos, vocabulario } = expandirVocabulario(base);
    assert.equal(conteos.base, 1149);
    assert.equal(conteos.total, vocabulario.length);
    assert.equal(conteos.base + conteos.nominal + conteos.verbal + conteos.cerradas, conteos.total);
    assert.ok(conteos.nominal > 0 && conteos.verbal > 0 && conteos.cerradas > 0);
  });

  it("es idempotente sobre la base, nunca sobre el resultado previo", () => {
    const una = expandirVocabulario(base).vocabulario;
    const otra = expandirVocabulario(base).vocabulario;
    assert.deepEqual(una, otra);
  });

  it("el vocabulario del catalogo por defecto es exactamente la expansion de la base", () => {
    const catalogo = JSON.parse(readFileSync(rutaRepo("catalogos/vak-primaria.json"), "utf8")) as {
      niveles: Array<{ nivel: number; vocabulario: string[] }>;
    };
    assert.deepEqual(catalogo.niveles[0]?.vocabulario, expandirVocabulario(base).vocabulario);
  });
});

describe("formatearLista", () => {
  it("parte la lista en lineas de comillas con la sangria y el ancho dados", () => {
    const texto = formatearLista(["uno", "dos", "tres", "cuatro", "cinco"], "  ", 24);
    assert.equal(texto, '  "uno", "dos", "tres",\n  "cuatro", "cinco"');
    for (const linea of texto.split("\n")) assert.ok(linea.length <= 24);
  });

  it("devuelve una lista vacia sin lineas", () => {
    assert.equal(formatearLista([], "  ", 20), "");
  });
});

describe("reemplazarVocabulario", () => {
  it("sustituye solo el bloque de vocabulario y conserva el resto", () => {
    const texto = '{\n  "a": 1,\n  "vocabulario": [\n    "uno", "dos"\n  ],\n  "b": 2\n}\n';
    assert.equal(
      reemplazarVocabulario(texto, ["tres", "cuatro"], 40),
      '{\n  "a": 1,\n  "vocabulario": [\n    "tres", "cuatro"\n  ],\n  "b": 2\n}\n',
    );
  });

  it("falla si el catalogo no tiene el bloque", () => {
    assert.throws(() => reemplazarVocabulario("{}", ["a"], 40), /vocabulario/);
  });
});
