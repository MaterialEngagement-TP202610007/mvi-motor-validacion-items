// Expansion del vocabulario de un nivel por flexion regular del espanol (ADR-0026).
//
// Parte de la lista base derivada de items aprobados (docs/metodo/derivacion-de-vocabulario.md)
// y agrega unicamente formas que se obtienen de ella por flexion regular: genero y numero,
// adverbios en -mente, paradigma regular de los verbos cuya existencia atestigua alguna forma
// de la lista, y una lista cerrada de adverbios. No incorpora ninguna palabra de otra fuente.
// Todas las funciones son puras y deterministas.
//
// Los sustantivos y adjetivos irregulares, los verbos irregulares o con cambio de raiz y la
// derivacion (diminutivos, aumentativos, prefijos) quedan fuera: una forma ausente solo
// produce una palabra fuera del vocabulario, que R3 tolera hasta su umbral.

export interface ConteosExpansion {
  readonly base: number;
  readonly nominal: number;
  readonly verbal: number;
  readonly cerradas: number;
  readonly total: number;
}

export interface ResultadoExpansion {
  readonly vocabulario: string[];
  readonly conteos: ConteosExpansion;
}

// Adverbios de clase cerrada (grado, cantidad, tiempo, lugar, modo, afirmacion y negacion;
// RAE y ASALE 2009, Nueva gramatica de la lengua espanola, vease FUENTE_GRAMATICA en
// src/nucleo/fundamentos.ts). Se agregan al vocabulario y NO a palabrasFuncionales: esa lista
// tambien alimenta la similitud de R7 y R8 y no debe cambiar.
export const ADVERBIOS_CERRADOS: readonly string[] = [
  "muy", "más", "menos", "tan", "tanto", "bastante", "demasiado", "también", "tampoco", "no", "sí",
  "ya", "aún", "todavía", "siempre", "nunca", "jamás", "aquí", "ahí", "allí", "acá", "allá", "hoy",
  "ayer", "mañana", "antes", "después", "luego", "bien", "mal", "así", "solo", "casi", "entonces",
  "además", "incluso", "pronto", "tarde", "temprano", "cerca", "lejos", "dentro", "fuera", "arriba",
  "abajo", "delante", "detrás", "encima", "debajo",
];

const SOLO_LETRAS = /^\p{L}+$/u;
const TILDE_DE: Readonly<Record<string, string>> = { a: "á", e: "é", i: "í", o: "ó", u: "ú" };

function ordenar(formas: Iterable<string>): string[] {
  return [...formas].sort((a, b) => a.localeCompare(b, "es"));
}

function quitarTilde(texto: string): string {
  return texto.normalize("NFD").replace(/́/g, "").normalize("NFC");
}

// ---------------------------------------------------------------- flexion nominal

// Formas de genero y numero de una forma, sin adverbios en -mente.
function flexionarGeneroYNumero(forma: string, salida: Set<string>): void {
  let m: RegExpExecArray | null;
  if ((m = /^(.{2,})(?:os|as|o|a)$/.exec(forma))) {
    const raiz = m[1] ?? "";
    for (const sufijo of ["o", "a", "os", "as"]) salida.add(raiz + sufijo);
    // El adverbio se forma sobre el femenino singular (claro -> claramente).
    salida.add(raiz + "amente");
  }
  if ((m = /^(.{2,})es$/.exec(forma))) {
    const raiz = m[1] ?? "";
    if (/[^aeiouáéíóú]$/.test(raiz)) {
      // consonante + -es: singular sin vocal final (colores -> color) o en -e (importantes -> importante);
      // -ces -> -z (luces -> luz).
      if (raiz.endsWith("c")) salida.add(raiz.slice(0, -1) + "z");
      else salida.add(raiz);
      salida.add(raiz + "e");
    }
  }
  if (/e$/.test(forma)) salida.add(forma + "s");
  if (/[lrndjy]$/.test(forma)) salida.add(forma + "es");
  if (forma.endsWith("z")) salida.add(forma.slice(0, -1) + "ces");
  // Agudas en -n/-s con tilde: pierden la tilde en el plural (organizacion -> organizaciones).
  if ((m = /^(.+)([áéíóú])([ns])$/.exec(forma))) {
    salida.add((m[1] ?? "") + quitarTilde(m[2] ?? "") + (m[3] ?? "") + "es");
  }
  // Inversa: -ones, -eses -> singular con tilde (organizaciones -> organizacion, intereses -> interes).
  if ((m = /^(.+)([aeiou])([ns])es$/.exec(forma)) && !/[áéíóú]/.test(m[1] ?? "")) {
    salida.add((m[1] ?? "") + (TILDE_DE[m[2] ?? ""] ?? "") + (m[3] ?? ""));
  }
  // Llanas en -en sin tilde ganan tilde en el plural (imagen -> imagenes con tilde) y la pierden al volver.
  if (!/[áéíóú]/.test(forma) && (m = /^(.*)([aeiou])([^aeiouáéíóú]+)en$/.exec(forma))) {
    salida.add((m[1] ?? "") + (TILDE_DE[m[2] ?? ""] ?? "") + (m[3] ?? "") + "enes");
  }
  if ((m = /^(.*)([áéíóú])([^aeiouáéíóú]+)enes$/.exec(forma))) {
    salida.add((m[1] ?? "") + quitarTilde(m[2] ?? "") + (m[3] ?? "") + "en");
  }
  // Nombres agentivos: profesor, profesora, profesores, profesoras.
  if ((m = /^(.*(?:dor|tor|sor))(?:as|es|a)?$/.exec(forma))) {
    const raiz = m[1] ?? "";
    for (const sufijo of ["", "a", "as", "es"]) salida.add(raiz + sufijo);
  }
}

