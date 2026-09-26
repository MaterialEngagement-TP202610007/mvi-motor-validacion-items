import { similitud } from "../texto.js";
import { numeroOpcion, redondear, type Regla } from "./comun.js";

export const exclusividadOpciones: Regla = {
  id: "exclusividad-opciones",
  medir(item, { catalogo, funcionales }) {
    const configuracion = catalogo.reglas["exclusividad-opciones"];
    const { medida } = configuracion.parametros;
    const pares: Array<{ readonly i: number; readonly j: number; readonly valor: number }> = [];
    item.opciones.forEach((a, i) => {
      item.opciones.slice(i + 1).forEach((b, desplazamiento) => {
        pares.push({ i, j: i + 1 + desplazamiento, valor: redondear(similitud(a.tokens, b.tokens, medida, funcionales), 4) });
      });
    });
    const maxima = pares.reduce((mayor, par) => Math.max(mayor, par.valor), 0);
    const dispara = maxima >= configuracion.umbral;
    const describir = (par: { i: number; j: number; valor: number }) =>
      `${numeroOpcion(par.i)} y ${numeroOpcion(par.j)} (${par.valor})`;
    const solapados = pares.filter((par) => par.valor >= configuracion.umbral).map(describir);
    const peor = pares.find((par) => par.valor === maxima);
    return {
      dispara,
      valorMedido: maxima,
      umbral: configuracion.umbral,
      severidad: configuracion.severidad,
      mensaje: dispara
        ? `opciones solapadas por ${medida}: ${solapados.join(", ")}`
        : `maxima similitud por ${medida} entre opciones: ${peor === undefined ? "sin pares" : describir(peor)}`,
    };
  },
};
