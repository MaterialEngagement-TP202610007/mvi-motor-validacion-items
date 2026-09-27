import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { itemBase } from "./apoyo/reglas.js";
import { rutaRepo } from "./apoyo/rutas.js";
import { esperar, peticionCruda, TOKEN } from "./apoyo/servidor.js";

interface Proceso {
  salida(): string;
  errores(): string;
  terminado: Promise<number | null>;
  esperarTexto(patron: RegExp, plazoMs?: number): Promise<RegExpExecArray>;
  enviarSenal(senal: string): void;
}

function arrancar(entorno: Readonly<Record<string, string>>): Proceso {
  const hijo = spawn(process.execPath, [rutaRepo("dist/src/main.js")], {
    env: { PATH: process.env["PATH"], PORT: "0", ...entorno },
    cwd: rutaRepo("."),
  });
  let salida = "";
  let errores = "";
  const decodificador = new TextDecoder();
  hijo.stdout.on("data", (fragmento) => {
    salida += decodificador.decode(fragmento);
  });
  hijo.stderr.on("data", (fragmento) => {
    errores += decodificador.decode(fragmento);
  });
  const terminado = new Promise<number | null>((resolver) => hijo.on("exit", (codigo) => resolver(codigo)));
  return {
    salida: () => salida,
    errores: () => errores,
    terminado,
    enviarSenal: (senal) => {
      hijo.kill(senal);
    },
    esperarTexto: async (patron, plazoMs = 5000) => {
      const limite = Date.now() + plazoMs;
      for (;;) {
        const coincidencia = patron.exec(salida);
        if (coincidencia !== null) {
          return coincidencia;
        }
        if (Date.now() > limite) {
          hijo.kill("SIGKILL");
          throw new Error(`no aparecio ${patron} en la salida:\n${salida}\n${errores}`);
        }
        await esperar(20);
      }
    },
  };
}

const CATALOGO_PRUEBA = "test/fixtures/catalogo-prueba.json";

describe("arranque del servicio", () => {
  it("falla con un error claro si MVI_TOKEN no esta definida", async () => {
    const proceso = arrancar({ MVI_CATALOGO: CATALOGO_PRUEBA });
    assert.equal(await proceso.terminado, 1);
    assert.match(proceso.errores(), /MVI_TOKEN no esta definida/);
  });

  it("falla si MVI_TOKEN esta vacia", async () => {
    const proceso = arrancar({ MVI_TOKEN: "   ", MVI_CATALOGO: CATALOGO_PRUEBA });
    assert.equal(await proceso.terminado, 1);
    assert.match(proceso.errores(), /MVI_TOKEN no esta definida/);
  });

  it("falla con un catalogo con valores PENDIENTE listando cada uno", async () => {
    const proceso = arrancar({ MVI_TOKEN: TOKEN, MVI_CATALOGO: "test/fixtures/catalogo-pendiente.json" });
    assert.equal(await proceso.terminado, 1);
    assert.match(proceso.errores(), /Catalogo invalido \(.*catalogo-pendiente\.json\), 2 error\(es\)/);
    assert.match(proceso.errores(), /reglas\[6\]\.umbral: valor PENDIENTE sin completar \[pendiente\]/);
    assert.match(proceso.errores(), /banco\[0\]\.umbral: valor PENDIENTE sin completar \[pendiente\]/);
  });

  it("arranca con el catalogo por defecto y solo advierte que R6 no es bloqueante", async () => {
    const proceso = arrancar({ MVI_TOKEN: TOKEN });
    const [, puerto] = await proceso.esperarTexto(/escuchando en el puerto (\d+)/);
    assert.match(proceso.errores(), /advertencia del catalogo: reglas\[5\]\.severidad: .* \[regla-no-bloqueante\]/);
    const respuesta = await fetch(`http://127.0.0.1:${puerto}/salud`);
    assert.equal(respuesta.status, 200);
    proceso.enviarSenal("SIGTERM");
    assert.equal(await proceso.terminado, 0);
  });

  it("falla si una variable numerica no es valida", async () => {
    const proceso = arrancar({ MVI_TOKEN: TOKEN, MVI_CATALOGO: CATALOGO_PRUEBA, PORT: "ochenta" });
    assert.equal(await proceso.terminado, 1);
    assert.match(proceso.errores(), /PORT debe ser un entero mayor o igual que 0, se recibio "ochenta"/);
  });

  it("avisa un token corto sin impedir el arranque", async () => {
    const proceso = arrancar({ MVI_TOKEN: "corto", MVI_CATALOGO: CATALOGO_PRUEBA });
    await proceso.esperarTexto(/escuchando en el puerto \d+/);
    assert.match(proceso.errores(), /MVI_TOKEN tiene 5 caracteres/);
    proceso.enviarSenal("SIGTERM");
    assert.equal(await proceso.terminado, 0);
  });

  it("arranca con un catalogo con advertencias, las muestra y /salud responde", async () => {
    const proceso = arrancar({ MVI_TOKEN: TOKEN, MVI_CATALOGO: "test/fixtures/catalogo-con-advertencias.json" });
    const [, puerto] = await proceso.esperarTexto(/escuchando en el puerto (\d+)/);
    assert.match(proceso.errores(), /advertencia del catalogo: marcadores\.V\[3\]: .* \[marcador-duplicado\]/);
    const respuesta = await fetch(`http://127.0.0.1:${puerto}/salud`);
    assert.equal(respuesta.status, 200);
    assert.equal(((await respuesta.json()) as { versionCatalogo: string }).versionCatalogo, "prueba-con-advertencias");
    proceso.enviarSenal("SIGTERM");
    assert.equal(await proceso.terminado, 0);
    assert.match(proceso.salida(), /SIGTERM recibida: apagado ordenado/);
  });

  it("ante SIGTERM deja terminar la peticion en curso y sale con 0", async () => {
    const proceso = arrancar({ MVI_TOKEN: TOKEN, MVI_CATALOGO: CATALOGO_PRUEBA });
    const [, puerto] = await proceso.esperarTexto(/escuchando en el puerto (\d+)/);
    const cuerpo = JSON.stringify({ items: [itemBase()] });
    const respuesta = await peticionCruda(Number(puerto), async (enviar) => {
      enviar(
        `POST /validar HTTP/1.1\r\nHost: prueba\r\nAuthorization: Bearer ${TOKEN}\r\n` +
          `Content-Type: application/json\r\nContent-Length: ${new TextEncoder().encode(cuerpo).length}\r\n\r\n` +
          cuerpo.slice(0, 20),
      );
      await esperar(100);
      proceso.enviarSenal("SIGTERM");
      await esperar(100);
      enviar(cuerpo.slice(20));
    });
    assert.match(respuesta, /^HTTP\/1\.1 200 /);
    assert.equal(await proceso.terminado, 0);
    assert.match(proceso.salida(), /apagado ordenado/);
  });
});