// Formas nominales derivables de una forma: genero, numero, cambios de tilde y adverbios en -mente.
export function expandirNominal(forma: string): string[] {
  const salida = new Set<string>();
  const adverbio = /^(.{3,})mente$/.exec(forma);
  if (adverbio) {
    // claramente -> clara, claro, claros, claras
    const adjetivo = adverbio[1] ?? "";
    salida.add(adjetivo);
    flexionarGeneroYNumero(adjetivo, salida);
  } else {
    flexionarGeneroYNumero(forma, salida);
    // ... o sobre el adjetivo invariable (importante -> importantemente, facil -> facilmente, feliz -> felizmente).
    if (/[elz]$/.test(forma) && !forma.endsWith("es")) salida.add(forma + "mente");
  }
  return ordenar(salida);
}

// ---------------------------------------------------------------- flexion verbal

type Conjugacion = "ar" | "er" | "ir";

interface Paradigma {
  readonly presente: readonly string[];
  readonly preterito: readonly string[];
  readonly imperfecto: readonly string[];
  readonly subjuntivo: readonly string[];
  readonly subjuntivoImperfecto: readonly string[];
  readonly gerundio: string;
  readonly participio: string;
}

const PARADIGMAS: Readonly<Record<Conjugacion, Paradigma>> = {
  ar: {
    presente: ["o", "as", "a", "amos", "áis", "an"],
    preterito: ["é", "aste", "ó", "amos", "asteis", "aron"],
    imperfecto: ["aba", "abas", "aba", "ábamos", "abais", "aban"],
    subjuntivo: ["e", "es", "e", "emos", "éis", "en"],
    subjuntivoImperfecto: ["ara", "aras", "ara", "áramos", "arais", "aran"],
    gerundio: "ando",
    participio: "ad",
  },
  er: {
    presente: ["o", "es", "e", "emos", "éis", "en"],
    preterito: ["í", "iste", "ió", "imos", "isteis", "ieron"],
    imperfecto: ["ía", "ías", "ía", "íamos", "íais", "ían"],
    subjuntivo: ["a", "as", "a", "amos", "áis", "an"],
    subjuntivoImperfecto: ["iera", "ieras", "iera", "iéramos", "ierais", "ieran"],
    gerundio: "iendo",
    participio: "id",
  },
  ir: {
    presente: ["o", "es", "e", "imos", "ís", "en"],
    preterito: ["í", "iste", "ió", "imos", "isteis", "ieron"],
    imperfecto: ["ía", "ías", "ía", "íamos", "íais", "ían"],
    subjuntivo: ["a", "as", "a", "amos", "áis", "an"],
    subjuntivoImperfecto: ["iera", "ieras", "iera", "iéramos", "ierais", "ieran"],
    gerundio: "iendo",
    participio: "id",
  },
};

const FUTURO = ["é", "ás", "á", "emos", "éis", "án"];
const CONDICIONAL = ["ía", "ías", "ía", "íamos", "íais", "ían"];

