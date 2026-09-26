import { createConnection } from "node:net";
import { crearServidor, type OpcionesServidor, type ServidorMvi } from "../../src/http/servidor.js";
import { catalogoPrueba } from "./reglas.js";

export const TOKEN = "token-de-prueba-con-longitud-suficiente-0123";

export interface ServidorPrueba {
  readonly url: string;
  readonly puerto: number;
  readonly errores: string[];
  readonly mvi: ServidorMvi;
  cerrar(): Promise<void>;
}

export async function levantar(opciones: Partial<OpcionesServidor> = {}): Promise<ServidorPrueba> {
  const errores: string[] = [];
  const mvi = crearServidor({
    catalogo: catalogoPrueba(),
    token: TOKEN,
    limiteCuerpo: 4096,
    registro: { info: () => undefined, error: (linea) => errores.push(linea) },
    ...opciones,
  });
  await new Promise<void>((resolver) => mvi.servidor.listen(0, "127.0.0.1", resolver));
  const direccion = mvi.servidor.address();
  if (typeof direccion !== "object" || direccion === null) {
    throw new Error("el servidor de prueba no expone su puerto");
  }
  return {
    url: `http://127.0.0.1:${direccion.port}`,
    puerto: direccion.port,
    errores,
    mvi,
    cerrar: async () => {
      await mvi.apagar(1000);
    },
  };
}

export interface OpcionesPedido {
  readonly metodo?: string;
  readonly cuerpo?: unknown;
  readonly textoCrudo?: string | Uint8Array;
  readonly token?: string | null;
  readonly autorizacion?: string;
  readonly tipo?: string | null;
}

export async function pedir(
  servidor: ServidorPrueba,
  ruta: string,
  opciones: OpcionesPedido = {},
): Promise<{ estado: number; cuerpo: any; texto: string; cabeceras: Headers }> {
  const cabeceras: Record<string, string> = {};
  const token = opciones.token === undefined ? TOKEN : opciones.token;
  if (opciones.autorizacion !== undefined) {
    cabeceras["Authorization"] = opciones.autorizacion;
  } else if (token !== null) {
    cabeceras["Authorization"] = `Bearer ${token}`;
  }
  const tipo = opciones.tipo === undefined ? "application/json" : opciones.tipo;
  if (tipo !== null) {
    cabeceras["Content-Type"] = tipo;
  }
  const cuerpo = opciones.textoCrudo ?? (opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo));
  const respuesta = await fetch(`${servidor.url}${ruta}`, {
    method: opciones.metodo ?? (cuerpo === undefined ? "GET" : "POST"),
    headers: cabeceras,
    ...(cuerpo !== undefined && { body: cuerpo }),
  });
  const texto = await respuesta.text();
  return { estado: respuesta.status, cuerpo: texto === "" ? undefined : JSON.parse(texto), texto, cabeceras: respuesta.headers };
}

// Peticion HTTP escrita a mano sobre un socket, para controlar lo que fetch no
// permite: Content-Length falso, cuerpo por partes o un cuerpo que llega a medias.
export function peticionCruda(
  puerto: number,
  escribir: (enviar: (datos: string) => void) => Promise<void> | void,
): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const recibido: string[] = [];
    const decodificador = new TextDecoder();
    const socket = createConnection(puerto, "127.0.0.1", () => {
      Promise.resolve(escribir((datos) => socket.write(datos))).catch(rechazar);
    });
    socket.on("data", (fragmento) => recibido.push(decodificador.decode(fragmento)));
    socket.on("close", () => resolver(recibido.join("")));
    socket.on("error", () => resolver(recibido.join("")));
  });
}

export function esperar(milisegundos: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}
