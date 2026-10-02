import type { Ruta } from "../enrutador.js";
import { rutaBancoVerificar } from "./banco-verificar.js";
import { rutaCatalogoVerificar } from "./catalogo-verificar.js";
import type { Aplicacion } from "./comun.js";
import { rutaDocs } from "./docs.js";
import { rutaOpenApi } from "./openapi.js";
import { rutaReglas } from "./reglas.js";
import { rutaSalud } from "./salud.js";
import { rutaValidar } from "./validar.js";

// Unica tabla de rutas del servicio; las pruebas la usan para comprobar que la
// especificacion OpenAPI documenta exactamente lo que esta registrado.
export function crearRutas(aplicacion: Aplicacion): readonly Ruta[] {
  return [
    rutaSalud(aplicacion),
    rutaReglas(aplicacion),
    rutaValidar(aplicacion),
    rutaCatalogoVerificar(),
    rutaBancoVerificar(aplicacion),
    rutaOpenApi(),
    rutaDocs(),
  ];
}
