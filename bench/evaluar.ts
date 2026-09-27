import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { REGLAS_BARRIDAS, interpretarBarrido, rango, valoresPorDefecto } from "./evaluacion/barrido.js";
import { comoLista, entradasSinEditar, validarEtiquetas, type ItemEtiquetado } from "./evaluacion/conjuntos.js";
import { evaluar } from "./evaluacion/evaluador.js";
import { componerInforme } from "./evaluacion/informe.js";
import { aplicarProvisionales, interpretarProvisional, type ClaveProvisional } from "./evaluacion/provisionales.js";
import type { IdRegla } from "../src/nucleo/index.js";

// Evaluacion del nucleo sobre los conjuntos etiquetados; no usa la API.
// Uso: node dist/bench/evaluar.js --catalogo <ruta> [opciones]
//   --datos <dir>                 directorio de los conjuntos (por defecto datos)
//   --positivos|--construidos|--plantilla|--reales|--crudo <ruta>
//   --sin-plantilla               evalua los negativos construidos sin la plantilla
//   --provisional <clave>=<valor> valor para un umbral PENDIENTE (R5..R8, banco-umbral, banco-minimo)
//   --barrido <regla>=a:b:paso    rango de una regla barrida (por defecto R5 a R8)
//   --sin-barrido                 omite el barrido
//   --salida <dir>                directorio de resultados (por defecto evaluacion/resultados/<fecha>)

function fallar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const argumentos = process.argv.slice(2);
const valores = (nombre: string) => argumentos.flatMap((a, i) => (a === nombre && argumentos[i + 1] !== undefined ? [argumentos[i + 1]!] : []));
const valor = (nombre: string) => valores(nombre).at(-1);
const bandera = (nombre: string) => argumentos.includes(nombre);

const rutaCatalogo = valor("--catalogo") ?? fallar("falta --catalogo <ruta>");
const datos = valor("--datos") ?? "datos";
const primeraExistente = (...rutas: string[]) => rutas.find((r) => existsSync(r));
const rutas = {
  positivos: valor("--positivos") ?? primeraExistente(`${datos}/positivos.json`, `${datos}/items-aprobados.json`),
  construidos: valor("--construidos") ?? `${datos}/negativos-construidos.json`,
  plantilla: valor("--plantilla") ?? `${datos}/negativos-plantilla.json`,
  reales: valor("--reales") ?? `${datos}/negativos-reales.json`,
  crudo: valor("--crudo") ?? primeraExistente(`${datos}/lote-crudo.json`, `${datos}/items-no-aprobados.json`) ?? `${datos}/lote-crudo.json`,
};

try {
  if (rutas.positivos === undefined || !existsSync(rutas.positivos)) {
    fallar(`no se encontro el conjunto de positivos en ${datos}/ (positivos.json o items-aprobados.json); indicalo con --positivos`);
  }
  const leer = (ruta: string) => comoLista(JSON.parse(readFileSync(ruta, "utf8")), ruta);
  const aprobados = leer(rutas.positivos);
  const porId = new Map(aprobados.filter((a) => a.id !== undefined).map((a) => [a.id!, a]));
  const ausentes: string[] = [];

  let construidos: ItemEtiquetado[] | undefined;
  let plantilla: "incluida" | "excluida" | "ausente" = "ausente";
  if (existsSync(rutas.construidos)) {
    construidos = leer(rutas.construidos);
    if (existsSync(rutas.plantilla) && !bandera("--sin-plantilla")) {
      const entradas = leer(rutas.plantilla);
      const sinEditar = entradasSinEditar(entradas, porId);
      if (sinEditar.length > 0) {
        fallar(
          `${rutas.plantilla}: ${sinEditar.length} entrada(s) sin editar (manipulacion vacia o texto identico al item base):\n  ${sinEditar.join("\n  ")}\nEditalas o evalua sin la plantilla con --sin-plantilla.`,
        );
      }
      construidos = [...construidos, ...entradas];
      plantilla = "incluida";
    } else if (existsSync(rutas.plantilla)) {
      plantilla = "excluida";
    }
    const errores = validarEtiquetas(construidos, new Set(porId.keys()));
    if (errores.length > 0) {
      fallar(`negativos construidos con etiquetas invalidas:\n  ${errores.join("\n  ")}`);
    }
  } else {
    ausentes.push(`negativos-construidos (${rutas.construidos})`);
  }
  const opcional = (ruta: string, nombre: string) => {
    if (existsSync(ruta)) {
      return { ruta, items: leer(ruta) };
    }
    ausentes.push(`${nombre} (${ruta})`);
    return undefined;
  };
  const reales = opcional(rutas.reales, "negativos-reales");
  const crudo = opcional(rutas.crudo, "lote-crudo");

  const provisionales = new Map<ClaveProvisional, number>(valores("--provisional").map(interpretarProvisional));
  const { catalogo, usados } = aplicarProvisionales(JSON.parse(readFileSync(rutaCatalogo, "utf8")), provisionales);
  const opcionesPorItem = (catalogo as { opcionesPorItem: number }).opcionesPorItem;
  const personalizados = new Map<IdRegla, number[]>(valores("--barrido").map((b) => {
    const { regla, valores: v } = interpretarBarrido(b);
    return [regla, v];
  }));
  const barridos = bandera("--sin-barrido")
    ? []
    : [...new Set<IdRegla>([...REGLAS_BARRIDAS, ...personalizados.keys()])].map((regla) => ({
        regla,
        valores: personalizados.get(regla) ?? valoresPorDefecto(regla, opcionesPorItem),
      }));

  const resultado = evaluar({
    catalogo,
    aprobados: { ruta: rutas.positivos, items: aprobados },
    ...(construidos !== undefined && { construidos: { ruta: rutas.construidos, items: construidos } }),
    ...(reales !== undefined && { reales }),
    ...(crudo !== undefined && { crudo }),
    barridos,
    umbralesBanco: bandera("--sin-barrido") ? [] : rango(0.35, 0.95, 0.05),
  });

  const fecha = new Date().toISOString().replace(/\.\d+Z$/, "").replace(/:/g, "-");
  const informe = componerInforme(resultado, {
    fecha,
    rutaCatalogo,
    plantilla,
    rutaPlantilla: rutas.plantilla,
    ausentes,
    provisionales: usados,
  });
  const salida = valor("--salida") ?? `evaluacion/resultados/${fecha}`;
  mkdirSync(salida, { recursive: true });
  for (const [nombre, contenido] of Object.entries(informe.archivos)) {
    writeFileSync(`${salida}/${nombre}`, contenido);
  }
  console.log(informe.texto);
  console.log(`Resultados en ${salida}/`);
} catch (error) {
  fallar(error instanceof Error ? error.message : String(error));
}
