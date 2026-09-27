import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { contarMarcadores } from "../src/nucleo/reglas/correspondencia-dimension.js";
import { negacionesPorClausula } from "../src/nucleo/reglas/redaccion-positiva.js";
import { categoriaDeInicio } from "../src/nucleo/reglas/homogeneidad-opciones.js";
import { contarFrases, contarSilabas, esAlfabetico, normalizar, similitud, tokenizar } from "../src/nucleo/texto.js";
import type { Dimension, ParametrosReglas } from "../src/nucleo/tipos.js";

// Construye negativos a partir de los items aprobados: cada uno rompe una sola
// regla. Como el catalogo aun no esta calibrado, "una sola regla" se comprueba
// con invariantes que no dependen de los valores PENDIENTE: cada medida de las
// demas reglas debe quedar dentro del rango observado en los aprobados, y cada
// opcion debe conservar un texto que en el banco tenia su misma dimension.
//
// Uso: node dist/bench/construir-negativos.js [datos/items-aprobados.json] [--sobrescribir]
//      node dist/bench/construir-negativos.js --reemplazar <id>[,<id>...]
//      node dist/bench/construir-negativos.js --verificar
// Sin --sobrescribir no toca archivos existentes: la plantilla se edita a mano.
// --reemplazar sustituye solo los negativos indicados, con el mismo id y en la
// misma posicion, tomando la siguiente base valida que su regla no use aun.
// Cuando el catalogo ya tiene marcadores, la verificacion exige ademas que la
// manipulacion no deje sin marcadores propios ninguna opcion que los tenia.

interface Opcion {
  texto: string;
  dimension: Dimension;
}

interface ItemAprobado {
  id: string;
  enunciado: string;
  dimensionDeclarada: Dimension;
  nivel: number;
  opciones: Opcion[];
}

interface Negativo {
  id: string;
  reglasVioladas: [string];
  itemOrigen: string;
  manipulacion: string;
  revisar?: string;
  enunciado: string;
  dimensionDeclarada: Dimension;
  nivel: number;
  opciones: Opcion[];
}

const POR_REGLA = 10;
const argumentos = process.argv.slice(2);
const sobrescribir = argumentos.includes("--sobrescribir");
const posicionReemplazo = argumentos.indexOf("--reemplazar");
const aReemplazar = posicionReemplazo === -1 ? [] : (argumentos[posicionReemplazo + 1] ?? "").split(",").filter((x) => x !== "");
const rutaAprobados =
  argumentos.find((a, i) => !a.startsWith("--") && i !== posicionReemplazo + 1) ?? "datos/items-aprobados.json";
const aprobados = JSON.parse(readFileSync(rutaAprobados, "utf8")) as ItemAprobado[];
const defecto = JSON.parse(readFileSync("catalogos/vak-primaria.json", "utf8")) as {
  marcadores: Record<Dimension, unknown>;
  reglas: Array<{ id: string; parametros: Record<string, unknown> }>;
};
const marcadores = (["V", "A", "K"] as const).every((d) => Array.isArray(defecto.marcadores[d]))
  ? (defecto.marcadores as Record<Dimension, string[]>)
  : undefined;
const marcadoresPropios = (o: Opcion) =>
  marcadores === undefined ? 0 : contarMarcadores(tokenizar(o.texto), marcadores[o.dimension]);

function parametrosDe(id: string): Record<string, unknown> {
  const regla = defecto.reglas.find((r) => r.id === id);
  if (regla === undefined) {
    throw new Error(`el catalogo por defecto no tiene la regla ${id}`);
  }
  return regla.parametros;
}

const conjunto = (lista: unknown) => new Set((lista as string[]).map(normalizar));
const parametrosR6 = parametrosDe("homogeneidad-opciones") as unknown as ParametrosReglas["homogeneidad-opciones"];
const funcionales = conjunto(parametrosDe("vocabulario-nivel")["palabrasFuncionales"]);
const parametrosR4 = parametrosDe("redaccion-positiva");
const listasR4 = {
  negadores: conjunto(parametrosR4["negadores"]),
  terminosNegativos: conjunto(parametrosR4["terminosNegativos"]),
  conectores: conjunto(parametrosR4["conectores"]),
};

