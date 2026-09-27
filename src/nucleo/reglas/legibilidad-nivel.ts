import { contarFrases, contarSilabas, esAlfabetico } from "../texto.js";
import { redondear, type Regla } from "./comun.js";

// Solo se mide el enunciado: sobre opciones de tres o cuatro palabras la formula
// da valores inestables. Los tokens numericos no tienen silabas escritas y se excluyen.
// Por debajo de minimoPalabras tampoco se evalua: P y F son tasas por cada 100
// palabras y en un texto de n palabras cada silaba desplaza el indice 60/n puntos.
export const legibilidadNivel: Regla = {
  id: "legibilidad-nivel",
  medir(item, { catalogo, nivel }) {
    const configuracion = catalogo.reglas["legibilidad-nivel"];
    const { coeficientes, minimoPalabras } = configuracion.parametros;
    const { constante, silabas, frases } = coeficientes;
    const palabras = item.tokensEnunciado.filter(esAlfabetico);
    if (palabras.length < minimoPalabras) {
      return {
        dispara: false,
        evaluada: false,
        valorMedido: "no evaluada",
        umbral: minimoPalabras,
        severidad: configuracion.severidad,
        mensaje: `no evaluada: el enunciado tiene ${palabras.length} palabras, menos que el minimo de ${minimoPalabras} para estimar su legibilidad`,
      };
    }
    const totalSilabas = palabras.reduce((suma, palabra) => suma + contarSilabas(palabra), 0);
    const totalFrases = Math.max(1, contarFrases(item.item.enunciado));
    const silabasPor100 = (100 * totalSilabas) / palabras.length;
    const frasesPor100 = (100 * totalFrases) / palabras.length;
    const indice = redondear(constante - silabas * silabasPor100 - frases * frasesPor100, 2);

    const { min, max } = nivel.rangoLegibilidad;
    const debajo = indice < min;
    const encima = indice > max;
    const umbral = debajo || (!encima && indice - min <= max - indice) ? min : max;
    let mensaje = `indice de legibilidad ${indice} dentro del rango [${min}, ${max}] del nivel ${nivel.nivel}`;
    if (debajo) {
      mensaje = `indice de legibilidad ${indice} por debajo del minimo ${min} del nivel ${nivel.nivel}`;
    } else if (encima) {
      mensaje = `indice de legibilidad ${indice} por encima del maximo ${max} del nivel ${nivel.nivel}`;
    }
    return { dispara: debajo || encima, valorMedido: indice, umbral, severidad: configuracion.severidad, mensaje };
  },
};
