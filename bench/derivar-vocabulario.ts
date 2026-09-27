import { readFileSync } from "node:fs";
import { esAlfabetico, normalizar, tokenizar } from "../src/nucleo/texto.js";

// Deriva el vocabulario de un nivel a partir de un banco de items: el conjunto de
// formas distintas de las palabras de contenido de enunciados y opciones, tal
// como aparecen (la comparacion del motor es por forma exacta, sin lematizar).
// Palabras de contenido: tokens alfabeticos que no estan en palabrasFuncionales.
//
// Uso: node dist/bench/derivar-vocabulario.js [datos/items-aprobados.json] [catalogos/vak-primaria.json]
// Imprime la lista en JSON, ordenada alfabeticamente.

interface Item {
  readonly enunciado: string;
  readonly opciones: ReadonlyArray<{ readonly texto: string }>;
}

const [rutaItems = "datos/items-aprobados.json", rutaCatalogo = "catalogos/vak-primaria.json"] = process.argv.slice(2);
const items = JSON.parse(readFileSync(rutaItems, "utf8")) as Item[];
const catalogo = JSON.parse(readFileSync(rutaCatalogo, "utf8")) as {
  reglas: Array<{ id: string; parametros: { palabrasFuncionales?: string[] } }>;
};
const listaFuncionales = catalogo.reglas.find((r) => r.id === "vocabulario-nivel")?.parametros.palabrasFuncionales;
if (!Array.isArray(listaFuncionales)) {
  throw new Error(`${rutaCatalogo}: vocabulario-nivel no tiene palabrasFuncionales`);
}
const funcionales = new Set(listaFuncionales.map(normalizar));

const vocabulario = new Set<string>();
for (const item of items) {
  for (const texto of [item.enunciado, ...item.opciones.map((o) => o.texto)]) {
    for (const token of tokenizar(texto)) {
      if (esAlfabetico(token) && !funcionales.has(token)) {
        vocabulario.add(token);
      }
    }
  }
}
console.log(JSON.stringify([...vocabulario].sort((a, b) => a.localeCompare(b, "es"))));
