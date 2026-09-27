import { cuantil } from "./estadistica.js";

export interface OpcionesLatencia {
  readonly url: string;
  readonly token: string;
  readonly items: readonly unknown[];
  readonly tamanos: readonly number[];
  readonly repeticiones: number;
  readonly calentamiento: number;
}

export interface MedicionLatencia {
  readonly tamano: number;
  readonly muestras: readonly number[];
}

export interface ResultadoLatencia {
  // La primera peticion se mide aparte: contra un servicio desplegado incluye la
  // reactivacion del contenedor tras una suspension.
  readonly primera: number;
  readonly porTamano: readonly MedicionLatencia[];
}

export interface ResumenLatencia {
  readonly n: number;
  readonly min: number;
  readonly media: number;
  readonly p50: number;
  readonly p90: number;
  readonly p95: number;
  readonly p99: number;
  readonly max: number;
}

function lote(items: readonly unknown[], tamano: number): string {
  if (items.length === 0) {
    throw new Error("no hay items para medir la latencia");
  }
  return JSON.stringify({ items: Array.from({ length: tamano }, (_, i) => items[i % items.length]) });
}

async function peticion(opciones: OpcionesLatencia, cuerpo: string): Promise<number> {
  const inicio = performance.now();
  const respuesta = await fetch(`${opciones.url}/validar`, {
    method: "POST",
    headers: { Authorization: `Bearer ${opciones.token}`, "Content-Type": "application/json" },
    body: cuerpo,
  });
  const texto = await respuesta.text();
  const duracion = performance.now() - inicio;
  if (respuesta.status !== 200) {
    throw new Error(`POST /validar respondio ${respuesta.status}: ${texto.slice(0, 300)}`);
  }
  return duracion;
}

// Peticiones secuenciales: mide el tiempo de respuesta de una peticion, no el
// rendimiento bajo concurrencia.
export async function medirLatencia(opciones: OpcionesLatencia): Promise<ResultadoLatencia> {
  const primera = await peticion(opciones, lote(opciones.items, opciones.tamanos[0] ?? 1));
  const porTamano: MedicionLatencia[] = [];
  for (const tamano of opciones.tamanos) {
    const cuerpo = lote(opciones.items, tamano);
    for (let i = 0; i < opciones.calentamiento; i++) {
      await peticion(opciones, cuerpo);
    }
    const muestras: number[] = [];
    for (let i = 0; i < opciones.repeticiones; i++) {
      muestras.push(await peticion(opciones, cuerpo));
    }
    porTamano.push({ tamano, muestras });
  }
  return { primera, porTamano };
}

export function resumirLatencia(muestras: readonly number[]): ResumenLatencia {
  const o = [...muestras].sort((a, b) => a - b);
  return {
    n: o.length,
    min: o[0]!,
    media: o.reduce((a, b) => a + b, 0) / o.length,
    p50: cuantil(o, 0.5),
    p90: cuantil(o, 0.9),
    p95: cuantil(o, 0.95),
    p99: cuantil(o, 0.99),
    max: o[o.length - 1]!,
  };
}
