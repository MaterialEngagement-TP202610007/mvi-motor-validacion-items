import { fileURLToPath } from "node:url";
import { crearServidor } from "./http/servidor.js";
import { cargarCatalogo, ErrorCatalogo, type CatalogoCargado } from "./nucleo/index.js";

// Relativa a dist/src/main.js y no al directorio de trabajo, para que funcione
// igual en local y en Render.
const CATALOGO_POR_DEFECTO = fileURLToPath(new URL("../../catalogos/vak-primaria.json", import.meta.url));
const PUERTO_POR_DEFECTO = 3000;
const LIMITE_CUERPO_POR_DEFECTO = 1024 * 1024;
const LONGITUD_TOKEN_RECOMENDADA = 32;
// Render espera unos 30 s tras SIGTERM antes de matar el proceso.
const PLAZO_APAGADO_MS = 10_000;

function fallar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

function enteroDeEntorno(nombre: string, porDefecto: number, minimo: number): number {
  const valor = process.env[nombre];
  if (valor === undefined || valor.trim() === "") {
    return porDefecto;
  }
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < minimo) {
    fallar(`${nombre} debe ser un entero mayor o igual que ${minimo}, se recibio "${valor}"`);
  }
  return numero;
}

const token = process.env["MVI_TOKEN"];
if (token === undefined || token.trim() === "") {
  fallar(
    "MVI_TOKEN no esta definida: el servicio exige un token compartido para /validar, /reglas, /catalogo/verificar y /banco/verificar",
  );
}
if (token.length < LONGITUD_TOKEN_RECOMENDADA) {
  console.warn(`aviso: MVI_TOKEN tiene ${token.length} caracteres; se recomiendan al menos ${LONGITUD_TOKEN_RECOMENDADA}`);
}
const puerto = enteroDeEntorno("PORT", PUERTO_POR_DEFECTO, 0);
const limiteCuerpo = enteroDeEntorno("MVI_LIMITE_CUERPO_BYTES", LIMITE_CUERPO_POR_DEFECTO, 1);
const rutaCatalogo = process.env["MVI_CATALOGO"] || CATALOGO_POR_DEFECTO;

let cargado: CatalogoCargado;
try {
  cargado = cargarCatalogo(rutaCatalogo);
} catch (error) {
  if (error instanceof ErrorCatalogo) {
    fallar(error.message);
  }
  throw error;
}
for (const advertencia of cargado.advertencias) {
  console.warn(`advertencia del catalogo: ${advertencia.ruta}: ${advertencia.detalle} [${advertencia.tipo}]`);
}

const { servidor, apagar } = crearServidor({ catalogo: cargado.catalogo, token, limiteCuerpo });
servidor.on("error", (error) => fallar(`no se pudo iniciar el servidor: ${error.message}`));
servidor.listen(puerto, "0.0.0.0", () => {
  const direccion = servidor.address();
  const puertoReal = typeof direccion === "object" && direccion !== null ? direccion.port : puerto;
  console.log(`mvi escuchando en el puerto ${puertoReal}; catalogo ${cargado.catalogo.version} (${rutaCatalogo})`);
});

let apagando = false;
for (const senal of ["SIGTERM", "SIGINT"] as const) {
  process.on(senal, () => {
    if (apagando) {
      return;
    }
    apagando = true;
    console.log(`${senal} recibida: apagado ordenado`);
    void apagar(PLAZO_APAGADO_MS).then((resultado) => {
      console.log(`apagado ${resultado}`);
      process.exit(resultado === "ordenado" ? 0 : 1);
    });
  });
}