// Cambios ortograficos de la raiz ante la desinencia: c->qu, g->gu y z->c ante e en los verbos en -ar;
// g->j y c->z ante a/o en los verbos en -er/-ir.
function unirRaiz(raiz: string, conjugacion: Conjugacion, desinencia: string): string {
  if (conjugacion === "ar" && /^[eé]/.test(desinencia)) {
    if (raiz.endsWith("c")) return raiz.slice(0, -1) + "qu" + desinencia;
    if (raiz.endsWith("g")) return raiz + "u" + desinencia;
    if (raiz.endsWith("z")) return raiz.slice(0, -1) + "c" + desinencia;
  }
  if (conjugacion !== "ar" && /^[aáo]/.test(desinencia)) {
    if (raiz.endsWith("g")) return raiz.slice(0, -1) + "j" + desinencia;
    if (raiz.endsWith("c")) return raiz.slice(0, -1) + "z" + desinencia;
  }
  return raiz + desinencia;
}

// Paradigma regular completo de un infinitivo: presente, preterito, imperfecto, futuro, condicional,
// subjuntivo presente e imperfecto (-ra), imperativo (tu es la 3a persona; vosotros -ad/-ed/-id),
// gerundio y participio con genero y numero.
export function conjugarRegular(infinitivo: string): string[] {
  const conjugacion = infinitivo.slice(-2) as Conjugacion;
  const paradigma = PARADIGMAS[conjugacion];
  const raiz = infinitivo.slice(0, -2);
  const salida = new Set<string>([infinitivo]);
  for (const grupo of [paradigma.presente, paradigma.preterito, paradigma.imperfecto, paradigma.subjuntivo, paradigma.subjuntivoImperfecto]) {
    for (const desinencia of grupo) salida.add(unirRaiz(raiz, conjugacion, desinencia));
  }
  for (const desinencia of FUTURO) salida.add(infinitivo + desinencia);
  for (const desinencia of CONDICIONAL) salida.add(infinitivo + desinencia);
  salida.add(raiz + paradigma.gerundio);
  for (const genero of ["o", "a", "os", "as"]) salida.add(raiz + paradigma.participio + genero);
  salida.add(infinitivo.slice(0, -1) + "d");
  return ordenar(salida);
}

// Desinencias que identifican un verbo sin ambiguedad con los sustantivos y adjetivos (gerundio, imperfecto
// en -aba, preterito -aron/-ieron, condicional, 1a persona plural y subjuntivo imperfecto). Cada una indica
// las conjugaciones posibles. Las terminaciones ambiguas (-o, -a, -e, -as, -es, -an, -en) no se usan.
const DESINENCIAS_INEQUIVOCAS: ReadonlyArray<readonly [string, readonly Conjugacion[]]> = [
  ["ando", ["ar"]],
  ["iendo", ["er", "ir"]],
  ["aba", ["ar"]], ["abas", ["ar"]], ["ábamos", ["ar"]], ["abais", ["ar"]], ["aban", ["ar"]],
  ["aron", ["ar"]], ["ieron", ["er", "ir"]],
  ["aría", ["ar"]], ["arías", ["ar"]], ["aríamos", ["ar"]], ["arían", ["ar"]],
  ["ería", ["er"]], ["erías", ["er"]], ["eríamos", ["er"]], ["erían", ["er"]],
  ["iría", ["ir"]], ["irías", ["ir"]], ["iríamos", ["ir"]], ["irían", ["ir"]],
  ["íamos", ["er", "ir"]],
  ["áramos", ["ar"]], ["iéramos", ["er", "ir"]],
  ["amos", ["ar", "er", "ir"]], ["emos", ["er", "ar"]], ["imos", ["er", "ir"]],
];

const ENCLITICOS = /^(.{2,}?(?:ar|er|ir))((?:los|las|les|nos|me|te|se|lo|la|le)+)$/;

// Candidatos a infinitivo que atestigua una forma: ella misma si es un infinitivo (con o sin enclitico) o los
// infinitivos compatibles con una desinencia inequivoca. Una forma ambigua (mesa, casas, colores) no da ninguno.
export function candidatosInfinitivo(forma: string): string[] {
  const candidatos = new Set<string>();
  const sinEnclitico = ENCLITICOS.exec(forma)?.[1];
  for (const palabra of sinEnclitico === undefined ? [forma] : [sinEnclitico]) {
    if (/(?:ar|er|ir)$/.test(palabra) && palabra.length > 3) candidatos.add(palabra);
  }
  for (const [desinencia, conjugaciones] of DESINENCIAS_INEQUIVOCAS) {
    if (!forma.endsWith(desinencia) || forma.length - desinencia.length < 2) continue;
    const raiz = forma.slice(0, -desinencia.length);
    for (const conjugacion of conjugaciones) {
      for (const r of raicesPosibles(raiz, conjugacion, desinencia)) candidatos.add(r + conjugacion);
    }
  }
  return ordenar(candidatos);
}

