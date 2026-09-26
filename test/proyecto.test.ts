import { describe, it } from "node:test";
import assert from "node:assert/strict";
import paquete from "../package.json" with { type: "json" };

const manifiesto: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = paquete;

describe("package.json", () => {
  it("no declara dependencias de produccion", () => {
    assert.deepEqual(Object.keys(manifiesto.dependencies ?? {}), []);
  });

  it("solo declara typescript como dependencia de desarrollo", () => {
    assert.deepEqual(Object.keys(manifiesto.devDependencies ?? {}), ["typescript"]);
  });
});