interface Perfil {
  palabras: number;
  silabasPor100: number;
  frasesPor100: number;
  contenido: Set<string>;
  negaciones: number;
  desviacion: number;
  homogeneidad: number;
  solapamiento: number;
  composicionCorrecta: boolean;
}

function perfil(item: { enunciado: string; opciones: Opcion[]; dimensionDeclarada: Dimension }): Perfil {
  const tokens = tokenizar(item.enunciado);
  const alfabeticas = tokens.filter(esAlfabetico);
  const silabas = alfabeticas.reduce((suma, palabra) => suma + contarSilabas(palabra), 0);
  const frases = Math.max(1, contarFrases(item.enunciado));
  const tokensOpciones = item.opciones.map((o) => tokenizar(o.texto));
  const contenido = new Set(
    [tokens, ...tokensOpciones].flat().filter((t) => esAlfabetico(t) && !funcionales.has(t)),
  );

  const enEnunciado = negacionesPorClausula(item.enunciado, listasR4);
  const enOpciones = item.opciones.map((o) => negacionesPorClausula(o.texto, listasR4));
  const cruzada = enEnunciado > 0 && enOpciones.some((n) => n > 0) ? 2 : 0;

  const longitudes = tokensOpciones.map((t) => t.length);
  const media = longitudes.reduce((a, b) => a + b, 0) / longitudes.length;
  const categorias = tokensOpciones.map((t) => categoriaDeInicio(t, parametrosR6));
  const frecuencias = new Map<string, number>();
  for (const c of categorias) {
    frecuencias.set(c, (frecuencias.get(c) ?? 0) + 1);
  }
  let solapamiento = 0;
  for (let i = 0; i < tokensOpciones.length; i++) {
    for (let j = i + 1; j < tokensOpciones.length; j++) {
      solapamiento = Math.max(solapamiento, similitud(tokensOpciones[i]!, tokensOpciones[j]!, "solapamiento", funcionales));
    }
  }
  const reparto: Record<Dimension, number> = { V: 0, A: 0, K: 0 };
  for (const o of item.opciones) {
    reparto[o.dimension]++;
  }
  const composicionCorrecta =
    item.opciones.length === 4 &&
    (["V", "A", "K"] as const).every((d) => reparto[d] === (d === item.dimensionDeclarada ? 2 : 1));

  return {
    palabras: tokens.length,
    silabasPor100: (100 * silabas) / alfabeticas.length,
    frasesPor100: (100 * frases) / alfabeticas.length,
    contenido,
    negaciones: Math.max(enEnunciado, ...enOpciones, cruzada),
    desviacion: Math.max(...longitudes.map((l) => Math.abs(l - media) / media)),
    homogeneidad: Math.max(...frecuencias.values()) / categorias.length,
    solapamiento,
    composicionCorrecta,
  };
}

function similitudConBanco(enunciado: string, excluir: string): number {
  const tokens = tokenizar(enunciado);
  return Math.max(
    0,
    ...aprobados.filter((a) => a.id !== excluir).map((a) => similitud(tokens, tokenizar(a.enunciado), "jaccard", funcionales)),
  );
}

const perfiles = new Map(aprobados.map((a) => [a.id, perfil(a)]));
const valores = (f: (p: Perfil) => number) => [...perfiles.values()].map(f);
const limites = {
  palabras: Math.max(...valores((p) => p.palabras)),
  silabas: [Math.min(...valores((p) => p.silabasPor100)), Math.max(...valores((p) => p.silabasPor100))],
  frases: [Math.min(...valores((p) => p.frasesPor100)), Math.max(...valores((p) => p.frasesPor100))],
  desviacion: Math.max(...valores((p) => p.desviacion)),
  solapamiento: Math.max(...valores((p) => p.solapamiento)),
  independencia: Math.max(...aprobados.map((a) => similitudConBanco(a.enunciado, a.id))),
};
const contenidoBanco = new Set([...perfiles.values()].flatMap((p) => [...p.contenido]));
const dimensionesDeTexto = new Map<string, Set<Dimension>>();
for (const a of aprobados) {
  for (const o of a.opciones) {
    const clave = normalizar(o.texto);
    dimensionesDeTexto.set(clave, (dimensionesDeTexto.get(clave) ?? new Set()).add(o.dimension));
  }
}

