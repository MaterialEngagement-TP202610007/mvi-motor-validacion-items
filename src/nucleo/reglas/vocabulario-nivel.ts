import { esAlfabetico } from "../texto.js";
import { conjuntoNormalizado, type Regla } from "./comun.js";

// La comparacion es por forma exacta, sin lematizar: cada forma flexionada que se
// admita debe figurar en el vocabulario del nivel.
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
    const dispara = cantidad > configuracion.umbral;
    const lista = [...fuera].map((palabra) => `"${palabra}"`).join(", ");
    return {
      dispara,
      valorMedido: cantidad,
      umbral: configuracion.umbral,
      severidad: configuracion.severidad,
      mensaje:
        cantidad === 0
          ? `todas las palabras de contenido estan en el vocabulario del nivel ${nivel.nivel}`
          : `${cantidad} palabra(s) fuera del vocabulario del nivel ${nivel.nivel}: ${lista}`,
    };
  },
};
