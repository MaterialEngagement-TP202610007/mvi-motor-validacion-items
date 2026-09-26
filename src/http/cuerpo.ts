import type { IncomingMessage } from "node:http";
import { ErrorJson, interpretarJson } from "../nucleo/index.js";
import { cuerpoDemasiadoGrande, jsonInvalido, tipoDeContenido } from "./errores.js";

const PROFUNDIDAD_MAXIMA = 64;
const TIPO_JSON = /^application\/json\s*(;\s*charset\s*=\s*"?utf-8"?\s*)?$/i;

export async function leerCuerpoJson(peticion: IncomingMessage, limite: number): Promise<unknown> {
  const tipo = cabecera(peticion, "content-type");
  if (tipo === undefined || !TIPO_JSON.test(tipo.trim())) {
    throw tipoDeContenido(tipo);
  }
  // Si la longitud declarada ya excede el limite se rechaza sin leer nada.
  const declarada = Number(cabecera(peticion, "content-length"));
  if (Number.isFinite(declarada) && declarada > limite) {
    throw cuerpoDemasiadoGrande(limite);
  }

  const bytes = await leerBytes(peticion, limite);
  if (bytes.length === 0) {
    throw jsonInvalido("el cuerpo esta vacio");
  }
  let texto: string;
  try {
    texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw jsonInvalido("el cuerpo no es UTF-8 valido");
  }
  try {
    return interpretarJson(texto, { profundidadMaxima: PROFUNDIDAD_MAXIMA });
  } catch (error) {
    if (error instanceof ErrorJson) {
      throw jsonInvalido(`JSON mal formado: ${error.message}`, { linea: error.linea, columna: error.columna });
    }
    throw error;
  }
}

// Cuenta los bytes a medida que llegan: un cuerpo enviado por partes, sin
// Content-Length, se corta en cuanto supera el limite.
function leerBytes(peticion: IncomingMessage, limite: number): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const fragmentos: Uint8Array[] = [];
    let total = 0;
    let terminado = false;
    peticion.on("data", (fragmento) => {
      if (terminado) {
        return;
      }
      total += fragmento.length;
      if (total > limite) {
        terminado = true;
        peticion.removeAllListeners("data");
        rechazar(cuerpoDemasiadoGrande(limite));
        return;
      }
      fragmentos.push(fragmento);
    });
    peticion.on("end", () => {
      if (terminado) {
        return;
      }
      terminado = true;
      const bytes = new Uint8Array(total);
      let desplazamiento = 0;
      for (const fragmento of fragmentos) {
        bytes.set(fragmento, desplazamiento);
        desplazamiento += fragmento.length;
      }
      resolver(bytes);
    });
    peticion.on("error", (error) => {
      if (!terminado) {
        terminado = true;
        rechazar(error);
      }
    });
  });
}

export function cabecera(peticion: IncomingMessage, nombre: string): string | undefined {
  const valor = peticion.headers[nombre];
  return Array.isArray(valor) ? valor[0] : valor;
}