interface Verificacion {
  objetivo: boolean;
  alteradas: string[];
  opcionesSinVerificar: number[];
}

const dentro = (valor: number, [min, max]: number[]) => valor >= min! - 1e-9 && valor <= max! + 1e-9;

function verificar(negativo: Negativo): Verificacion {
  const regla = negativo.reglasVioladas[0];
  const p = perfil(negativo);
  const base = perfiles.get(negativo.itemOrigen)!;
  const independencia = similitudConBanco(negativo.enunciado, negativo.itemOrigen);

  // Una opcion conserva sus marcadores si su texto es, o contiene integro, un texto
  // aprobado de su misma dimension (caso de la opcion repetida en longitud-opciones).
  const opcionesSinVerificar: number[] = [];
  let marcadoresAlterados = false;
  const itemBase = aprobados.find((a) => a.id === negativo.itemOrigen)!;
  const marcadoresPerdidos =
    marcadores !== undefined &&
    negativo.opciones.some((o, i) => marcadoresPropios(itemBase.opciones[i]!) > 0 && marcadoresPropios(o) === 0);
  negativo.opciones.forEach((o, i) => {
    const texto = normalizar(o.texto);
    const dims = dimensionesDeTexto.get(texto);
    if (dims !== undefined) {
      marcadoresAlterados ||= !dims.has(o.dimension);
      return;
    }
    const contiene = [...dimensionesDeTexto].some(([aprobado, d]) => d.has(o.dimension) && texto.includes(aprobado));
    if (!contiene && marcadores === undefined) {
      opcionesSinVerificar.push(i + 1);
    }
  });

  const rompe: Record<string, boolean> = {
    "longitud-enunciado": p.palabras > limites.palabras,
    "legibilidad-nivel": !dentro(p.silabasPor100, limites.silabas) || !dentro(p.frasesPor100, limites.frases),
    "vocabulario-nivel": [...p.contenido].some((t) => !contenidoBanco.has(t)),
    "redaccion-positiva": p.negaciones >= 2,
    "longitud-opciones": p.desviacion > limites.desviacion + 1e-9,
    "homogeneidad-opciones": Math.abs(p.homogeneidad - base.homogeneidad) > 1e-9,
    "exclusividad-opciones": p.solapamiento > limites.solapamiento + 1e-9,
    "independencia-banco": independencia > limites.independencia + 1e-9,
    "correspondencia-dimension": marcadoresAlterados || marcadoresPerdidos,
    "composicion-dimensiones": !p.composicionCorrecta,
  };
  const objetivos: Record<string, boolean> = {
    "longitud-enunciado": p.palabras >= 2 * limites.palabras,
    "longitud-opciones": p.desviacion > limites.desviacion + 1e-9,
    "exclusividad-opciones": p.solapamiento >= 0.75 && p.solapamiento > limites.solapamiento + 1e-9,
    "independencia-banco": independencia >= 1 - 1e-9,
    "correspondencia-dimension": marcadoresAlterados && (marcadores === undefined || marcadoresPerdidos),
    "composicion-dimensiones": !p.composicionCorrecta,
  };
  return {
    objetivo: objetivos[regla] ?? false,
    alteradas: Object.keys(rompe).filter((r) => r !== regla && rompe[r]),
    opcionesSinVerificar,
  };
}

const primeraPalabra = (texto: string) => texto.trim().split(/\s+/)[0] ?? "";
const restoTrasPrimera = (texto: string) => texto.trim().split(/\s+/).slice(1).join(" ");
const porId = [...aprobados].sort((a, b) => Number(a.id) - Number(b.id));
const copiar = (a: ItemAprobado) => JSON.parse(JSON.stringify(a)) as ItemAprobado;

function negativo(regla: string, n: number, base: ItemAprobado, cambios: Partial<ItemAprobado>, manipulacion: string): Negativo {
  const item = { ...copiar(base), ...cambios };
  return {
    id: `nc-${regla}-${String(n).padStart(2, "0")}`,
    reglasVioladas: [regla],
    itemOrigen: base.id,
    manipulacion,
    enunciado: item.enunciado,
    dimensionDeclarada: item.dimensionDeclarada,
    nivel: item.nivel,
    opciones: item.opciones,
  };
}

