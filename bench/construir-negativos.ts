import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { entradasSinEditar, type ItemEtiquetado } from "./evaluacion/conjuntos.js";
import { crearGenerador, type CatalogoParaGenerar, type ItemAprobado, type Negativo } from "./negativos/generador.js";

// Uso: node dist/bench/construir-negativos.js [datos/items-aprobados.json] [--sobrescribir]
//      node dist/bench/construir-negativos.js --reemplazar <id>[,<id>...]
//      node dist/bench/construir-negativos.js --verificar
// Sin --sobrescribir no toca archivos existentes: la plantilla se edita a mano.
// --reemplazar sustituye solo los negativos indicados, con el mismo id y en la
// misma posicion, tomando la siguiente base valida que su regla no use aun.
// --verificar solo lee: vuelve a verificar los negativos con el catalogo actual,
// incluidas las entradas ya editadas de la plantilla.
// --solo-plantilla (con --sobrescribir) regenera solo la plantilla.

const RUTA_CONSTRUIDOS = "datos/negativos-construidos.json";
const RUTA_PLANTILLA = "datos/negativos-plantilla.json";

const argumentos = process.argv.slice(2);
const posicionReemplazo = argumentos.indexOf("--reemplazar");
const aReemplazar = posicionReemplazo === -1 ? [] : (argumentos[posicionReemplazo + 1] ?? "").split(",").filter((x) => x !== "");
const rutaAprobados =
  argumentos.find((a, i) => !a.startsWith("--") && i !== posicionReemplazo + 1) ?? "datos/items-aprobados.json";

const leer = <T>(ruta: string) => JSON.parse(readFileSync(ruta, "utf8")) as T;
const escribir = (ruta: string, contenido: unknown) => writeFileSync(ruta, `${JSON.stringify(contenido, null, 2)}\n`);

const aprobados = leer<ItemAprobado[]>(rutaAprobados);
const generador = crearGenerador(aprobados, leer<CatalogoParaGenerar>("catalogos/vak-primaria.json"));

if (argumentos.includes("--verificar")) {
  const { correctos, fallos } = generador.verificarTodos(leer<Negativo[]>(RUTA_CONSTRUIDOS));
  for (const fallo of fallos) {
    console.log(fallo);
  }
  const total = correctos + fallos.length;
  console.log(`${RUTA_CONSTRUIDOS}: ${correctos} de ${total} rompen solo su regla${generador.conMarcadores ? " (con los marcadores del catalogo)" : " (sin marcadores en el catalogo)"}`);
  if (existsSync(RUTA_PLANTILLA)) {
    const plantilla = leer<Negativo[]>(RUTA_PLANTILLA);
    const pendientes = new Set(entradasSinEditar(plantilla as unknown as ItemEtiquetado[], new Map(aprobados.map((a) => [a.id, a as unknown as ItemEtiquetado]))));
    const editadas = plantilla.filter((n) => !pendientes.has(n.id));
    const resultado = generador.verificarTodos(editadas);
    for (const fallo of resultado.fallos) {
      console.log(fallo);
    }
    console.log(`${RUTA_PLANTILLA}: ${resultado.correctos} de ${editadas.length} editadas rompen solo su regla; ${pendientes.size} sin editar`);
  }
} else if (aReemplazar.length > 0) {
  const { resultado, mensajes } = generador.reemplazar(leer<Negativo[]>(RUTA_CONSTRUIDOS), aReemplazar);
  escribir(RUTA_CONSTRUIDOS, resultado);
  console.log(mensajes.join("\n"));
} else {
  const { construidos, plantilla, resumen, sinVerificarMarcadores } = generador.generarTodo();
  const destinos = argumentos.includes("--solo-plantilla")
    ? ([[RUTA_PLANTILLA, plantilla]] as const)
    : ([
        [RUTA_CONSTRUIDOS, construidos],
        [RUTA_PLANTILLA, plantilla],
      ] as const);
  for (const [ruta, contenido] of destinos) {
    if (existsSync(ruta) && !argumentos.includes("--sobrescribir")) {
      console.log(`${ruta} ya existe y no se modifica (usar --sobrescribir para regenerarlo)`);
    } else {
      escribir(ruta, contenido);
      console.log(`${ruta} escrito`);
    }
  }
  const { limites } = generador;
  console.log(resumen.join("\n"));
  console.log(`total generados: ${construidos.length}; marcados con "revisar": ${sinVerificarMarcadores}`);
  console.log(`plantilla: ${plantilla.length} entradas`);
  console.log(`limites observados en los aprobados: palabras ${limites.palabras}, desviacion ${limites.desviacion.toFixed(4)}, solapamiento ${limites.solapamiento.toFixed(4)}, jaccard entre enunciados ${limites.independencia.toFixed(4)}`);
}
