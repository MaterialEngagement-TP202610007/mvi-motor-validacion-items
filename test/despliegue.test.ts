import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import paquete from "../package.json" with { type: "json" };
import { rutaRepo } from "./apoyo/rutas.js";

const render = readFileSync(rutaRepo("render.yaml"), "utf8");

function campo(nombre: string): string | undefined {
  // Admite el guion de elemento de lista de YAML ("  - type: web").
  return new RegExp(`^\\s*(?:-\\s+)?${nombre}:\\s*(.+?)\\s*$`, "m").exec(render)?.[1];
}

describe("render.yaml", () => {
  it("arranca con el mismo archivo que npm start, sin npm de por medio", () => {
    assert.equal(campo("startCommand"), "node dist/src/main.js");
    assert.equal(paquete.scripts.start, campo("startCommand"));
  });

  it("instala las dependencias de desarrollo y compila en el build", () => {
    assert.equal(campo("buildCommand"), "npm ci --include=dev && npm run build");
  });

  it("comprueba la salud en el endpoint sin autenticacion", () => {
    assert.equal(campo("healthCheckPath"), "/salud");
  });

  it("es un servicio web node del plan gratuito", () => {
    assert.equal(campo("type"), "web");
    assert.equal(campo("runtime"), "node");
    assert.equal(campo("plan"), "free");
  });

  it("deja que Render genere el token y no guarda ningun valor secreto", () => {
    assert.match(render, /- key: MVI_TOKEN\n\s+generateValue: true/);
    assert.doesNotMatch(render, /^\s*value:/m);
  });

  it("fija la version de Node de engines en .node-version", () => {
    const version = readFileSync(rutaRepo(".node-version"), "utf8").trim();
    assert.equal(paquete.engines.node, `>=${version}`);
  });
});
