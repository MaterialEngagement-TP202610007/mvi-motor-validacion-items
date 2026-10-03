import { readFileSync, writeFileSync } from "node:fs";
import { expandirVocabulario, formatearLista, reemplazarVocabulario } from "./vocabulario/expandir.js";

// Expande por flexion regular la lista base del vocabulario del nivel 6 (ADR-0026).
// Lee SIEMPRE la lista base versionada, nunca el catalogo ya expandido, para que el resultado sea reproducible.
//
// Uso: node dist/bench/expandir-vocabulario.js [catalogos/derivacion/vocabulario-base-nivel-6.json] [--catalogo catalogos/vak-primaria.json]
// Sin --catalogo imprime la lista expandida (JSON, varias palabras por linea); con --catalogo sustituye
// `niveles[0].vocabulario` en ese archivo y deja el resto igual. Los conteos salen por la salida de error.

const ANCHO_CATALOGO = 100;
const argumentos = process.argv.slice(2);
const posicion = argumentos.indexOf("--catalogo");
const rutaCatalogo = posicion === -1 ? undefined : argumentos[posicion + 1];
if (posicion !== -1 && rutaCatalogo === undefined) {
  console.error("uso: node dist/bench/expandir-vocabulario.js [base.json] [--catalogo ruta]");
  process.exit(1);
}
const rutaBase = argumentos.find((a, i) => !a.startsWith("--") && i !== posicion + 1) ?? "catalogos/derivacion/vocabulario-base-nivel-6.json";

const base = JSON.parse(readFileSync(rutaBase, "utf8")) as string[];
const { vocabulario, conteos } = expandirVocabulario(base);
console.error(`base ${conteos.base}, flexion nominal +${conteos.nominal}, verbal +${conteos.verbal}, adverbios cerrados +${conteos.cerradas}, total ${conteos.total}`);

if (rutaCatalogo === undefined) {
  console.log(`[\n${formatearLista(vocabulario, "  ", ANCHO_CATALOGO)}\n]`);
} else {
  writeFileSync(rutaCatalogo, reemplazarVocabulario(readFileSync(rutaCatalogo, "utf8"), vocabulario, ANCHO_CATALOGO));
}
