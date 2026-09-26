import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Catalogo } from "../../src/nucleo/index.js";
import { catalogoPrueba, itemBase } from "../apoyo/reglas.js";
import { rutaRepo } from "../apoyo/rutas.js";
import { esperar, levantar, pedir, peticionCruda, TOKEN, type ServidorPrueba } from "../apoyo/servidor.js";

const vocabularioCompleto = [
  "como", "prefieres", "aprender", "un", "tema", "nuevo", "ver", "imagenes", "del",
  "mirar", "video", "escuchar", "una", "explicacion", "hacer", "experimento",
];

function catalogoCrudo(): any {
  return JSON.parse(readFileSync(rutaRepo("test/fixtures/catalogo-prueba.json"), "utf8"));
}

const PROTEGIDAS: ReadonlyArray<readonly [string, string]> = [
  ["GET", "/reglas"],
  ["POST", "/validar"],
  ["POST", "/catalogo/verificar"],
  ["POST", "/banco/verificar"],
];

describe("servidor HTTP", () => {
  let s: ServidorPrueba;
  before(async () => {
    s = await levantar();
  });
  after(async () => {
    await s.cerrar();
  });

  describe("GET /salud", () => {
    it("responde sin token con los conteos separados por origen", async () => {
      const r = await pedir(s, "/salud", { token: null });
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.estado, "ok");
      assert.equal(r.cuerpo.versionCatalogo, "prueba");
      assert.deepEqual(r.cuerpo.reglasActivas, { reglas: 9, comprobacionesInstrumento: 1, verificacionesBanco: 1 });
      assert.equal(typeof r.cuerpo.tiempoActivoSegundos, "number");
    });

    it("ignora la query string", async () => {
      assert.equal((await pedir(s, "/salud?origen=monitor", { token: null })).estado, 200);
    });

    it("pone las cabeceras comunes y un id por peticion", async () => {
      const a = await pedir(s, "/salud", { token: null });
      const b = await pedir(s, "/salud", { token: null });
      assert.equal(a.cabeceras.get("content-type"), "application/json; charset=utf-8");
      assert.equal(a.cabeceras.get("cache-control"), "no-store");
      assert.equal(a.cabeceras.get("x-content-type-options"), "nosniff");
      assert.equal(Number(b.cabeceras.get("x-id-peticion")), Number(a.cabeceras.get("x-id-peticion")) + 1);
    });
  });

  describe("autenticacion", () => {
    for (const [metodo, ruta] of PROTEGIDAS) {
      it(`${metodo} ${ruta} exige el token`, async () => {
        const opciones = metodo === "POST" ? { cuerpo: {} } : {};
        const sinToken = await pedir(s, ruta, { ...opciones, token: null });
        assert.equal(sinToken.estado, 401);
        assert.equal(sinToken.cuerpo.error.codigo, "no-autorizado");
        assert.match(sinToken.cuerpo.error.mensaje, /^token ausente/);
        assert.equal(sinToken.cabeceras.get("www-authenticate"), "Bearer");
        for (const token of ["otro", TOKEN.slice(0, -1), `${TOKEN}x`]) {
          const incorrecto = await pedir(s, ruta, { ...opciones, token });
          assert.equal(incorrecto.estado, 401);
          assert.equal(incorrecto.cuerpo.error.mensaje, "token incorrecto");
        }
        const basic = await pedir(s, ruta, { ...opciones, autorizacion: `Basic ${TOKEN}` });
        assert.equal(basic.estado, 401);
      });
    }

    it("comprueba el token antes de leer el cuerpo", async () => {
      const r = await pedir(s, "/validar", { textoCrudo: "{no es json", token: null });
      assert.equal(r.estado, 401);
    });
  });

  describe("rutas y metodos", () => {
    it("responde 404 a rutas desconocidas, incluida una barra final", async () => {
      for (const ruta of ["/nada", "/validar/"]) {
        const r = await pedir(s, ruta);
        assert.equal(r.estado, 404);
        assert.equal(r.cuerpo.error.codigo, "ruta-desconocida");
      }
    });

    it("responde 405 con Allow a metodos no admitidos", async () => {
      const get = await pedir(s, "/validar", { metodo: "GET" });
      assert.equal(get.estado, 405);
      assert.equal(get.cabeceras.get("allow"), "POST");
      const post = await pedir(s, "/salud", { cuerpo: {} });
      assert.equal(post.estado, 405);
      assert.equal(post.cabeceras.get("allow"), "GET");
    });
  });

  describe("cuerpo", () => {
    it("responde 415 si el cuerpo no se declara JSON", async () => {
      const r = await pedir(s, "/validar", { textoCrudo: "{}", tipo: "text/plain" });
      assert.equal(r.estado, 415);
      assert.equal(r.cuerpo.error.codigo, "tipo-de-contenido");
      const sinTipo = await pedir(s, "/validar", { textoCrudo: "{}", tipo: null });
      assert.equal(sinTipo.estado, 415);
    });

    it("acepta application/json con charset utf-8", async () => {
      const r = await pedir(s, "/catalogo/verificar", { cuerpo: {}, tipo: "application/json; charset=utf-8" });
      assert.equal(r.estado, 200);
    });

    it("responde 413 sin leer el cuerpo si Content-Length excede el limite", async () => {
      const respuesta = await peticionCruda(s.puerto, (enviar) => {
        enviar(
          `POST /validar HTTP/1.1\r\nHost: prueba\r\nAuthorization: Bearer ${TOKEN}\r\n` +
            "Content-Type: application/json\r\nContent-Length: 5000\r\n\r\n",
        );
      });
      assert.match(respuesta, /^HTTP\/1\.1 413 /);
      assert.match(respuesta, /connection: close/i);
      assert.match(respuesta, /"cuerpo-demasiado-grande"/);
    });

    it("responde 413 cuando un cuerpo por partes supera el limite", async () => {
      const respuesta = await peticionCruda(s.puerto, async (enviar) => {
        enviar(
          `POST /validar HTTP/1.1\r\nHost: prueba\r\nAuthorization: Bearer ${TOKEN}\r\n` +
            "Content-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n",
        );
        const parte = `"${"a".repeat(1998)}",`;
        for (let i = 0; i < 3; i++) {
          enviar(`${parte.length.toString(16)}\r\n${parte}\r\n`);
          await esperar(10);
        }
      });
      assert.match(respuesta, /^HTTP\/1\.1 413 /);
    });

    it("responde 400 con linea y columna si el JSON esta mal formado", async () => {
      const r = await pedir(s, "/validar", { textoCrudo: '{\n  "items": [1,]\n}' });
      assert.equal(r.estado, 400);
      assert.equal(r.cuerpo.error.codigo, "json-invalido");
      assert.deepEqual(r.cuerpo.error.detalles, { linea: 2, columna: 15 });
    });

    it("rechaza claves duplicadas", async () => {
      const r = await pedir(s, "/validar", { textoCrudo: '{"items": [], "items": []}' });
      assert.equal(r.estado, 400);
      assert.match(r.cuerpo.error.mensaje, /clave duplicada "items"/);
    });

    it("rechaza UTF-8 invalido y el cuerpo vacio", async () => {
      const invalido = await pedir(s, "/validar", { textoCrudo: new Uint8Array([0x7b, 0xff, 0x7d]) });
      assert.equal(invalido.cuerpo.error.mensaje, "el cuerpo no es UTF-8 valido");
      const vacio = await pedir(s, "/validar", { textoCrudo: "" });
      assert.equal(vacio.estado, 400);
      assert.equal(vacio.cuerpo.error.mensaje, "el cuerpo esta vacio");
    });
  });

  describe("POST /validar", () => {
    it("valida el lote contra el catalogo activo", async () => {
      const r = await pedir(s, "/validar", { cuerpo: { items: [itemBase({ id: "q1" })] } });
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.versionCatalogo, "prueba");
      assert.equal(r.cuerpo.resultados[0].id, "q1");
      assert.equal(r.cuerpo.resultados[0].aprobado, false);
      assert.deepEqual(r.cuerpo.resumen.porRegla["vocabulario-nivel"], { bloqueantes: 1, advertencias: 0 });
      assert.equal(Object.keys(r.cuerpo.resumen.porRegla).length, 10);
      assert.deepEqual(r.cuerpo.avisos, []);
    });

    it("avisa los campos desconocidos sin rechazarlos", async () => {
      const item = { ...itemBase(), modelo: "generador-x", temperatura: 0.7 };
      const r = await pedir(s, "/validar", { cuerpo: { items: [item], lote: 3 } });
      assert.equal(r.estado, 200);
      assert.deepEqual(
        r.cuerpo.avisos.map((a: { ruta: string }) => a.ruta),
        ["lote", "items[0].modelo", "items[0].temperatura"],
      );
    });

    it("usa el catalogo de la peticion si viene", async () => {
      const catalogo = catalogoCrudo();
      catalogo.version = "calibracion-1";
      for (const nivel of catalogo.niveles) {
        nivel.vocabulario = vocabularioCompleto;
      }
      const r = await pedir(s, "/validar", { cuerpo: { items: [itemBase()], catalogo } });
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.versionCatalogo, "calibracion-1");
      assert.equal(r.cuerpo.resultados[0].aprobado, true);
      assert.deepEqual(r.cuerpo.avisos, []);
    });

    it("responde 400 si el catalogo de la peticion es invalido", async () => {
      const catalogo = catalogoCrudo();
      catalogo.reglas[6].umbral = 2;
      const r = await pedir(s, "/validar", { cuerpo: { items: [itemBase()], catalogo } });
      assert.equal(r.estado, 400);
      assert.equal(r.cuerpo.error.codigo, "catalogo-invalido");
      assert.equal(r.cuerpo.error.detalles[0].ruta, "reglas[6].umbral");
    });

    it("responde 400 con la ruta del campo que falla", async () => {
      const item = itemBase();
      const invalido = { ...item, opciones: item.opciones.map((o, i) => (i === 2 ? { ...o, dimension: "R" } : o)) };
      const r = await pedir(s, "/validar", { cuerpo: { items: [invalido] } });
      assert.equal(r.estado, 400);
      assert.equal(r.cuerpo.error.codigo, "entrada-invalida");
      assert.deepEqual(r.cuerpo.error.detalles, [
        { ruta: "items[0].opciones[2].dimension", mensaje: 'se esperaba "V", "A" o "K", se recibio el texto "R"' },
      ]);
      const vacio = await pedir(s, "/validar", { cuerpo: { items: [] } });
      assert.equal(vacio.estado, 400);
    });
  });

  describe("GET /reglas", () => {
    it("describe las comprobaciones con su origen y la verificacion de banco", async () => {
      const r = await pedir(s, "/reglas");
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.version, "prueba");
      assert.equal(r.cuerpo.reglas.length, 10);
      assert.equal(r.cuerpo.reglas[9].origen, "instrumento");
      assert.equal(r.cuerpo.banco[0].id, "distribucion-posicional");
      assert.deepEqual(r.cuerpo.niveles.map((n: { nivel: number }) => n.nivel), [6, 7]);
    });
  });

  describe("POST /catalogo/verificar", () => {
    it("responde 200 tanto si el catalogo es valido como si no", async () => {
      const valido = await pedir(s, "/catalogo/verificar", { cuerpo: catalogoCrudo() });
      assert.deepEqual(valido.cuerpo, { valido: true, hallazgos: [] });
      const catalogo = catalogoCrudo();
      catalogo.banco[0].umbral = "PENDIENTE";
      const invalido = await pedir(s, "/catalogo/verificar", { cuerpo: catalogo });
      assert.equal(invalido.estado, 200);
      assert.equal(invalido.cuerpo.valido, false);
      assert.deepEqual(invalido.cuerpo.hallazgos[0], {
        tipo: "pendiente",
        ruta: "banco[0].umbral",
        detalle: "valor PENDIENTE sin completar",
        severidad: "error",
      });
    });

    it("responde 400 solo si el cuerpo no es JSON", async () => {
      assert.equal((await pedir(s, "/catalogo/verificar", { textoCrudo: "catalogo" })).estado, 400);
    });
  });

  describe("POST /banco/verificar", () => {
    const items = Array.from({ length: 12 }, () => ({
      dimensionDeclarada: "V",
      opciones: [{ dimension: "V" }, { dimension: "A" }, { dimension: "V" }, { dimension: "K" }],
    }));

    it("devuelve la matriz, las alertas y el valor esperado", async () => {
      const r = await pedir(s, "/banco/verificar", { cuerpo: { items } });
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.analizados, 12);
      assert.equal(r.cuerpo.matriz[3].K.proporcion, 1);
      assert.ok(r.cuerpo.alertas.some((a: { dimension: string; posicion: number }) => a.dimension === "K" && a.posicion === 4));
      assert.equal(r.cuerpo.referencia, 0.3333);
      assert.equal(r.cuerpo.versionCatalogo, "prueba");
    });

    it("usa el catalogo de la peticion para calibrar minimoItems", async () => {
      const catalogo = catalogoCrudo();
      catalogo.version = "banco-exigente";
      catalogo.banco[0].parametros.minimoItems = 50;
      const r = await pedir(s, "/banco/verificar", { cuerpo: { items, catalogo } });
      assert.equal(r.cuerpo.suficiente, false);
      assert.deepEqual(r.cuerpo.alertas, []);
      assert.equal(r.cuerpo.versionCatalogo, "banco-exigente");
    });

    it("responde 400 con la ruta si falta una dimension", async () => {
      const r = await pedir(s, "/banco/verificar", { cuerpo: { items: [{ opciones: [{ dimension: "V" }] }] } });
      assert.equal(r.estado, 400);
      assert.equal(r.cuerpo.error.detalles[0].ruta, "items[0].dimensionDeclarada");
    });
  });
});

