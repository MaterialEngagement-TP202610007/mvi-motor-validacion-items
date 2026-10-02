// Declaraciones minimas de la libreria estandar de Node escritas a mano, porque
// typescript es la unica dependencia de desarrollo permitida (sin @types/node).
// Solo se declara lo que el proyecto usa; se amplia en cada fase segun haga falta.

interface ImportMeta {
  readonly url: string;
}

declare class URL {
  constructor(entrada: string, base?: string | URL);
  readonly href: string;
}

declare var console: {
  log(...datos: unknown[]): void;
  warn(...datos: unknown[]): void;
  error(...datos: unknown[]): void;
};

declare var process: {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly execPath: string;
  readonly argv: readonly string[];
  exit(codigo?: number): never;
  on(evento: "SIGTERM" | "SIGINT", manejador: () => void): void;
};

declare var performance: {
  now(): number;
};

declare class TextEncoder {
  encode(texto: string): Uint8Array;
}

declare class TextDecoder {
  constructor(codificacion?: string, opciones?: { readonly fatal?: boolean });
  decode(datos?: Uint8Array): string;
}

interface Temporizador {
  unref(): Temporizador;
}

declare function setTimeout(fn: () => void, milisegundos: number): Temporizador;
declare function clearTimeout(temporizador: Temporizador): void;

interface Headers {
  get(nombre: string): string | null;
}

interface Response {
  readonly status: number;
  readonly headers: Headers;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

interface RequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Uint8Array;
}

declare function fetch(url: string, init?: RequestInit): Promise<Response>;

declare module "node:http" {
  export type IncomingHttpHeaders = Readonly<Record<string, string | string[] | undefined>>;

  export interface IncomingMessage {
    readonly method?: string;
    readonly url?: string;
    readonly headers: IncomingHttpHeaders;
    on(evento: "data", fn: (fragmento: Uint8Array) => void): this;
    on(evento: "end" | "close", fn: () => void): this;
    on(evento: "error", fn: (error: Error) => void): this;
    removeAllListeners(evento?: string): this;
    resume(): this;
    destroy(error?: Error): this;
  }

  export interface ServerResponse {
    statusCode: number;
    readonly headersSent: boolean;
    setHeader(nombre: string, valor: string | number): this;
    end(datos?: string, fn?: () => void): this;
    on(evento: "finish" | "close", fn: () => void): this;
  }

  export interface AddressInfo {
    readonly port: number;
    readonly address: string;
  }

  export interface Server {
    requestTimeout: number;
    listen(puerto: number, host: string, fn?: () => void): this;
    close(fn?: (error?: Error) => void): this;
    closeIdleConnections(): void;
    closeAllConnections(): void;
    address(): AddressInfo | string | null;
    on(evento: "error", fn: (error: Error) => void): this;
  }

  export function createServer(manejador: (peticion: IncomingMessage, respuesta: ServerResponse) => void): Server;
}

declare module "node:net" {
  export interface Socket {
    write(datos: string | Uint8Array): boolean;
    end(): void;
    destroy(): void;
    on(evento: "data", fn: (fragmento: Uint8Array) => void): this;
    on(evento: "end" | "close", fn: () => void): this;
    on(evento: "error", fn: (error: Error) => void): this;
  }

  export function createConnection(puerto: number, host: string, fn?: () => void): Socket;
}

declare module "node:child_process" {
  interface Flujo {
    on(evento: "data", fn: (fragmento: Uint8Array) => void): void;
  }

  export interface ProcesoHijo {
    readonly stdout: Flujo;
    readonly stderr: Flujo;
    on(evento: "exit", fn: (codigo: number | null, senal: string | null) => void): this;
    kill(senal?: string): boolean;
  }

  export function spawn(
    comando: string,
    argumentos: readonly string[],
    opciones?: { readonly env?: Readonly<Record<string, string | undefined>>; readonly cwd?: string },
  ): ProcesoHijo;
}

declare module "node:fs" {
  export function readFileSync(ruta: string, codificacion: "utf8"): string;
  export function readdirSync(ruta: string, opciones: { readonly recursive: true }): string[];
  export function writeFileSync(ruta: string, datos: string): void;
  export function existsSync(ruta: string): boolean;
  export function mkdirSync(ruta: string, opciones: { readonly recursive: true }): void;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}

declare module "node:test" {
  type FuncionPrueba = () => void | Promise<void>;
  export function describe(nombre: string, fn: FuncionPrueba): void;
  export function it(nombre: string, fn: FuncionPrueba): void;
  export function test(nombre: string, fn: FuncionPrueba): void;
  export function before(fn: FuncionPrueba): void;
  export function after(fn: FuncionPrueba): void;
  export function beforeEach(fn: FuncionPrueba): void;
  export function afterEach(fn: FuncionPrueba): void;
}

declare module "node:assert/strict" {
  function assert(valor: unknown, mensaje?: string): asserts valor;
  namespace assert {
    function ok(valor: unknown, mensaje?: string): asserts valor;
    function equal<T>(real: unknown, esperado: T, mensaje?: string): asserts real is T;
    function notEqual(real: unknown, esperado: unknown, mensaje?: string): void;
    function deepEqual<T>(real: unknown, esperado: T, mensaje?: string): asserts real is T;
    function notDeepEqual(real: unknown, esperado: unknown, mensaje?: string): void;
    function throws(fn: () => unknown, esperado?: RegExp | object | Function, mensaje?: string): void;
    function doesNotThrow(fn: () => unknown, mensaje?: string): void;
    function rejects(
      bloque: Promise<unknown> | (() => Promise<unknown>),
      esperado?: RegExp | object | Function,
      mensaje?: string,
    ): Promise<void>;
    function match(texto: string, patron: RegExp, mensaje?: string): void;
    function doesNotMatch(texto: string, patron: RegExp, mensaje?: string): void;
    function fail(mensaje?: string): never;
  }
  export default assert;
}

declare module "node:crypto" {
  interface Hash {
    update(datos: string): Hash;
    digest(codificacion: "base64"): string;
  }

  export function createHash(algoritmo: "sha256"): Hash;
}
