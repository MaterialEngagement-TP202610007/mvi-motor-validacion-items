import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  contarFrases,
  contarSilabas,
  esAlfabetico,
  normalizar,
  similitud,
  tokenizar,
} from "../../src/nucleo/texto.js";

describe("normalizar", () => {
  it("pasa a minusculas conservando tildes y enie", () => {
    assert.equal(normalizar("  ÁRBOL Ñandú Pingüino "), "árbol ñandú pingüino");
  });

  it("compone las tildes escritas como caracteres combinantes", () => {
    assert.equal(normalizar("a\u0301rbol"), "árbol");
    assert.equal(normalizar("a\u0301rbol"), normalizar("árbol"));
  });
});

describe("tokenizar", () => {
  const casos: ReadonlyArray<readonly [string, readonly string[]]> = [
    ["¿Cómo prefieres aprender?", ["cómo", "prefieres", "aprender"]],
    ["¡Hola, MUNDO!", ["hola", "mundo"]],
    ["un enfoque teórico-práctico", ["un", "enfoque", "teórico", "práctico"]],
    ["Lo leí 3 veces", ["lo", "leí", "3", "veces"]],
    ["  varios   espacios\ny\tlíneas ", ["varios", "espacios", "y", "líneas"]],
    ['Dijo: "sí" (claro); luego...', ["dijo", "sí", "claro", "luego"]],
    ["", []],
    ["¿?¡! ... ,", []],
  ];
  for (const [texto, esperado] of casos) {
    it(JSON.stringify(texto), () => {
      assert.deepEqual(tokenizar(texto), esperado);
    });
  }

  it("distingue tokens alfabeticos de numericos", () => {
    assert.ok(esAlfabetico("pingüino"));
    assert.ok(esAlfabetico("ñandú"));
    assert.equal(esAlfabetico("3"), false);
    assert.equal(esAlfabetico("2do"), false);
  });
});

describe("contarSilabas", () => {
  const grupos: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, number]>]> = [
    [
      "diptongos",
      [
        ["aire", 2],
        ["causa", 2],
        ["peine", 2],
        ["deuda", 2],
        ["oigo", 2],
        ["bien", 1],
        ["cielo", 2],
        ["agua", 2],
        ["cuota", 2],
        ["ciudad", 2],
        ["cuidado", 3],
        ["jesuita", 3],
        ["construí", 2],
        ["visual", 2],
        ["auditivo", 4],
      ],
    ],
    [
      "triptongos",
      [
        ["buey", 1],
        ["miau", 1],
        ["Uruguay", 3],
        ["averiguáis", 4],
        ["limpiáis", 2],
      ],
    ],
    [
      "hiatos entre vocales abiertas",
      [
        ["leer", 2],
        ["creer", 2],
        ["caos", 2],
        ["poeta", 3],
        ["héroe", 3],
        ["aéreo", 4],
        ["océano", 4],
        ["zoológico", 5],
      ],
    ],
    [
      "hiatos por tilde en vocal cerrada",
      [
        ["país", 2],
        ["río", 2],
        ["tío", 2],
        ["baúl", 2],
        ["leí", 2],
        ["oír", 2],
        ["reír", 2],
        ["maíz", 2],
        ["grúa", 2],
        ["había", 3],
        ["continúa", 4],
      ],
    ],
    [
      "vocales cerradas iguales",
      [
        ["chiita", 3],
        ["duunviro", 4],
      ],
    ],
    [
      "h intercalada",
      [
        ["prohibir", 2],
        ["rehusar", 2],
        ["ahumar", 2],
        ["ahora", 3],
        ["deshacer", 3],
        ["búho", 2],
        ["ahí", 2],
      ],
    ],
    [
      "y como vocal o consonante",
      [
        ["y", 1],
        ["hoy", 1],
        ["muy", 1],
        ["rey", 1],
        ["reyes", 2],
        ["ayer", 2],
        ["yo", 1],
        ["leyendo", 3],
      ],
    ],
    [
      "u muda y dieresis",
      [
        ["que", 1],
        ["quien", 1],
        ["aquí", 2],
        ["guerra", 2],
        ["guitarra", 3],
        ["pingüino", 3],
        ["vergüenza", 3],
      ],
    ],
    [
      "monosilabos ortograficos",
      [
        ["guion", 1],
        ["truhan", 1],
        ["fie", 1],
        ["hui", 1],
      ],
    ],
    [
      "palabras con tilde y mayusculas",
      [
        ["canción", 2],
        ["música", 3],
        ["árbol", 2],
        ["ÁRBOL", 2],
        ["País", 2],
        ["rápidamente", 5],
        ["kinestésico", 5],
        ["aprendizaje", 5],
      ],
    ],
  ];
  for (const [grupo, casos] of grupos) {
    describe(grupo, () => {
      for (const [palabra, silabas] of casos) {
        it(`${palabra}: ${silabas}`, () => {
          assert.equal(contarSilabas(palabra), silabas);
        });
      }
    });
  }

  it("devuelve al menos 1 para toda palabra alfabetica", () => {
    assert.equal(contarSilabas("pst"), 1);
  });

  it("devuelve 0 para tokens sin letras y para el texto vacio", () => {
    assert.equal(contarSilabas("2024"), 0);
    assert.equal(contarSilabas(""), 0);
  });
});

