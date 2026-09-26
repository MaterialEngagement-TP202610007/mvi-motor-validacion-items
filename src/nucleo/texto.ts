import type { MedidaSimilitud } from "./tipos.js";

const TOKEN = /[\p{L}\p{M}\p{N}]+/gu;
const SOLO_LETRAS = /^[\p{L}\p{M}]+$/u;
const TERMINADORES = /[.!?…]+/;
const PUNTO_DECIMAL = /(\d)\.(?=\d)/g;

export function normalizar(texto: string): string {
  return texto.normalize("NFC").trim().toLocaleLowerCase("es");
}

export function tokenizar(texto: string): string[] {
  return normalizar(texto).match(TOKEN) ?? [];
}

export function esAlfabetico(token: string): boolean {
  return SOLO_LETRAS.test(token);
}

export function contarFrases(texto: string): number {
  return texto
    .replace(PUNTO_DECIMAL, "$1")
    .split(TERMINADORES)
    .filter((segmento) => tokenizar(segmento).length > 0).length;
}

// "abierta" incluye las cerradas con tilde (i, u acentuadas), que a efectos de
// silabeo se comportan como abiertas y forman hiato.
type ClaseVocal = "abierta" | "cerradaTonica" | "cerrada";

interface Vocal {
  readonly base: string;
  readonly clase: ClaseVocal;
}

const VOCALES: Readonly<Record<string, Vocal>> = {
  a: { base: "a", clase: "abierta" },
  e: { base: "e", clase: "abierta" },
  o: { base: "o", clase: "abierta" },
  "á": { base: "a", clase: "abierta" },
  "é": { base: "e", clase: "abierta" },
  "ó": { base: "o", clase: "abierta" },
  "í": { base: "i", clase: "cerradaTonica" },
  "ú": { base: "u", clase: "cerradaTonica" },
  i: { base: "i", clase: "cerrada" },
  u: { base: "u", clase: "cerrada" },
  "ü": { base: "u", clase: "cerrada" },
};

const Y_VOCALICA: Vocal = { base: "i", clase: "cerrada" };

function vocalEn(letras: readonly string[], i: number): Vocal | undefined {
  const letra = letras[i];
  if (letra === undefined) {
    return undefined;
  }
  // La y solo es vocal cuando cierra la palabra (hoy, muy, rey) o es la conjuncion.
  if (letra === "y") {
    return i === letras.length - 1 ? Y_VOCALICA : undefined;
  }
  return Object.hasOwn(VOCALES, letra) ? VOCALES[letra] : undefined;
}

function hayFrontera(anterior: Vocal, actual: Vocal): boolean {
  const abiertas = anterior.clase === "abierta" && actual.clase === "abierta";
  const tildeRompeDiptongo =
    (anterior.clase === "cerradaTonica" && actual.clase === "abierta") ||
    (anterior.clase === "abierta" && actual.clase === "cerradaTonica");
  const cerradasIguales = anterior.clase !== "abierta" && actual.clase !== "abierta" && anterior.base === actual.base;
  return abiertas || tildeRompeDiptongo || cerradasIguales;
}

// Fuente de las reglas de silabeo: PENDIENTE-FUENTE-SILABEO (ver fundamentos.ts).
// Cuenta nucleos vocalicos segun el silabeo ortografico: dentro de cada secuencia
// de vocales, cada par adyacente en hiato abre un nucleo nuevo. La h no corta la
// secuencia (prohi-bir), y la u muda de qu/gu nunca agrega fronteras.
export function contarSilabas(palabra: string): number {
  const letras = [...normalizar(palabra)];
  if (!letras.some((letra) => /\p{L}/u.test(letra))) {
    return 0;
  }
  let nucleos = 0;
  let anterior: Vocal | undefined;
  letras.forEach((letra, i) => {
    if (letra === "h") {
      return;
    }
    const vocal = vocalEn(letras, i);
    if (vocal === undefined) {
      anterior = undefined;
      return;
    }
    if (anterior === undefined || hayFrontera(anterior, vocal)) {
      nucleos++;
    }
    anterior = vocal;
  });
  return Math.max(1, nucleos);
}

export function similitud(
  a: readonly string[],
  b: readonly string[],
  medida: MedidaSimilitud,
  ignorar: ReadonlySet<string> = new Set(),
): number {
  let conjuntoA = new Set(a.filter((token) => !ignorar.has(token)));
  let conjuntoB = new Set(b.filter((token) => !ignorar.has(token)));
  // Si ambos textos solo tienen palabras ignoradas, se comparan completos: de lo
  // contrario dos textos identicos como "no lo se" darian similitud 0.
  if (conjuntoA.size === 0 && conjuntoB.size === 0) {
    conjuntoA = new Set(a);
    conjuntoB = new Set(b);
  }
  if (conjuntoA.size === 0 || conjuntoB.size === 0) {
    return 0;
  }
  let comunes = 0;
  for (const token of conjuntoA) {
    if (conjuntoB.has(token)) {
      comunes++;
    }
  }
  switch (medida) {
    case "jaccard":
      return comunes / (conjuntoA.size + conjuntoB.size - comunes);
    case "solapamiento":
      return comunes / Math.min(conjuntoA.size, conjuntoB.size);
  }
}
