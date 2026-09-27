import { readFileSync } from "node:fs";
import { esAlfabetico, normalizar, tokenizar } from "../../src/nucleo/texto.js";
import type { ItemAprobado } from "../../bench/negativos/generador.js";
import { rutaRepo } from "./rutas.js";

// Banco sintetico versionado para probar el generador y la evaluacion sin datos
// del instrumento, y un catalogo de prueba ajustado a el.
export function bancoSintetico(): ItemAprobado[] {
  return JSON.parse(readFileSync(rutaRepo("test/fixtures/evaluacion/aprobados-sinteticos.json"), "utf8")) as ItemAprobado[];
}

// Las pruebas modifican el catalogo como JSON arbitrario.
export function catalogoSintetico(): any {
  const prueba = JSON.parse(readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8"));
  const defecto = JSON.parse(readFileSync(rutaRepo("catalogos/vak-primaria.json"), "utf8"));
  const regla = (c: any, id: string) => c.reglas.find((r: { id: string }) => r.id === id);
  regla(prueba, "vocabulario-nivel").parametros.palabrasFuncionales = regla(defecto, "vocabulario-nivel").parametros.palabrasFuncionales;
  regla(prueba, "homogeneidad-opciones").parametros = regla(defecto, "homogeneidad-opciones").parametros;
  regla(prueba, "redaccion-positiva").parametros = regla(defecto, "redaccion-positiva").parametros;
  prueba.marcadores = {
    V: ["ver", "mirar", "imagen", "imagenes", "esquema", "esquemas", "mapa", "diagrama", "video", "colores"],
    A: ["escuchar", "oir", "sonido", "audio", "grabar", "voz", "grabadas"],
    K: ["tocar", "mover", "armar", "construir", "maqueta", "pieza", "manos", "pies"],
  };
  const banco = bancoSintetico();
  const funcionales = new Set<string>(regla(defecto, "vocabulario-nivel").parametros.palabrasFuncionales.map(normalizar));
  const vocabulario = new Set<string>();
  for (const item of banco) {
    for (const texto of [item.enunciado, ...item.opciones.map((o) => o.texto)]) {
      for (const token of tokenizar(texto)) {
        if (esAlfabetico(token) && !funcionales.has(token)) {
          vocabulario.add(token);
        }
      }
    }
  }
  prueba.niveles = [
    {
      nivel: 6,
      maxPalabrasEnunciado: Math.max(...banco.map((i) => tokenizar(i.enunciado).length)),
      rangoLegibilidad: { min: -1000, max: 149 },
      vocabulario: [...vocabulario],
    },
  ];
  return prueba;
}
