import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import paquete from "../../package.json" with { type: "json" };
import { crearRutas } from "../../src/http/rutas/indice.js";
import { VERSION_SWAGGER_UI } from "../../src/http/rutas/docs.js";
import { catalogoPrueba } from "../apoyo/reglas.js";
import { levantar, pedir, type ServidorPrueba } from "../apoyo/servidor.js";

const METODOS_OPENAPI = ["get", "post", "put", "patch", "delete", "head", "options"];

function operaciones(especificacion: any): Array<{ metodo: string; ruta: string; operacion: any }> {
  const lista: Array<{ metodo: string; ruta: string; operacion: any }> = [];
  for (const [ruta, item] of Object.entries<any>(especificacion.paths)) {
    for (const metodo of Object.keys(item).filter((clave) => METODOS_OPENAPI.includes(clave))) {
      lista.push({ metodo: metodo.toUpperCase(), ruta, operacion: item[metodo] });
    }
  }
  return lista;
}

describe("documentacion de la API", () => {
  let s: ServidorPrueba;
  let especificacion: any;
  before(async () => {
    s = await levantar();
    especificacion = (await pedir(s, "/openapi.json", { token: null })).cuerpo;
  });
  after(async () => {
    await s.cerrar();
  });

  describe("GET /openapi.json", () => {
    it("responde sin token, como JSON y con una version 3 de OpenAPI", async () => {
      const r = await pedir(s, "/openapi.json", { token: null });
      assert.equal(r.estado, 200);
      assert.equal(r.cabeceras.get("content-type"), "application/json; charset=utf-8");
      assert.equal(r.cabeceras.get("cache-control"), "no-store");
      assert.match(r.cuerpo.openapi, /^3\./);
      assert.equal(r.cuerpo.info.title, "mvi");
    });

    it("declara la version del paquete", () => {
      assert.equal(especificacion.info.version, paquete.version);
    });

    it("usa un servidor relativo y el esquema bearer", () => {
      assert.deepEqual(especificacion.servers, [{ url: "/" }]);
      const { type, scheme } = especificacion.components.securitySchemes.bearer;
      assert.deepEqual({ type, scheme }, { type: "http", scheme: "bearer" });
    });

    it("documenta exactamente las rutas registradas (metodo y ruta)", () => {
      const registradas = crearRutas({ catalogo: catalogoPrueba(), inicio: 0 })
        .map((ruta) => `${ruta.metodo} ${ruta.ruta}`)
        .sort();
      const documentadas = operaciones(especificacion)
        .map(({ metodo, ruta }) => `${metodo} ${ruta}`)
        .sort();
      assert.deepEqual(documentadas, registradas);
    });

    it("exige bearer en una operacion si y solo si su ruta es autenticada", () => {
      const rutas = crearRutas({ catalogo: catalogoPrueba(), inicio: 0 });
      for (const { metodo, ruta, operacion } of operaciones(especificacion)) {
        const registrada = rutas.find((candidata) => candidata.metodo === metodo && candidata.ruta === ruta);
        assert.ok(registrada !== undefined, `${metodo} ${ruta} no esta registrada`);
        const seguridad: unknown[] = operacion.security ?? especificacion.security ?? [];
        const exigeBearer = seguridad.some((requisito) => Object.hasOwn(requisito as object, "bearer"));
        assert.equal(exigeBearer, registrada.autenticada, `${metodo} ${ruta}`);
      }
    });

    it("cada operacion declara respuesta 200 y las protegidas tambien 401", () => {
      for (const { metodo, ruta, operacion } of operaciones(especificacion)) {
        assert.ok(operacion.responses["200"] !== undefined, `${metodo} ${ruta} sin 200`);
        if (operacion.security !== undefined && operacion.security.length > 0) {
          assert.ok(operacion.responses["401"] !== undefined, `${metodo} ${ruta} sin 401`);
        }
      }
    });

    it("las operaciones con cuerpo documentan 400, 413 y 415", () => {
      for (const { metodo, ruta, operacion } of operaciones(especificacion).filter(({ metodo }) => metodo === "POST")) {
        for (const estado of ["400", "413", "415"]) {
          assert.ok(operacion.responses[estado] !== undefined, `${metodo} ${ruta} sin ${estado}`);
        }
      }
    });

    it("todas las referencias $ apuntan a componentes existentes", () => {
      const texto = JSON.stringify(especificacion);
      for (const [, ref] of texto.matchAll(/"\$ref":"#\/components\/([^"]+)"/g)) {
        const [seccion, nombre] = (ref as string).split("/");
        assert.ok(especificacion.components[seccion as string]?.[nombre as string] !== undefined, `referencia rota ${ref}`);
      }
    });
  });

  describe("GET /docs", () => {
    it("responde sin token con HTML que carga la especificacion y Swagger UI fijado en el CDN", async () => {
      const r = await pedirTexto(s, "/docs");
      assert.equal(r.estado, 200);
      assert.equal(r.cabeceras.get("content-type"), "text/html; charset=utf-8");
      assert.equal(r.cabeceras.get("cache-control"), "no-store");
      assert.equal(r.cabeceras.get("x-content-type-options"), "nosniff");
      assert.ok(r.cabeceras.get("x-id-peticion") !== null);
      assert.ok(r.texto.includes("/openapi.json"));
      assert.match(VERSION_SWAGGER_UI, /^5\.\d+\.\d+$/);
      assert.ok(r.texto.includes(`https://cdn.jsdelivr.net/npm/swagger-ui-dist@${VERSION_SWAGGER_UI}/swagger-ui.css`));
      assert.ok(r.texto.includes(`https://cdn.jsdelivr.net/npm/swagger-ui-dist@${VERSION_SWAGGER_UI}/swagger-ui-bundle.js`));
      assert.ok(r.texto.includes("persistAuthorization: true"));
    });

    it("envia una politica CSP que solo admite el propio origen y el CDN", async () => {
      const csp = (await pedirTexto(s, "/docs")).cabeceras.get("content-security-policy") ?? "";
      assert.match(csp, /default-src 'none'/);
      assert.match(csp, /script-src 'self' https:\/\/cdn\.jsdelivr\.net 'sha256-[A-Za-z0-9+/=]+'/);
      assert.match(csp, /style-src 'self' https:\/\/cdn\.jsdelivr\.net 'unsafe-inline'/);
      assert.match(csp, /connect-src 'self'/);
      assert.ok(!/script-src[^;]*unsafe-inline/.test(csp));
    });

    it("el hash de la CSP corresponde al script en linea de la pagina", async () => {
      const { texto, cabeceras } = await pedirTexto(s, "/docs");
      const script = /<script>([\s\S]*?)<\/script>/.exec(texto)?.[1];
      assert.ok(script !== undefined);
      const { createHash } = await import("node:crypto");
      const hash = createHash("sha256").update(script).digest("base64");
      assert.ok((cabeceras.get("content-security-policy") ?? "").includes(`'sha256-${hash}'`));
    });
  });

  describe("comportamiento existente", () => {
    it("rutas protegidas siguen dando 401 sin token", async () => {
      assert.equal((await pedir(s, "/reglas", { token: null })).estado, 401);
    });

    it("las rutas nuevas solo admiten GET (405 con Allow)", async () => {
      for (const ruta of ["/openapi.json", "/docs"]) {
        const r = await pedir(s, ruta, { metodo: "POST", cuerpo: {}, token: null });
        assert.equal(r.estado, 405);
        assert.equal(r.cabeceras.get("allow"), "GET");
      }
    });

    it("una ruta desconocida sigue dando 404", async () => {
      assert.equal((await pedir(s, "/swagger", { token: null })).estado, 404);
    });
  });
});

async function pedirTexto(s: ServidorPrueba, ruta: string): Promise<{ estado: number; texto: string; cabeceras: Headers }> {
  const respuesta = await fetch(`${s.url}${ruta}`);
  return { estado: respuesta.status, texto: await respuesta.text(), cabeceras: respuesta.headers };
}
