import type { Regla } from "./comun.js";

export const longitudEnunciado: Regla = {
  id: "longitud-enunciado",
  medir(item, { catalogo, nivel }) {
    const palabras = item.tokensEnunciado.length;
    const maximo = nivel.maxPalabrasEnunciado;
    const dispara = palabras > maximo;
    return {
      dispara,
      valorMedido: palabras,
      umbral: maximo,
      severidad: catalogo.reglas["longitud-enunciado"].severidad,
      mensaje: dispara
        ? `el enunciado tiene ${palabras} palabras; el maximo para el nivel ${nivel.nivel} es ${maximo}`
        : `el enunciado tiene ${palabras} palabras (maximo ${maximo})`,
    };
  },
};
