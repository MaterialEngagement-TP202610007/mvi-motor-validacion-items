import { noAutorizado } from "./errores.js";

const codificador = new TextEncoder();
const BEARER = /^Bearer[ \t]+(\S+)[ \t]*$/i;

// Comparacion de mejor esfuerzo en tiempo constante: recorre siempre la longitud
// del token esperado y acumula las diferencias sin salir antes, de modo que el
// tiempo no depende de en que byte difiere el recibido. El JIT de JavaScript no
// garantiza tiempo constante estricto.
export function tokensIguales(recibido: string, esperado: string): boolean {
  const a = codificador.encode(recibido);
  const b = codificador.encode(esperado);
  let diferencia = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) {
    diferencia |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diferencia === 0;
}

export function autenticar(autorizacion: string | undefined, esperado: string): void {
  if (autorizacion === undefined || autorizacion.trim() === "") {
    throw noAutorizado("token ausente: se esperaba la cabecera Authorization: Bearer <token>");
  }
  const coincidencia = BEARER.exec(autorizacion);
  if (coincidencia === null) {
    throw noAutorizado("token ausente: la cabecera Authorization debe tener la forma Bearer <token>");
  }
  if (!tokensIguales(coincidencia[1] ?? "", esperado)) {
    throw noAutorizado("token incorrecto");
  }
}