// Cada generador propone un candidato por item base; solo se aceptan los que
// rompen su regla y dejan intactas las demas segun verificar().
type Generador = (base: ItemAprobado, n: number, usados: Set<string>) => Negativo | undefined;

const generadores: Record<string, { orden: ItemAprobado[]; generar: Generador }> = {
  "longitud-enunciado": {
    orden: [...porId].sort((a, b) => perfiles.get(b.id)!.palabras - perfiles.get(a.id)!.palabras),
    generar: (base, n) => {
      const palabras = perfiles.get(base.id)!.palabras;
      const veces = Math.ceil((2 * limites.palabras) / palabras);
      return negativo("longitud-enunciado", n, base, { enunciado: Array(veces).fill(base.enunciado.trim()).join(" ") },
        `enunciado completo repetido ${veces} veces, de ${palabras} a ${palabras * veces} palabras; mismo vocabulario y misma proporcion de silabas y frases`);
    },
  },
  "longitud-opciones": {
    orden: porId,
    generar: (base, n) => {
      const longitudes = base.opciones.map((o) => tokenizar(o.texto).length);
      const media = longitudes.reduce((a, b) => a + b, 0) / longitudes.length;
      const i = longitudes.indexOf(Math.min(...longitudes));
      const veces = Math.ceil((3 * media) / longitudes[i]!);
      const opciones = copiar(base).opciones;
      opciones[i]!.texto = Array(veces).fill(base.opciones[i]!.texto.trim()).join(" ");
      return negativo("longitud-opciones", n, base, { opciones },
        `opcion ${i + 1} repetida ${veces} veces, de ${longitudes[i]} a ${longitudes[i]! * veces} palabras (media original ${media.toFixed(2)}); las otras tres sin cambios`);
    },
  },
  "exclusividad-opciones": {
    orden: porId,
    generar: (base, n) => {
      const [i, j] = base.opciones.flatMap((o, k) => (o.dimension === base.dimensionDeclarada ? [k] : []));
      if (i === undefined || j === undefined) {
        return undefined;
      }
      const resto = restoTrasPrimera(base.opciones[i]!.texto);
      const nuevo = `${primeraPalabra(base.opciones[j]!.texto)} ${resto}`;
      if (resto === "" || normalizar(nuevo) === normalizar(base.opciones[i]!.texto)) {
        return undefined;
      }
      const opciones = copiar(base).opciones;
      opciones[j]!.texto = nuevo;
      return negativo("exclusividad-opciones", n, base, { opciones },
        `opcion ${j + 1} reescrita con el texto de la opcion ${i + 1} (misma dimension ${base.dimensionDeclarada}) conservando solo su primera palabra`);
    },
  },
  "independencia-banco": {
    orden: porId,
    generar: (base, n, usados) => {
      const corto = perfiles.get(base.id)!.palabras <= 13;
      for (const donante of porId) {
        if (donante.id === base.id || usados.has(donante.id) || (perfiles.get(donante.id)!.palabras <= 13) !== corto) {
          continue;
        }
        // el y un son articulos de una silaba: el cambio no altera la legibilidad.
        let cambios = 0;
        const enunciado = donante.enunciado.replace(/(^|[^\p{L}])(el|un)(?=$|[^\p{L}])/giu, (_, previo: string, palabra: string) => {
          cambios++;
          const sustituto = palabra.toLowerCase() === "el" ? "un" : "el";
          return previo + (palabra[0] === palabra[0]!.toUpperCase() ? sustituto[0]!.toUpperCase() + sustituto.slice(1) : sustituto);
        });
        if (cambios === 0) {
          continue;
        }
        const candidato = negativo("independencia-banco", n, base, { enunciado },
          `enunciado copiado del item ${donante.id} cambiando solo articulos el/un (${cambios} sustitucion(es)); opciones del item ${base.id} sin cambios`);
        const v = verificar(candidato);
        if (v.objetivo && v.alteradas.length === 0) {
          usados.add(donante.id);
          return candidato;
        }
      }
      return undefined;
    },
  },
  "correspondencia-dimension": {
    orden: porId,
    generar: (base, n) => {
      const a = base.opciones.findIndex((o) => o.dimension === base.dimensionDeclarada);
      const b = base.opciones.findIndex((o) => o.dimension !== base.dimensionDeclarada);
      const opciones = copiar(base).opciones;
      const [da, db] = [opciones[a]!.dimension, opciones[b]!.dimension];
      opciones[a]!.dimension = db;
      opciones[b]!.dimension = da;
      return negativo("correspondencia-dimension", n, base, { opciones },
        `intercambiado el campo dimension de la opcion ${a + 1} (${da}) y la opcion ${b + 1} (${db}); textos sin cambios`);
    },
  },
  "composicion-dimensiones": {
    orden: porId,
    generar: (base, n, usados) => {
      const d = base.dimensionDeclarada;
      const k = base.opciones.map((o, i) => (o.dimension !== d ? i : -1)).filter((i) => i >= 0).pop()!;
      const quitada = base.opciones[k]!.dimension;
      const categoria = categoriaDeInicio(tokenizar(base.opciones[k]!.texto), parametrosR6);
      for (const donante of porId) {
        if (donante.id === base.id) {
          continue;
        }
        for (const [m, o] of donante.opciones.entries()) {
          const clave = `${donante.id}/${m}`;
          if (o.dimension !== d || usados.has(clave) || categoriaDeInicio(tokenizar(o.texto), parametrosR6) !== categoria) {
            continue;
          }
          const opciones = copiar(base).opciones;
          opciones[k] = { texto: o.texto, dimension: d };
          const otra = (["V", "A", "K"] as const).find((x) => x !== d && x !== quitada)!;
          const candidato = negativo("composicion-dimensiones", n, base, { opciones },
            `opcion ${k + 1} (${quitada}) sustituida por la opcion ${m + 1} (${d}) del item ${donante.id} y marcada ${d}: reparto ${d}:3 ${otra}:1 ${quitada}:0`);
          const v = verificar(candidato);
          if (v.objetivo && v.alteradas.length === 0) {
            usados.add(clave);
            return candidato;
          }
        }
      }
      return undefined;
    },
  },
};

