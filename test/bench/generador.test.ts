import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { crearGenerador } from "../../bench/negativos/generador.js";
import { bancoSintetico, catalogoSintetico } from "../apoyo/evaluacion.js";

const REGLAS_AUTOMATICAS = [
  "longitud-enunciado",
  "longitud-opciones",
  "exclusividad-opciones",
  "independencia-banco",
  "correspondencia-dimension",
  "composicion-dimensiones",
];

describe("generador de negativos sobre un banco sintetico", () => {
  const generador = crearGenerador(bancoSintetico(), catalogoSintetico(), { porRegla: 2 });
  const resultado = generador.generarTodo();

  it("genera el numero pedido de negativos por regla, cada uno de un item base distinto", () => {
    for (const regla of REGLAS_AUTOMATICAS) {
      const deLaRegla = resultado.construidos.filter((n) => n.reglasVioladas[0] === regla);
      assert.equal(deLaRegla.length, 2, regla);
      assert.equal(new Set(deLaRegla.map((n) => n.itemOrigen)).size, 2, regla);
    }
    assert.deepEqual(
      resultado.construidos.map((n) => n.id),
      REGLAS_AUTOMATICAS.flatMap((r) => [`nc-${r}-01`, `nc-${r}-02`]),
    );
  });

  it("cada negativo rompe su regla y solo esa, con marcadores del catalogo", () => {
    assert.equal(generador.conMarcadores, true);
    const { correctos, fallos } = generador.verificarTodos(resultado.construidos);
    assert.deepEqual(fallos, []);
    assert.equal(correctos, 12);
  });

  it("describe cada manipulacion y conserva el item de origen", () => {
    for (const n of resultado.construidos) {
      assert.ok(n.manipulacion.length > 0, n.id);
      assert.ok(bancoSintetico().some((a) => a.id === n.itemOrigen), n.id);
    }
  });

  it("es determinista: dos ejecuciones producen lo mismo", () => {
    const otra = crearGenerador(bancoSintetico(), catalogoSintetico(), { porRegla: 2 }).generarTodo();
    assert.deepEqual(otra.construidos, resultado.construidos);
    assert.deepEqual(otra.plantilla, resultado.plantilla);
  });

  it("prepara la plantilla de las reglas manuales con manipulacion vacia", () => {
    assert.deepEqual(
      [...new Set(resultado.plantilla.map((p) => p.reglasVioladas[0]))],
      ["vocabulario-nivel", "legibilidad-nivel", "redaccion-positiva", "homogeneidad-opciones"],
    );
    assert.ok(resultado.plantilla.every((p) => p.manipulacion === "" && p.id.startsWith("np-")));
  });

  it("reemplazar conserva id y posicion y usa una base que su regla aun no usa", () => {
    const id = "nc-composicion-dimensiones-01";
    const posicion = resultado.construidos.findIndex((n) => n.id === id);
    const anterior = resultado.construidos[posicion]!;
    const { resultado: nuevos, mensajes } = generador.reemplazar(resultado.construidos, [id]);
    const sustituto = nuevos[posicion]!;
    assert.equal(sustituto.id, id);
    assert.notEqual(sustituto.itemOrigen, anterior.itemOrigen);
    const otras = nuevos.filter((n) => n.reglasVioladas[0] === "composicion-dimensiones" && n.id !== id).map((n) => n.itemOrigen);
    assert.ok(!otras.includes(sustituto.itemOrigen));
    assert.match(mensajes[0]!, /sustituido \(base s\d -> s\d\)/);
    assert.deepEqual(generador.verificarTodos(nuevos).fallos, []);
  });

  it("verificarTodos detecta un negativo que no rompe la regla que declara", () => {
    const alterado = { ...resultado.construidos[0]!, reglasVioladas: ["exclusividad-opciones"] as [string] };
    const { fallos } = generador.verificarTodos([alterado]);
    assert.equal(fallos.length, 1);
    assert.match(fallos[0]!, /no rompe exclusividad-opciones; rompe tambien longitud-enunciado/);
  });

  it("verifica las entradas de la plantilla editadas a mano contra su regla", () => {
    const entrada = (regla: string) => resultado.plantilla.find((p) => p.reglasVioladas[0] === regla)!;
    const sinEditar = entrada("redaccion-positiva");
    assert.match(generador.verificarTodos([sinEditar]).fallos[0]!, /no rompe redaccion-positiva/);

    // Enunciado y una opcion negados cambiando una palabra funcional por otra negativa
    // ("de" por "ni", "una" por "ninguna"): doble negacion sin alterar longitud ni vocabulario.
    const negada = {
      ...sinEditar,
      manipulacion: "de por ni en el enunciado y una por ninguna en la opcion 2",
      enunciado: sinEditar.enunciado.replace(" de ", " ni "),
      opciones: sinEditar.opciones.map((o, i) => (i === 1 ? { ...o, texto: o.texto.replace("una ", "ninguna ") } : o)),
    };
    assert.notEqual(negada.enunciado, sinEditar.enunciado);
    assert.notEqual(negada.opciones[1]!.texto, sinEditar.opciones[1]!.texto);
    assert.deepEqual(generador.verificarTodos([negada]).fallos, []);

    const vocabulario = entrada("vocabulario-nivel");
    const conPalabraNueva = { ...vocabulario, manipulacion: "palabra fuera del banco", enunciado: vocabulario.enunciado.replace("?", " estrafalario?") };
    assert.deepEqual(generador.verificarTodos([conPalabraNueva]).fallos, []);
  });

  it("sin marcadores en el catalogo marca para revision las opciones de texto nuevo", () => {
    const catalogo = catalogoSintetico();
    catalogo.marcadores = { V: "PENDIENTE", A: "PENDIENTE", K: "PENDIENTE" };
    const sinMarcadores = crearGenerador(bancoSintetico(), catalogo, { porRegla: 2 });
    assert.equal(sinMarcadores.conMarcadores, false);
    const { construidos } = sinMarcadores.generarTodo();
    assert.ok(construidos.filter((n) => n.revisar !== undefined).every((n) => n.reglasVioladas[0] === "exclusividad-opciones"));
  });
});
