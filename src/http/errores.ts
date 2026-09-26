export class ErrorHttp extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly detalles?: unknown,
    readonly cabeceras: Readonly<Record<string, string>> = {},
    // Tras un 413 el cliente puede seguir enviando bytes que no se van a leer:
    // la conexion se cierra en lugar de reutilizarse.
    readonly cerrarConexion = false,
  ) {
    super(mensaje);
    this.name = "ErrorHttp";
  }
}

export function jsonInvalido(mensaje: string, detalles?: unknown): ErrorHttp {
  return new ErrorHttp(400, "json-invalido", mensaje, detalles);
}

export function entradaInvalida(detalles: unknown): ErrorHttp {
  return new ErrorHttp(400, "entrada-invalida", "la entrada no cumple el contrato", detalles);
}

export function catalogoInvalido(detalles: unknown): ErrorHttp {
  return new ErrorHttp(400, "catalogo-invalido", "el catalogo de la peticion no supera la verificacion", detalles);
}

export function noAutorizado(mensaje: string): ErrorHttp {
  return new ErrorHttp(401, "no-autorizado", mensaje, undefined, { "WWW-Authenticate": "Bearer" });
}

export function rutaDesconocida(ruta: string): ErrorHttp {
  return new ErrorHttp(404, "ruta-desconocida", `no existe la ruta ${ruta}`);
}

export function metodoNoPermitido(metodo: string, ruta: string, permitidos: readonly string[]): ErrorHttp {
  return new ErrorHttp(405, "metodo-no-permitido", `${ruta} no admite ${metodo}`, undefined, {
    Allow: permitidos.join(", "),
  });
}

export function cuerpoDemasiadoGrande(limite: number): ErrorHttp {
  return new ErrorHttp(
    413,
    "cuerpo-demasiado-grande",
    `el cuerpo supera el limite de ${limite} bytes`,
    undefined,
    {},
    true,
  );
}

export function tipoDeContenido(recibido: string | undefined): ErrorHttp {
  return new ErrorHttp(
    415,
    "tipo-de-contenido",
    `se esperaba Content-Type application/json, se recibio ${recibido === undefined ? "ninguno" : recibido}`,
  );
}

export function cuerpoDeError(codigo: string, mensaje: string, detalles?: unknown): unknown {
  return { error: { codigo, mensaje, ...(detalles !== undefined && { detalles }) } };
}
