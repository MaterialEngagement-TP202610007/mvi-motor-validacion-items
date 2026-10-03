import { esAlfabetico } from "../texto.js";
import { conjuntoNormalizado, type Regla } from "./comun.js";

// La comparacion es por forma exacta, sin lematizar: cada forma flexionada que se
// admita debe figurar en el vocabulario del nivel. Dos bandas (ADR-0025): de 1 a
// `umbral` palabras fuera del vocabulario se advierte (se listan todas, el item no se
// rechaza) y por encima del umbral rige la severidad del catalogo. Con umbral 0 toda
// palabra fuera del vocabulario es bloqueante.
export const vocabularioNivel: Regla = {
  id: "vocabulario-nivel",
  medir(item, { catalogo, nivel, funcionales }) {
    const configuracion = catalogo.reglas["vocabulario-nivel"];
    const permitidas = conjuntoNormalizado(nivel.vocabulario);
    const fuera = new Set<string>();
    for (const tokens of [item.tokensEnunciado, ...item.opciones.map((opcion) => opcion.tokens)]) {
      for (const token of tokens) {
        if (esAlfabetico(token) && !funcionales.has(token) && !permitidas.has(token)) {
          fuera.add(token);
        }
      }
    }
    const cantidad = fuera.size;
    const excede = cantidad > configuracion.umbral;
    const tolerancia = configuracion.umbral > 0 ? ` (tolerancia ${configuracion.umbral})` : "";
    const lista = [...fuera].map((palabra) => `"${palabra}"`).join(", ");
    return {
      dispara: cantidad > 0,
      valorMedido: cantidad,
      umbral: configuracion.umbral,
      severidad: excede ? configuracion.severidad : "advertencia",
      mensaje:
        cantidad === 0
          ? `todas las palabras de contenido estan en el vocabulario del nivel ${nivel.nivel}`
          : `${cantidad} palabra(s) fuera del vocabulario del nivel ${nivel.nivel}${tolerancia}: ${lista}`,
    };
  },
};
