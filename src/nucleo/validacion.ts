// Lectores escritos a mano que comparten el esquema del catalogo y la entrada del
// motor. Cada lector devuelve el valor tipado o undefined, y deja en la revision
// el error con su ruta exacta; asi una sola pasada reporta todos los fallos.

export const PENDIENTE = "PENDIENTE";

export interface ErrorCampo {
  readonly ruta: string;
  readonly mensaje: string;
  readonly pendiente: boolean;
}

export interface AvisoCampo {
  readonly ruta: string;
  readonly mensaje: string;
}

export interface OpcionesRevision {
  // Solo el catalogo usa "PENDIENTE" como marca; en la entrada es un texto mas.
  readonly reconocePendiente: boolean;
  readonly camposDesconocidos: "rechazar" | "avisar";
}

export type Objeto = Readonly<Record<string, unknown>>;
export type Lector<T> = (valor: unknown, ruta: string, revision: Revision) => T | undefined;

export class Revision {
  readonly errores: ErrorCampo[] = [];
  readonly avisos: AvisoCampo[] = [];

  constructor(readonly opciones: OpcionesRevision) {}

  fallo(ruta: string, mensaje: string): undefined {
    this.errores.push({ ruta, mensaje, pendiente: false });
    return undefined;
  }

  esPendiente(valor: unknown, ruta: string): boolean {
    if (this.opciones.reconocePendiente && valor === PENDIENTE) {
      this.errores.push({ ruta, mensaje: "valor PENDIENTE sin completar", pendiente: true });
      return true;
    }
    return false;
  }

  campoDesconocido(ruta: string): void {
    if (this.opciones.camposDesconocidos === "rechazar") {
      this.fallo(ruta, "campo desconocido");
    } else {
      this.avisos.push({ ruta, mensaje: "campo desconocido, se ignora" });
    }
  }
}

export function campo<T>(
  obj: Objeto,
  clave: string,
  ruta: string,
  revision: Revision,
  leer: Lector<T>,
  requerido: boolean,
): T | undefined {
  const rutaCampo = unir(ruta, clave);
  if (!Object.hasOwn(obj, clave)) {
    return requerido ? revision.fallo(rutaCampo, "campo requerido ausente") : undefined;
  }
  return leer(obj[clave], rutaCampo, revision);
}

// Con clavesPermitidas null el objeto admite cualquier clave.
export function objeto(
  valor: unknown,
  ruta: string,
  revision: Revision,
  clavesPermitidas: readonly string[] | null,
): Objeto | undefined {
  if (revision.esPendiente(valor, ruta)) {
    return undefined;
  }
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return revision.fallo(ruta, `se esperaba un objeto, se recibio ${describir(valor)}`);
  }
  if (clavesPermitidas !== null) {
    for (const clave of Object.keys(valor)) {
      if (!clavesPermitidas.includes(clave)) {
        revision.campoDesconocido(unir(ruta, clave));
      }
    }
  }
  return valor as Objeto;
}

export function listaDe<T>(leerElemento: Lector<T>, { noVacia = false } = {}): Lector<T[]> {
  return (valor, ruta, revision) => {
    if (revision.esPendiente(valor, ruta)) {
      return undefined;
    }
    if (!Array.isArray(valor)) {
      return revision.fallo(ruta, `se esperaba una lista, se recibio ${describir(valor)}`);
    }
    if (noVacia && valor.length === 0) {
      return revision.fallo(ruta, "la lista esta vacia");
    }
    const salida: T[] = [];
    let completa = true;
    valor.forEach((elemento: unknown, i) => {
      const leido = leerElemento(elemento, indice(ruta, i), revision);
      if (leido === undefined) {
        completa = false;
      } else {
        salida.push(leido);
      }
    });
    return completa ? salida : undefined;
  };
}

export function texto(valor: unknown, ruta: string, revision: Revision): string | undefined {
  if (revision.esPendiente(valor, ruta)) {
    return undefined;
  }
  if (typeof valor !== "string") {
    return revision.fallo(ruta, `se esperaba texto, se recibio ${describir(valor)}`);
  }
  if (valor.trim() === "") {
    return revision.fallo(ruta, "texto vacio");
  }
  return valor;
}

export const listaTextos = listaDe(texto);

export function numero(valor: unknown, ruta: string, revision: Revision): number | undefined {
  if (revision.esPendiente(valor, ruta)) {
    return undefined;
  }
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    return revision.fallo(ruta, `se esperaba un numero, se recibio ${describir(valor)}`);
  }
  return valor;
}

export function entero(valor: unknown, ruta: string, revision: Revision): number | undefined {
  const n = numero(valor, ruta, revision);
  if (n !== undefined && !Number.isInteger(n)) {
    return revision.fallo(ruta, `se esperaba un entero, se recibio ${n}`);
  }
  return n;
}

export function enumeracion<T extends string>(permitidos: readonly T[]): Lector<T> {
  return (valor, ruta, revision) => {
    if (revision.esPendiente(valor, ruta)) {
      return undefined;
    }
    const elegido = permitidos.find((permitido) => permitido === valor);
    if (elegido === undefined) {
      const opciones = permitidos.map((p) => `"${p}"`);
      const lista = `${opciones.slice(0, -1).join(", ")} o ${opciones[opciones.length - 1]}`;
      return revision.fallo(ruta, `se esperaba ${lista}, se recibio ${describir(valor)}`);
    }
    return elegido;
  };
}

export function describir(valor: unknown): string {
  if (valor === null) {
    return "null";
  }
  if (Array.isArray(valor)) {
    return "una lista";
  }
  switch (typeof valor) {
    case "string":
      return `el texto "${valor}"`;
    case "number":
      return `el numero ${valor}`;
    case "boolean":
      return `el booleano ${valor}`;
    case "object":
      return "un objeto";
    default:
      return typeof valor;
  }
}

export function unir(ruta: string, clave: string): string {
  return ruta === "" ? clave : `${ruta}.${clave}`;
}

export function indice(ruta: string, i: number): string {
  return `${ruta}[${i}]`;
}
