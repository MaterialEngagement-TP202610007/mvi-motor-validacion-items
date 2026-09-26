import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { autenticar, tokensIguales } from "../../src/http/autenticacion.js";
import { ErrorHttp } from "../../src/http/errores.js";

describe("tokensIguales", () => {
  it("acepta solo el token exacto", () => {
    assert.equal(tokensIguales("secreto-largo", "secreto-largo"), true);
    assert.equal(tokensIguales("secreto-larga", "secreto-largo"), false);
    assert.equal(tokensIguales("secreto", "secreto-largo"), false);
    assert.equal(tokensIguales("secreto-largo-mas", "secreto-largo"), false);
    assert.equal(tokensIguales("", "secreto-largo"), false);
  });

  it("compara bytes UTF-8, no unidades de codigo", () => {
    assert.equal(tokensIguales("ñandú", "ñandú"), true);
    assert.equal(tokensIguales("nandu", "ñandú"), false);
  });
});

describe("autenticar", () => {
  function mensaje(cabecera: string | undefined): string {
    try {
      autenticar(cabecera, "secreto-largo");
    } catch (error) {
      assert.ok(error instanceof ErrorHttp);
      assert.equal(error.estado, 401);
      assert.equal(error.cabeceras["WWW-Authenticate"], "Bearer");
      return error.message;
    }
    return "aceptado";
  }

  it("distingue token ausente de token incorrecto", () => {
    assert.match(mensaje(undefined), /^token ausente/);
    assert.match(mensaje("  "), /^token ausente/);
    assert.match(mensaje("Basic c2VjcmV0bw=="), /^token ausente/);
    assert.match(mensaje("Bearer"), /^token ausente/);
    assert.equal(mensaje("Bearer otro"), "token incorrecto");
  });

  it("acepta el esquema Bearer sin distinguir mayusculas", () => {
    assert.equal(mensaje("Bearer secreto-largo"), "aceptado");
    assert.equal(mensaje("bearer secreto-largo"), "aceptado");
  });
});