describe("servidor HTTP: catalogo con advertencias", () => {
  it("/salud responde aunque el catalogo activo tenga advertencias", async () => {
    const catalogo = catalogoPrueba((c) => {
      c.marcadores.V.push("ver");
    });
    const s = await levantar({ catalogo });
    try {
      const r = await pedir(s, "/salud", { token: null });
      assert.equal(r.estado, 200);
      assert.equal(r.cuerpo.estado, "ok");
    } finally {
      await s.cerrar();
    }
  });
});

describe("servidor HTTP: error interno", () => {
  it("responde 500 sin filtrar la traza y la registra con el id de la peticion", async () => {
    const roto = new Proxy(
      {},
      {
        get() {
          throw new Error("detalle interno secreto");
        },
      },
    ) as Catalogo;
    const s = await levantar({ catalogo: roto });
    try {
      const r = await pedir(s, "/reglas");
      assert.equal(r.estado, 500);
      const id = r.cabeceras.get("x-id-peticion");
      assert.deepEqual(r.cuerpo, { error: { codigo: "error-interno", mensaje: "error interno", detalles: { idPeticion: id } } });
      assert.doesNotMatch(r.texto, /secreto|at /);
      assert.equal(s.errores.length, 1);
      assert.match(s.errores[0] ?? "", new RegExp(`^error interno id=${id}: Error: detalle interno secreto`));
    } finally {
      await s.cerrar();
    }
  });
});