describe("contarFrases", () => {
  const casos: ReadonlyArray<readonly [string, number]> = [
    ["¿Qué prefieres?", 1],
    ["Lee el texto. Luego responde.", 2],
    ["¿De verdad?! Sí.", 2],
    ["Espera… ya", 2],
    ["Mide 3.5 metros.", 1],
    ["Sin terminador", 1],
    ["Hola. Adiós", 2],
    ["Primero; segundo: tercero.", 1],
    ["", 0],
    ["...", 0],
  ];
  for (const [texto, frases] of casos) {
    it(`${JSON.stringify(texto)}: ${frases}`, () => {
      assert.equal(contarFrases(texto), frases);
    });
  }

  it("cuenta las abreviaturas como fin de frase (limitacion documentada)", () => {
    assert.equal(contarFrases("Usa lápiz, papel, etc. para empezar."), 2);
  });
});

describe("similitud", () => {
  const t = tokenizar;

  it("vale 1 para textos identicos y 0 para textos disjuntos", () => {
    for (const medida of ["jaccard", "solapamiento"] as const) {
      assert.equal(similitud(t("ver un video"), t("ver un video"), medida), 1);
      assert.equal(similitud(t("ver un video"), t("tocar la guitarra"), medida), 0);
    }
  });

  it("es simetrica e independiente del orden y de las repeticiones", () => {
    for (const medida of ["jaccard", "solapamiento"] as const) {
      const a = t("leer y escribir notas");
      const b = t("escribir escribir resumenes");
      assert.equal(similitud(a, b, medida), similitud(b, a, medida));
      assert.equal(similitud(t("ver oir tocar"), t("tocar ver oir oir"), medida), 1);
    }
  });

  it("distingue jaccard de solapamiento cuando una opcion contiene a otra", () => {
    assert.equal(similitud(t("ver"), t("ver escuchar"), "jaccard"), 0.5);
    assert.equal(similitud(t("ver"), t("ver escuchar"), "solapamiento"), 1);
    assert.equal(similitud(t("ver dibujos mapas"), t("ver escuchar"), "jaccard"), 0.25);
    assert.equal(similitud(t("ver dibujos mapas"), t("ver escuchar"), "solapamiento"), 0.5);
  });

  it("ignora las palabras indicadas", () => {
    const a = t("me gusta ver");
    const b = t("me gusta oir");
    assert.equal(similitud(a, b, "jaccard"), 0.5);
    assert.equal(similitud(a, b, "jaccard", new Set(["me"])), 1 / 3);
    assert.equal(similitud(a, b, "jaccard", new Set(["me", "gusta"])), 0);
  });

  it("compara los textos completos si ambos solo tienen palabras ignoradas", () => {
    const ignorar = new Set(["no", "lo", "sé"]);
    assert.equal(similitud(t("no lo sé"), t("No lo sé"), "jaccard", ignorar), 1);
    assert.equal(similitud(t("no lo sé"), t("no sé"), "solapamiento", ignorar), 1);
  });

  it("vale 0 si solo un lado queda vacio tras ignorar", () => {
    assert.equal(similitud(t("el"), t("el libro"), "solapamiento", new Set(["el"])), 0);
  });

  it("vale 0 si ambos textos estan vacios", () => {
    assert.equal(similitud([], [], "jaccard"), 0);
    assert.equal(similitud([], [], "solapamiento"), 0);
  });
});