// Se conserva el orden de campos del archivo: revisar va junto a manipulacion.
function conRevision(n: Negativo, opciones: number[]): Negativo {
  const { enunciado, dimensionDeclarada, nivel, opciones: lista, ...cabecera } = n;
  return {
    ...cabecera,
    revisar: `marcadores sin verificar: la opcion ${opciones.join(", ")} tiene texto nuevo; comprobar que conserva marcadores de su dimension una vez cargado el catalogo`,
    enunciado,
    dimensionDeclarada,
    nivel,
    opciones: lista,
  };
}

function aceptable(candidato: Negativo | undefined): Verificacion | undefined {
  const v = candidato === undefined ? undefined : verificar(candidato);
  return v !== undefined && v.objetivo && v.alteradas.length === 0 ? v : undefined;
}

function reemplazar(ids: readonly string[]): void {
  const ruta = "datos/negativos-construidos.json";
  const existentes = JSON.parse(readFileSync(ruta, "utf8")) as Negativo[];
  for (const id of ids) {
    const posicion = existentes.findIndex((n) => n.id === id);
    if (posicion === -1) {
      throw new Error(`no existe el negativo ${id} en ${ruta}`);
    }
    const anterior = existentes[posicion]!;
    const regla = anterior.reglasVioladas[0];
    const { orden, generar } = generadores[regla]!;
    const usadas = new Set(existentes.filter((n) => n.reglasVioladas[0] === regla).map((n) => n.itemOrigen));
    const numero = Number(id.slice(id.lastIndexOf("-") + 1));
    let sustituto: Negativo | undefined;
    for (const base of orden) {
      if (usadas.has(base.id)) {
        continue;
      }
      const candidato = generar(base, numero, new Set());
      if (aceptable(candidato) !== undefined) {
        sustituto = candidato;
        break;
      }
    }
    if (sustituto === undefined) {
      console.log(`${id}: no hay otra base valida para ${regla}; se conserva`);
      continue;
    }
    existentes[posicion] = sustituto;
    console.log(`${id}: sustituido (base ${anterior.itemOrigen} -> ${sustituto.itemOrigen})`);
  }
  writeFileSync(ruta, `${JSON.stringify(existentes, null, 2)}\n`);
}

