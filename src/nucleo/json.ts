// Interprete propio en lugar de JSON.parse: da linea y columna exactas en todos
// los errores, con mensajes en espanol, y rechaza claves duplicadas, que
// JSON.parse acepta en silencio quedandose con la ultima.

export class ErrorJson extends Error {
  constructor(
    readonly detalle: string,
    readonly posicion: number,
    readonly linea: number,
    readonly columna: number,
  ) {
    super(`${detalle} (linea ${linea}, columna ${columna})`);
    this.name = "ErrorJson";
  }
}

export interface OpcionesJson {
  readonly profundidadMaxima?: number;
}

const PROFUNDIDAD_MAXIMA_POR_DEFECTO = 128;

const ESCAPES: Readonly<Record<string, string>> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
};

const NUMERO = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const HEXADECIMAL_4 = /^[0-9a-fA-F]{4}$/;

export function interpretarJson(texto: string, opciones: OpcionesJson = {}): unknown {
  const lector = new LectorJson(texto, opciones.profundidadMaxima ?? PROFUNDIDAD_MAXIMA_POR_DEFECTO);
  return lector.documento();
}

class LectorJson {
  private pos = 0;

  constructor(
    private readonly texto: string,
    private readonly profundidadMaxima: number,
  ) {}

  documento(): unknown {
    this.saltarEspacios();
    const valor = this.valor(0);
    this.saltarEspacios();
    if (this.pos < this.texto.length) {
      throw this.error("contenido sobrante despues del valor JSON");
    }
    return valor;
  }

  private valor(profundidad: number): unknown {
    const c = this.texto[this.pos];
    switch (c) {
      case "{":
        return this.objeto(profundidad + 1);
      case "[":
        return this.lista(profundidad + 1);
      case '"':
        return this.cadena();
      case "t":
        return this.literal("true", true);
      case "f":
        return this.literal("false", false);
      case "n":
        return this.literal("null", null);
      case undefined:
        throw this.error("fin inesperado del texto");
      default:
        if (c === "-" || (c >= "0" && c <= "9")) {
          return this.numero();
        }
        throw this.error(`caracter inesperado '${c}'`);
    }
  }

  private objeto(profundidad: number): Record<string, unknown> {
    this.comprobarProfundidad(profundidad);
    this.pos++;
    const resultado: Record<string, unknown> = {};
    this.saltarEspacios();
    if (this.texto[this.pos] === "}") {
      this.pos++;
      return resultado;
    }
    for (;;) {
      this.saltarEspacios();
      if (this.texto[this.pos] !== '"') {
        throw this.error("se esperaba una clave entre comillas dobles");
      }
      const inicioClave = this.pos;
      const clave = this.cadena();
      if (Object.hasOwn(resultado, clave)) {
        throw this.error(`clave duplicada "${clave}"`, inicioClave);
      }
      this.saltarEspacios();
      if (this.texto[this.pos] !== ":") {
        throw this.error("se esperaba ':' despues de la clave");
      }
      this.pos++;
      this.saltarEspacios();
      // defineProperty evita que una clave "__proto__" cambie el prototipo del objeto.
      Object.defineProperty(resultado, clave, {
        value: this.valor(profundidad),
        enumerable: true,
        writable: true,
        configurable: true,
      });
      this.saltarEspacios();
      const separador = this.texto[this.pos];
      if (separador === ",") {
        this.pos++;
        continue;
      }
      if (separador === "}") {
        this.pos++;
        return resultado;
      }
      throw this.error("se esperaba ',' o '}'");
    }
  }

  private lista(profundidad: number): unknown[] {
    this.comprobarProfundidad(profundidad);
    this.pos++;
    const resultado: unknown[] = [];
    this.saltarEspacios();
    if (this.texto[this.pos] === "]") {
      this.pos++;
      return resultado;
    }
    for (;;) {
      this.saltarEspacios();
      resultado.push(this.valor(profundidad));
      this.saltarEspacios();
      const separador = this.texto[this.pos];
      if (separador === ",") {
        this.pos++;
        continue;
      }
      if (separador === "]") {
        this.pos++;
        return resultado;
      }
      throw this.error("se esperaba ',' o ']'");
    }
  }

  private cadena(): string {
    const inicio = this.pos;
    this.pos++;
    let resultado = "";
    let inicioTramo = this.pos;
    for (;;) {
      const codigo = this.texto.charCodeAt(this.pos);
      if (Number.isNaN(codigo)) {
        throw this.error("cadena sin cerrar", inicio);
      }
      if (codigo === 0x22) {
        resultado += this.texto.slice(inicioTramo, this.pos);
        this.pos++;
        return resultado;
      }
      if (codigo < 0x20) {
        throw this.error("caracter de control sin escapar dentro de una cadena");
      }
      if (codigo === 0x5c) {
        resultado += this.texto.slice(inicioTramo, this.pos);
        resultado += this.escape();
        inicioTramo = this.pos;
        continue;
      }
      this.pos++;
    }
  }

  private escape(): string {
    const c = this.texto[this.pos + 1];
    if (c === undefined) {
      throw this.error("cadena sin cerrar");
    }
    if (c === "u") {
      const hex = this.texto.slice(this.pos + 2, this.pos + 6);
      if (!HEXADECIMAL_4.test(hex)) {
        throw this.error("secuencia \\u invalida: se esperaban 4 digitos hexadecimales");
      }
      this.pos += 6;
      return String.fromCharCode(Number.parseInt(hex, 16));
    }
    const sustituto = ESCAPES[c];
    if (sustituto === undefined) {
      throw this.error(`secuencia de escape invalida '\\${c}'`);
    }
    this.pos += 2;
    return sustituto;
  }

  private numero(): number {
    NUMERO.lastIndex = this.pos;
    const coincidencia = NUMERO.exec(this.texto);
    if (coincidencia === null) {
      throw this.error("numero mal formado");
    }
    this.pos += coincidencia[0].length;
    return Number(coincidencia[0]);
  }

  private literal<T>(palabra: string, valor: T): T {
    if (!this.texto.startsWith(palabra, this.pos)) {
      throw this.error("valor no reconocido");
    }
    this.pos += palabra.length;
    return valor;
  }

  private saltarEspacios(): void {
    for (;;) {
      const c = this.texto[this.pos];
      if (c !== " " && c !== "\t" && c !== "\n" && c !== "\r") {
        return;
      }
      this.pos++;
    }
  }

  private comprobarProfundidad(profundidad: number): void {
    if (profundidad > this.profundidadMaxima) {
      throw this.error(`anidamiento superior a ${this.profundidadMaxima} niveles`);
    }
  }

  private error(detalle: string, posicion: number = this.pos): ErrorJson {
    let linea = 1;
    let inicioLinea = 0;
    for (let i = 0; i < posicion; i++) {
      if (this.texto.charCodeAt(i) === 0x0a) {
        linea++;
        inicioLinea = i + 1;
      }
    }
    return new ErrorJson(detalle, posicion, linea, posicion - inicioLinea + 1);
  }
}