// Revierte los cambios ortograficos de unirRaiz para recuperar la raiz del infinitivo.
function raicesPosibles(raiz: string, conjugacion: Conjugacion, desinencia: string): string[] {
  const raices = [raiz];
  if (conjugacion === "ar" && /^[eé]/.test(desinencia)) {
    if (raiz.endsWith("qu")) raices.push(raiz.slice(0, -2) + "c");
    else if (raiz.endsWith("gu")) raices.push(raiz.slice(0, -1));
    else if (raiz.endsWith("c")) raices.push(raiz.slice(0, -1) + "z");
  }
  if (conjugacion !== "ar" && /^[aáo]/.test(desinencia)) {
    if (raiz.endsWith("j")) raices.push(raiz.slice(0, -1) + "g");
    else if (raiz.endsWith("z")) raices.push(raiz.slice(0, -1) + "c");
  }
  return raices;
}

// ---------------------------------------------------------------- expansion completa

// Expande la lista base. Lee siempre la base, nunca una lista ya expandida: la expansion es idempotente
// sobre la base y reproducible. El resultado es un superconjunto de la base, ordenado, sin duplicados,
// en NFC y solo con formas alfabeticas.
export function expandirVocabulario(base: readonly string[]): ResultadoExpansion {
  const conjunto = new Set<string>();
  for (const forma of base) {
    const normal = forma.normalize("NFC");
    if (SOLO_LETRAS.test(normal)) conjunto.add(normal);
  }
  const formasBase = ordenar(conjunto);
  const conteoBase = formasBase.length;

  const agregar = (formas: Iterable<string>): void => {
    for (const forma of formas) {
      const normal = forma.normalize("NFC");
      if (SOLO_LETRAS.test(normal)) conjunto.add(normal);
    }
  };

  for (const forma of formasBase) agregar(expandirNominal(forma));
  const trasNominal = conjunto.size;

  const infinitivos = new Set<string>();
  for (const forma of formasBase) {
    for (const infinitivo of candidatosInfinitivo(forma)) infinitivos.add(infinitivo);
  }
  for (const infinitivo of ordenar(infinitivos)) agregar(conjugarRegular(infinitivo));
  const trasVerbal = conjunto.size;

  agregar(ADVERBIOS_CERRADOS);

  return {
    vocabulario: ordenar(conjunto),
    conteos: {
      base: conteoBase,
      nominal: trasNominal - conteoBase,
      verbal: trasVerbal - trasNominal,
      cerradas: conjunto.size - trasVerbal,
      total: conjunto.size,
    },
  };
}

// ---------------------------------------------------------------- formato

// Lista de palabras entre comillas, varias por linea, sin pasar de `ancho` caracteres por linea
// (sangria y coma final incluidas). Es el formato del catalogo y de la lista base.
export function formatearLista(lista: readonly string[], sangria: string, ancho: number): string {
  const lineas: string[] = [];
  let actual = "";
  for (const palabra of lista) {
    const citada = JSON.stringify(palabra);
    if (actual === "") {
      actual = citada;
    } else if ((sangria + actual + ", " + citada + ",").length <= ancho) {
      actual += ", " + citada;
    } else {
      lineas.push(sangria + actual + ",");
      actual = citada;
    }
  }
  if (actual !== "") lineas.push(sangria + actual);
  return lineas.join("\n");
}

// Sustituye el contenido de `"vocabulario": [ ... ]` en el texto de un catalogo conservando el resto intacto.
export function reemplazarVocabulario(textoCatalogo: string, lista: readonly string[], ancho: number): string {
  const patron = /("vocabulario": \[\n)([\s\S]*?)(\n\s*\])/;
  const encontrado = patron.exec(textoCatalogo);
  if (encontrado === null) throw new Error('el catalogo no contiene un bloque "vocabulario": [ ... ] con el formato esperado');
  const sangria = /^\s*/.exec(encontrado[2] ?? "")?.[0] ?? "        ";
  return textoCatalogo.replace(patron, (_todo, apertura: string, _cuerpo: string, cierre: string) => apertura + formatearLista(lista, sangria, ancho) + cierre);
}
