import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Catalogo } from "../nucleo/index.js";
import { autenticar } from "./autenticacion.js";
import { cabecera, leerCuerpoJson } from "./cuerpo.js";
import { resolverRuta, type Respuesta } from "./enrutador.js";
import { cuerpoDeError, ErrorHttp } from "./errores.js";
import { crearRutas } from "./rutas/indice.js";

const TIPO_JSON = "application/json; charset=utf-8";
const TIEMPO_MAXIMO_PETICION_MS = 30_000;

export interface Registro {
  info(linea: string): void;
  error(linea: string): void;
}

export interface OpcionesServidor {
  readonly catalogo: Catalogo;
  readonly token: string;
  readonly limiteCuerpo: number;
  readonly inicio?: number;
  readonly registro?: Registro;
}

export type ResultadoApagado = "ordenado" | "forzado";

export interface ServidorMvi {
  readonly servidor: Server;
  apagar(plazoMs: number): Promise<ResultadoApagado>;
}

const registroConsola: Registro = {
  info: (linea) => console.log(linea),
  error: (linea) => console.error(linea),
};

export function crearServidor(opciones: OpcionesServidor): ServidorMvi {
  const aplicacion = { catalogo: opciones.catalogo, inicio: opciones.inicio ?? Date.now() };
  const registro = opciones.registro ?? registroConsola;
  const rutas = crearRutas(aplicacion);
  let contador = 0;
  let cerrando = false;

  const atender = async (peticion: IncomingMessage, respuesta: ServerResponse): Promise<void> => {
    const id = String(++contador);
    const comienzo = Date.now();
    const metodo = peticion.method ?? "";
    const url = peticion.url ?? "";
    respuesta.on("finish", () => {
      registro.info(`${metodo} ${url.split("?")[0] ?? ""} ${respuesta.statusCode} ${Date.now() - comienzo}ms id=${id}`);
    });
    try {
      const ruta = resolverRuta(rutas, metodo, url);
      if (ruta.autenticada) {
        autenticar(cabecera(peticion, "authorization"), opciones.token);
      }
      const resultado = await ruta.manejador(() => leerCuerpoJson(peticion, opciones.limiteCuerpo));
      enviar(respuesta, id, cerrando, resultado.estado, ...serializar(resultado));
    } catch (error) {
      if (error instanceof ErrorHttp) {
        enviar(respuesta, id, cerrando || error.cerrarConexion, error.estado, JSON.stringify(cuerpoDeError(error.codigo, error.message, error.detalles)), TIPO_JSON, error.cabeceras, () => {
          if (error.cerrarConexion) {
            peticion.destroy();
          }
        });
        return;
      }
      const traza = error instanceof Error ? (error.stack ?? error.message) : String(error);
      registro.error(`error interno id=${id}: ${traza}`);
      enviar(respuesta, id, cerrando, 500, JSON.stringify(cuerpoDeError("error-interno", "error interno", { idPeticion: id })), TIPO_JSON);
    }
  };

  const servidor = createServer((peticion, respuesta) => {
    void atender(peticion, respuesta);
  });
  servidor.requestTimeout = TIEMPO_MAXIMO_PETICION_MS;

  // Deja de aceptar conexiones, cierra las ociosas y espera a que terminen las
  // peticiones en curso; si no terminan dentro del plazo, las corta.
  const apagar = (plazoMs: number): Promise<ResultadoApagado> => {
    cerrando = true;
    return new Promise((resolver) => {
      const temporizador = setTimeout(() => {
        servidor.closeAllConnections();
        resolver("forzado");
      }, plazoMs).unref();
      servidor.close(() => {
        clearTimeout(temporizador);
        resolver("ordenado");
      });
      servidor.closeIdleConnections();
    });
  };

  return { servidor, apagar };
}

function serializar(resultado: Respuesta): [texto: string, tipoContenido: string, cabeceras: Readonly<Record<string, string>>] {
  if ("texto" in resultado) {
    return [resultado.texto, resultado.tipoContenido, resultado.cabeceras ?? {}];
  }
  return [JSON.stringify(resultado.cuerpo), TIPO_JSON, {}];
}

function enviar(
  respuesta: ServerResponse,
  id: string,
  cerrarConexion: boolean,
  estado: number,
  texto: string,
  tipoContenido: string,
  cabeceras: Readonly<Record<string, string>> = {},
  alTerminar?: () => void,
): void {
  if (respuesta.headersSent) {
    return;
  }
  respuesta.statusCode = estado;
  respuesta.setHeader("Content-Type", tipoContenido);
  respuesta.setHeader("Content-Length", new TextEncoder().encode(texto).length);
  respuesta.setHeader("Cache-Control", "no-store");
  respuesta.setHeader("X-Content-Type-Options", "nosniff");
  respuesta.setHeader("X-Id-Peticion", id);
  if (cerrarConexion) {
    respuesta.setHeader("Connection", "close");
  }
  for (const [nombre, valor] of Object.entries(cabeceras)) {
    respuesta.setHeader(nombre, valor);
  }
  respuesta.end(texto, alTerminar);
}
