import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { rutaRepo } from "./apoyo/rutas.js";

const IMPORTACION = /(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g;

function fuentes(directorio: string): Array<{ archivo: string; importaciones: string[] }> {
  return readdirSync(rutaRepo(directorio), { recursive: true })
    .filter((archivo) => archivo.endsWith(".ts"))
    .map((archivo) => {
      const contenido = readFileSync(rutaRepo(`${directorio}/${archivo}`), "utf8");
      const importaciones = [...contenido.matchAll(IMPORTACION)].map((m) => m[1] ?? m[2] ?? "");
      return { archivo: `${directorio}/${archivo}`, importaciones };
    });
}

describe("separacion entre nucleo y HTTP", () => {
  it("el nucleo no importa node:http ni la capa HTTP", () => {
    const nucleo = fuentes("src/nucleo");
    assert.ok(nucleo.some((f) => f.importaciones.length > 0), "no se encontraron importaciones que revisar");
    for (const { archivo, importaciones } of nucleo) {
      for (const destino of importaciones) {
        assert.ok(destino !== "node:http" && !destino.includes("/http/"), `${archivo} importa ${destino}`);
      }
    }
  });

  it("fuera del nucleo solo se importa su API publica", () => {
    const externos = [...fuentes("src/http"), ...fuentes("src").filter((f) => !f.archivo.includes("/nucleo/") && !f.archivo.includes("/http/"))];
    for (const { archivo, importaciones } of externos) {
      for (const destino of importaciones) {
        if (destino.includes("nucleo/")) {
          assert.ok(destino.endsWith("nucleo/index.js"), `${archivo} importa ${destino}`);
        }
      }
    }
  });
});
