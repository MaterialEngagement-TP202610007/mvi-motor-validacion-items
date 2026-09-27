import { spawn, type ProcesoHijo } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { aCsv } from "./evaluacion/csv.js";
import { medirLatencia, resumirLatencia } from "./evaluacion/latencia.js";

// Latencia de POST /validar, separada de la evaluacion del nucleo.
// Uso local (levanta el servicio): node dist/bench/latencia.js --catalogo <ruta> [--items <ruta>]
// Uso remoto:                      node dist/bench/latencia.js --url <url> --token <token> [--items <ruta>]
// Opciones: --tamanos 1,10,50  --repeticiones 50  --calentamiento 5  --salida <dir>

function fallar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const argumentos = process.argv.slice(2);
const valor = (nombre: string) => {
  const i = argumentos.lastIndexOf(nombre);
  return i === -1 ? undefined : argumentos[i + 1];
};
const entero = (nombre: string, porDefecto: number) => {
  const texto = valor(nombre);
  const n = texto === undefined ? porDefecto : Number(texto);
  return Number.isInteger(n) && n >= 0 ? n : fallar(`${nombre} debe ser un entero no negativo`);
};

const rutaItems = valor("--items") ?? "datos/items-aprobados.json";
if (!existsSync(rutaItems)) {
  fallar(`no existe ${rutaItems}; indica un archivo de items con --items`);
}
const items = JSON.parse(readFileSync(rutaItems, "utf8")) as unknown[];
const tamanos = (valor("--tamanos") ?? "1,10,50").split(",").map(Number);
if (tamanos.some((t) => !Number.isInteger(t) || t < 1)) {
  fallar("--tamanos debe ser una lista de enteros positivos separados por comas");
}

async function levantarLocal(rutaCatalogo: string): Promise<{ url: string; token: string; proceso: ProcesoHijo }> {
  const token = Array.from({ length: 48 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  const proceso = spawn(process.execPath, ["dist/src/main.js"], {
    env: { PATH: process.env["PATH"], MVI_TOKEN: token, MVI_CATALOGO: rutaCatalogo, PORT: "0" },
  });
  let salida = "";
  let errores = "";
  const decodificador = new TextDecoder();
  proceso.stdout.on("data", (f) => (salida += decodificador.decode(f)));
  proceso.stderr.on("data", (f) => (errores += decodificador.decode(f)));
  const limite = Date.now() + 10_000;
  for (;;) {
    const puerto = /escuchando en el puerto (\d+)/.exec(salida)?.[1];
    if (puerto !== undefined) {
      return { url: `http://127.0.0.1:${puerto}`, token, proceso };
    }
    if (Date.now() > limite) {
      proceso.kill("SIGKILL");
      fallar(`el servicio no arranco:\n${errores}`);
    }
    await new Promise<void>((resolver) => setTimeout(resolver, 20));
  }
}

const remoto = valor("--url");
const destino = remoto !== undefined
  ? { url: remoto.replace(/\/$/, ""), token: valor("--token") ?? fallar("--url requiere --token"), proceso: undefined }
  : await levantarLocal(valor("--catalogo") ?? fallar("indica --catalogo <ruta> para levantar el servicio en local, o --url y --token"));

try {
  const resultado = await medirLatencia({
    url: destino.url,
    token: destino.token,
    items,
    tamanos,
    repeticiones: entero("--repeticiones", 50),
    calentamiento: entero("--calentamiento", 5),
  });
  const ms = (x: number) => x.toFixed(2);
  const lineas = [
    `Latencia de POST /validar (${remoto === undefined ? "servicio local" : remoto}), peticiones secuenciales, en milisegundos`,
    `Primera peticion (lote de ${tamanos[0]}): ${ms(resultado.primera)}${remoto === undefined ? "" : " (incluye la reactivacion si el servicio estaba suspendido)"}`,
  ];
  const filas = resultado.porTamano.map(({ tamano, muestras }) => {
    const r = resumirLatencia(muestras);
    lineas.push(`lote de ${tamano} item(s): n ${r.n}, min ${ms(r.min)}, media ${ms(r.media)}, p50 ${ms(r.p50)}, p90 ${ms(r.p90)}, p95 ${ms(r.p95)}, p99 ${ms(r.p99)}, max ${ms(r.max)}`);
    return [tamano, r.n, r.min, r.media, r.p50, r.p90, r.p95, r.p99, r.max];
  });
  const salida = valor("--salida") ?? `evaluacion/resultados/latencia-${new Date().toISOString().replace(/\.\d+Z$/, "").replace(/:/g, "-")}`;
  mkdirSync(salida, { recursive: true });
  writeFileSync(`${salida}/latencia.csv`, aCsv(["tamano_lote", "n", "min_ms", "media_ms", "p50_ms", "p90_ms", "p95_ms", "p99_ms", "max_ms"], filas));
  writeFileSync(`${salida}/latencia.txt`, lineas.join("\n") + "\n");
  console.log(lineas.join("\n"));
  console.log(`Resultados en ${salida}/`);
} finally {
  destino.proceso?.kill("SIGTERM");
}
