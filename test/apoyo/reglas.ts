import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verificarCatalogo } from "../../src/nucleo/catalogo/verificador.js";
import {
  crearContexto,
  prepararItem,
  type Comparable,
  type Medicion,
  type Regla,
} from "../../src/nucleo/reglas/index.js";
import type { Catalogo, Item } from "../../src/nucleo/tipos.js";
import { rutaRepo } from "./rutas.js";

// Las pruebas modifican el catalogo como JSON arbitrario antes de verificarlo.
type CatalogoMutable = any;

export function catalogoPrueba(modificar?: (catalogo: CatalogoMutable) => void): Catalogo {
  const crudo = JSON.parse(readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8"));
  modificar?.(crudo);
  const resultado = verificarCatalogo(crudo);
  assert.ok(resultado.valido && resultado.catalogo !== undefined, JSON.stringify(resultado.hallazgos, null, 2));
  return resultado.catalogo;
}

export function reglaCruda(catalogo: CatalogoMutable, id: string): CatalogoMutable {
  return catalogo.reglas.find((regla: { id: string }) => regla.id === id);
}

export function itemBase(cambios: Partial<Item> = {}): Item {
  return {
    enunciado: "¿Como prefieres aprender un tema nuevo?",
    dimensionDeclarada: "V",
    nivel: 6,
    opciones: [
      { texto: "Ver imagenes del tema", dimension: "V" },
      { texto: "Mirar un video del tema", dimension: "V" },
      { texto: "Escuchar una explicacion", dimension: "A" },
      { texto: "Hacer un experimento", dimension: "K" },
    ],
    ...cambios,
  };
}

export function conTextos(textos: readonly string[], cambios: Partial<Item> = {}): Item {
  const base = itemBase(cambios);
  return {
    ...base,
    opciones: base.opciones.map((opcion, i) => ({ ...opcion, texto: textos[i] ?? opcion.texto })),
  };
}

export interface OpcionesMedicion {
  readonly catalogo?: Catalogo;
  readonly comparables?: readonly Comparable[];
}

export function medir(regla: Regla, item: Item, opciones: OpcionesMedicion = {}): Medicion {
  const catalogo = opciones.catalogo ?? catalogoPrueba();
  const nivel = catalogo.niveles.find((candidato) => candidato.nivel === item.nivel);
  assert.ok(nivel !== undefined, `el catalogo de prueba no tiene el nivel ${item.nivel}`);
  return regla.medir(prepararItem(item), crearContexto(catalogo, nivel, opciones.comparables ?? []));
}