describe("servidor HTTP: apagado ordenado", () => {
  function cabeceraParcial(longitud: number): string {
    return (
      `POST /validar HTTP/1.1\r\nHost: prueba\r\nAuthorization: Bearer ${TOKEN}\r\n` +
      `Content-Type: application/json\r\nContent-Length: ${longitud}\r\n\r\n`
    );
  }

  it("deja terminar la peticion en curso antes de cerrar", async () => {
    const s = await levantar();
    const cuerpo = JSON.stringify({ items: [itemBase()] });
    let apagado: Promise<string> | undefined;
    const respuesta = await peticionCruda(s.puerto, async (enviar) => {
      enviar(cabeceraParcial(new TextEncoder().encode(cuerpo).length) + cuerpo.slice(0, 20));
      await esperar(50);
      apagado = s.mvi.apagar(2000);
      await esperar(50);
      enviar(cuerpo.slice(20));
    });
    assert.match(respuesta, /^HTTP\/1\.1 200 /);
    assert.match(respuesta, /connection: close/i);
    assert.equal(await apagado, "ordenado");
  });

  it("corta las peticiones que no terminan dentro del plazo", async () => {
    const s = await levantar();
    let apagado: Promise<string> | undefined;
    await peticionCruda(s.puerto, async (enviar) => {
      enviar(cabeceraParcial(500) + '{"items":');
      await esperar(50);
      apagado = s.mvi.apagar(100);
    });
    assert.equal(await apagado, "forzado");
  });
});
