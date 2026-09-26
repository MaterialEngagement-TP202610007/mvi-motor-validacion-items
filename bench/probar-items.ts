import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  cargarCatalogo,
  ErrorCatalogo,
  ErrorJson,
  IDS_COMPROBACION,
  interpretarJson,
  medirLote,
  type Catalogo,
} from "../src/nucleo/index.js";

// Uso: node dist/bench/probar-items.js <items.json> [--catalogo <ruta>] [--todas]
// El archivo puede ser una lista de items o un objeto { items, banco }.
const CATALOGO_PRUEBA = fileURLToPath(new URL("../../test/fixtures/catalogo-prueba.json", import.meta.url));

function fallar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const argumentos = process.argv.slice(2);
const todas = argumentos.includes("--todas");
const posicionCatalogo = argumentos.indexOf("--catalogo");
const rutaCatalogo = posicionCatalogo === -1 ? CATALOGO_PRUEBA : argumentos[posicionCatalogo + 1];
const valorDeCatalogo = posicionCatalogo === -1 ? -1 : posicionCatalogo + 1;
const rutaItems = argumentos.find((a, i) => !a.startsWith("--") && i !== valorDeCatalogo);
if (rutaItems === undefined || rutaCatalogo === undefined) {
  fallar("uso: npm run probar -- <items.json> [--catalogo <ruta>] [--todas]");
}

let catalogo: Catalogo;
try {
  const cargado = cargarCatalogo(rutaCatalogo);
  catalogo = cargado.catalogo;
  for (const aviso of cargado.advertencias) {
    console.log(`aviso del catalogo: ${aviso.ruta}: ${aviso.detalle} [${aviso.tipo}]`);
  }
} catch (error) {
  fallar(error instanceof ErrorCatalogo ? error.message : String(error));
}

let contenido: unknown;
try {
  contenido = interpretarJson(readFileSync(rutaItems, "utf8"));
} catch (error) {
  fallar(error instanceof ErrorJson ? `${rutaItems}: JSON mal formado: ${error.message}` : `no se pudo leer ${rutaItems}: ${String(error)}`);
}
const entrada = Array.isArray(contenido) ? { items: contenido } : contenido;

const resultado = medirLote(entrada, catalogo);
if (!resultado.ok) {
  fallar(["la entrada no cumple el contrato:", ...resultado.errores.map((e) => `  ${e.ruta}: ${e.mensaje}`)].join("\n"));
}
for (const aviso of resultado.avisos) {
  console.log(`aviso de entrada: ${aviso.ruta}: ${aviso.mensaje}`);
}

console.log(`catalogo ${catalogo.version} (${rutaCatalogo})\n`);
let aprobados = 0;
const disparosPorRegla = new Map<string, number>();
for (const medido of resultado.valor) {
  const disparadas = IDS_COMPROBACION.filter((id) => medido.mediciones[id].dispara);
  const aprobado = !disparadas.some((id) => medido.mediciones[id].severidad === "bloqueante");
  if (aprobado) {
    aprobados++;
  }
  console.log(`item ${medido.indice}${medido.id === undefined ? "" : ` (${medido.id})`}: ${aprobado ? "APROBADO" : "RECHAZADO"}`);
  for (const id of todas ? IDS_COMPROBACION : disparadas) {
    const m = medido.mediciones[id];
    const marca = m.dispara ? (m.severidad === "bloqueante" ? "BLOQUEA " : "ADVIERTE") : "pasa    ";
    console.log(`  ${marca} ${id}: medido ${m.valorMedido}, umbral ${m.umbral}`);
    console.log(`           ${m.mensaje}`);
    if (m.dispara) {
      disparosPorRegla.set(id, (disparosPorRegla.get(id) ?? 0) + 1);
    }
  }
  if (!todas && disparadas.length === 0) {
    console.log("  ninguna regla disparo");
  }
  console.log("");
}

console.log(`resumen: ${resultado.valor.length} items, ${aprobados} aprobados, ${resultado.valor.length - aprobados} rechazados`);
for (const id of IDS_COMPROBACION) {
  const cantidad = disparosPorRegla.get(id) ?? 0;
  if (cantidad > 0) {
    console.log(`  ${id}: disparo en ${cantidad} item(s)`);
  }
}