function generarTodo(): void {
  const construidos: Negativo[] = [];
  const resumen: string[] = [];
  let sinVerificarMarcadores = 0;
  for (const [regla, { orden, generar }] of Object.entries(generadores)) {
    const usados = new Set<string>();
    const aceptados: Negativo[] = [];
    let descartados = 0;
    for (const base of orden) {
      if (aceptados.length === POR_REGLA) {
        break;
      }
      const candidato = generar(base, aceptados.length + 1, usados);
      const v = aceptable(candidato);
      if (candidato === undefined || v === undefined) {
        descartados++;
        continue;
      }
      if (v.opcionesSinVerificar.length > 0) {
        sinVerificarMarcadores++;
        aceptados.push(conRevision(candidato, v.opcionesSinVerificar));
      } else {
        aceptados.push(candidato);
      }
    }
    construidos.push(...aceptados);
    resumen.push(`${regla}: ${aceptados.length} generados, ${descartados} bases descartadas por la verificacion`);
  }

  const plantilla: Negativo[] = [];
  const bases: Record<string, (a: ItemAprobado) => boolean> = {
    "vocabulario-nivel": () => true,
    "legibilidad-nivel": () => true,
    "redaccion-positiva": (a) => perfiles.get(a.id)!.negaciones === 0,
    "homogeneidad-opciones": (a) => perfiles.get(a.id)!.homogeneidad === 1,
  };
  for (const [regla, admite] of Object.entries(bases)) {
    porId.filter(admite).slice(0, POR_REGLA).forEach((base, i) => {
      const entrada = negativo(regla, i + 1, base, {}, "");
      plantilla.push({ ...entrada, id: `np-${regla}-${String(i + 1).padStart(2, "0")}` });
    });
  }

  for (const [ruta, contenido] of [
    ["datos/negativos-construidos.json", construidos],
    ["datos/negativos-plantilla.json", plantilla],
  ] as const) {
    if (existsSync(ruta) && !sobrescribir) {
      console.log(`${ruta} ya existe y no se modifica (usar --sobrescribir para regenerarlo)`);
    } else {
      writeFileSync(ruta, `${JSON.stringify(contenido, null, 2)}\n`);
      console.log(`${ruta} escrito`);
    }
  }
  console.log(resumen.join("\n"));
  console.log(`total generados: ${construidos.length}; marcados con "revisar" (marcadores sin verificar hasta cargar el catalogo): ${sinVerificarMarcadores}`);
  console.log(`plantilla: ${plantilla.length} entradas (${Object.keys(bases).map((r) => `${r} ${plantilla.filter((p) => p.reglasVioladas[0] === r).length}`).join(", ")})`);
  console.log(`limites observados en los aprobados: palabras ${limites.palabras}, desviacion ${limites.desviacion.toFixed(4)}, solapamiento ${limites.solapamiento.toFixed(4)}, jaccard entre enunciados ${limites.independencia.toFixed(4)}`);
}

// Solo lectura: vuelve a verificar los negativos existentes con el catalogo actual.
function verificarExistentes(): void {
  const existentes = JSON.parse(readFileSync("datos/negativos-construidos.json", "utf8")) as Negativo[];
  let correctos = 0;
  for (const n of existentes) {
    const v = verificar(n);
    if (v.objetivo && v.alteradas.length === 0) {
      correctos++;
    } else {
      const motivos = [...(v.objetivo ? [] : [`no rompe ${n.reglasVioladas[0]}`]), ...v.alteradas.map((r) => `rompe tambien ${r}`)];
      console.log(`${n.id} (base ${n.itemOrigen}): ${motivos.join("; ")}`);
    }
  }
  console.log(`${correctos} de ${existentes.length} rompen solo su regla${marcadores === undefined ? " (sin marcadores en el catalogo)" : " (con los marcadores del catalogo)"}`);
}

if (argumentos.includes("--verificar")) {
  verificarExistentes();
} else if (aReemplazar.length > 0) {
  reemplazar(aReemplazar);
} else {
  generarTodo();
}
