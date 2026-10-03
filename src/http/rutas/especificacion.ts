// Especificacion OpenAPI 3.0.3 escrita a mano. El contrato autoritativo es el
// README; una prueba comprueba que cada ruta registrada aparece aqui y que la
// seguridad declarada coincide con `autenticada` (ADR-0024).

type Objeto = Readonly<Record<string, unknown>>;

const JSON_UTF8 = "application/json";

function ref(nombre: string): Objeto {
  return { $ref: `#/components/schemas/${nombre}` };
}

function contenidoJson(esquema: Objeto, ejemplo?: unknown): Objeto {
  return { [JSON_UTF8]: { schema: esquema, ...(ejemplo !== undefined && { example: ejemplo }) } };
}

function respuestaError(descripcion: string, codigo: string, mensaje: string, cabeceras?: Objeto): Objeto {
  return {
    description: descripcion,
    ...(cabeceras !== undefined && { headers: cabeceras }),
    content: contenidoJson(ref("Error"), { error: { codigo, mensaje } }),
  };
}

const ERROR_401 = respuestaError(
  "Token ausente o incorrecto.",
  "no-autorizado",
  "token ausente: se esperaba la cabecera Authorization: Bearer <token>",
  { "WWW-Authenticate": { schema: { type: "string", example: "Bearer" } } },
);

const ERROR_500 = {
  description: "Error interno; `detalles.idPeticion` coincide con la cabecera `X-Id-Peticion` y con el registro del servidor.",
  content: contenidoJson(ref("Error"), { error: { codigo: "error-interno", mensaje: "error interno", detalles: { idPeticion: "7" } } }),
};

const ERRORES_CUERPO = {
  "400": {
    description: "`json-invalido` (cuerpo que no es JSON, mal formado, clave duplicada, UTF-8 invalido o vacio), `entrada-invalida` (detalles con la ruta de cada campo que falla) o `catalogo-invalido` (el catalogo de la peticion no supera la verificacion).",
    content: contenidoJson(ref("Error"), {
      error: {
        codigo: "entrada-invalida",
        mensaje: "la entrada no cumple el contrato",
        detalles: [{ ruta: "items[0].dimensionDeclarada", mensaje: "se esperaba \"V\", \"A\" o \"K\", se recibio el texto \"R\"" }],
      },
    }),
  },
  "413": respuestaError("El cuerpo supera `MVI_LIMITE_CUERPO_BYTES`, con o sin `Content-Length`.", "cuerpo-demasiado-grande", "el cuerpo supera el limite de 1048576 bytes"),
  "415": respuestaError("El cuerpo no se declara `application/json`.", "tipo-de-contenido", "se esperaba Content-Type application/json, se recibio ninguno"),
};

const SEGURIDAD_BEARER = [{ bearer: [] }];

const ITEM_EJEMPLO = {
  id: "q1",
  enunciado: "¿Como prefieres aprender un tema nuevo?",
  dimensionDeclarada: "V",
  nivel: 6,
  opciones: [
    { texto: "Ver imagenes del tema", dimension: "V" },
    { texto: "Mirar un video del tema", dimension: "V" },
    { texto: "Escuchar una explicacion", dimension: "A" },
    { texto: "Hacer un experimento", dimension: "K" },
  ],
};

const CUERPO_CATALOGO = {
  type: "object",
  description: "Catalogo completo (version, niveles, marcadores, reglas, banco). Ver `GET /reglas` y `catalogos/vak-primaria.json`. Un campo desconocido es un error.",
  additionalProperties: true,
};

const ESQUEMAS: Objeto = {
  Error: {
    type: "object",
    required: ["error"],
    properties: {
      error: {
        type: "object",
        required: ["codigo", "mensaje"],
        properties: {
          codigo: {
            type: "string",
            enum: [
              "json-invalido", "entrada-invalida", "catalogo-invalido", "no-autorizado", "ruta-desconocida",
              "metodo-no-permitido", "cuerpo-demasiado-grande", "tipo-de-contenido", "error-interno",
            ],
          },
          mensaje: { type: "string" },
          detalles: { description: "Segun el codigo: lista de { ruta, mensaje }, hallazgos del catalogo o { idPeticion }." },
        },
      },
    },
  },
  Dimension: { type: "string", enum: ["V", "A", "K"], description: "Visual, auditiva o kinestesica." },
  Opcion: {
    type: "object",
    required: ["texto", "dimension"],
    properties: { texto: { type: "string" }, dimension: ref("Dimension") },
  },
  Item: {
    type: "object",
    required: ["enunciado", "opciones", "dimensionDeclarada", "nivel"],
    description: "Item de cuestionario VAK. Los campos desconocidos se ignoran y se devuelven en `avisos`.",
    properties: {
      id: { type: "string" },
      enunciado: { type: "string" },
      opciones: { type: "array", items: ref("Opcion") },
      dimensionDeclarada: ref("Dimension"),
      nivel: { type: "integer", description: "Nivel definido en el catalogo." },
    },
  },
  ItemBanco: {
    type: "object",
    required: ["dimensionDeclarada", "opciones"],
    description: "Para verificar un banco solo hacen falta `dimensionDeclarada` y `opciones[].dimension`.",
    properties: {
      id: { type: "string" },
      enunciado: { type: "string" },
      nivel: { type: "integer" },
      dimensionDeclarada: ref("Dimension"),
      opciones: {
        type: "array",
        items: { type: "object", required: ["dimension"], properties: { texto: { type: "string" }, dimension: ref("Dimension") } },
      },
    },
  },
  Aviso: {
    type: "object",
    required: ["ruta", "mensaje"],
    properties: { ruta: { type: "string", example: "items[0].modelo" }, mensaje: { type: "string", example: "campo desconocido, se ignora" } },
  },
  Violacion: {
    type: "object",
    required: ["reglaId", "mensaje", "valorMedido", "umbral", "severidad"],
    properties: {
      reglaId: { type: "string", example: "vocabulario-nivel" },
      mensaje: { type: "string" },
      valorMedido: { description: "Valor redondeado (4 decimales; 2 en `legibilidad-nivel`)." },
      umbral: {},
      severidad: { type: "string", enum: ["bloqueante", "advertencia"] },
    },
  },
  ResultadoItem: {
    type: "object",
    required: ["indice", "aprobado", "violaciones"],
    properties: {
      id: { type: "string" },
      indice: { type: "integer", description: "Posicion del item en la peticion; los resultados mantienen el orden." },
      aprobado: { type: "boolean", description: "Solo las violaciones bloqueantes lo hacen falso." },
      violaciones: { type: "array", items: ref("Violacion") },
    },
  },
  ConteoRegla: {
    type: "object",
    required: ["bloqueantes", "advertencias"],
    properties: { bloqueantes: { type: "integer" }, advertencias: { type: "integer" } },
  },
  Resumen: {
    type: "object",
    required: ["total", "aprobados", "rechazados", "porRegla"],
    properties: {
      total: { type: "integer" },
      aprobados: { type: "integer" },
      rechazados: { type: "integer" },
      porRegla: {
        type: "object",
        description: "Siempre contiene las diez claves (nueve reglas y `composicion-dimensiones`).",
        additionalProperties: ref("ConteoRegla"),
      },
    },
  },
  RespuestaValidar: {
    type: "object",
    required: ["resultados", "resumen", "avisos", "versionCatalogo"],
    properties: {
      resultados: { type: "array", items: ref("ResultadoItem") },
      resumen: ref("Resumen"),
      avisos: { type: "array", items: ref("Aviso") },
      versionCatalogo: { type: "string" },
    },
  },
  Hallazgo: {
    type: "object",
    required: ["tipo", "ruta", "severidad", "detalle"],
    properties: {
      tipo: { type: "string", example: "regla-inalcanzable" },
      ruta: { type: "string", example: "reglas[6].umbral" },
      severidad: { type: "string", enum: ["error", "advertencia"] },
      detalle: { type: "string" },
    },
  },
  RespuestaCatalogoVerificar: {
    type: "object",
    required: ["valido", "hallazgos"],
    properties: {
      valido: { type: "boolean", description: "Falso si hay algun hallazgo de severidad `error`." },
      hallazgos: { type: "array", items: ref("Hallazgo") },
    },
  },
  CeldaPosicion: {
    type: "object",
    required: ["conteo", "proporcion"],
    properties: { conteo: { type: "integer" }, proporcion: { type: "number" } },
  },
  RespuestaBancoVerificar: {
    type: "object",
    required: ["total", "analizados", "excluidos", "suficiente", "minimoItems", "umbral", "matriz", "alertas", "mensaje", "avisos", "versionCatalogo"],
    properties: {
      total: { type: "integer" },
      analizados: { type: "integer" },
      excluidos: { type: "array", items: {}, description: "Items con otro numero de opciones que el del catalogo." },
      suficiente: { type: "boolean", description: "Falso si hay menos items analizados que `minimoItems`: la matriz se entrega sin alertas." },
      minimoItems: { type: "integer" },
      umbral: { type: "number" },
      declaraciones: { type: "object", additionalProperties: { type: "number" }, description: "Proporcion de items que declaran cada dimension." },
      esperado: { type: "object", additionalProperties: { type: "number" }, description: "Probabilidad esperada bajo orden aleatorio, con la proporcion real de declaraciones." },
      referencia: { type: "number", example: 0.3333 },
      matriz: {
        type: "array",
        items: {
          type: "object",
          required: ["posicion", "V", "A", "K"],
          properties: { posicion: { type: "integer" }, V: ref("CeldaPosicion"), A: ref("CeldaPosicion"), K: ref("CeldaPosicion") },
        },
      },
      alertas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            dimension: ref("Dimension"),
            posicion: { type: "integer" },
            proporcion: { type: "number" },
            esperado: { type: "number" },
            umbral: { type: "number" },
            severidad: { type: "string", example: "advertencia" },
          },
        },
      },
      mensaje: { type: "string" },
      avisos: { type: "array", items: ref("Aviso") },
      versionCatalogo: { type: "string" },
    },
  },
  RespuestaSalud: {
    type: "object",
    required: ["estado", "versionCatalogo", "reglasActivas", "tiempoActivoSegundos"],
    properties: {
      estado: { type: "string", example: "ok" },
      versionCatalogo: { type: "string" },
      reglasActivas: {
        type: "object",
        properties: {
          reglas: { type: "integer", description: "Reglas con respaldo bibliografico." },
          comprobacionesInstrumento: { type: "integer" },
          verificacionesBanco: { type: "integer" },
        },
      },
      tiempoActivoSegundos: { type: "integer" },
    },
  },
  DescripcionReglas: {
    type: "object",
    description: "Descripcion del catalogo activo para auditar cada rechazo.",
    required: ["version", "opcionesPorItem", "marcadores", "niveles", "reglas", "banco", "fundamentosLengua"],
    properties: {
      version: { type: "string" },
      opcionesPorItem: { type: "integer" },
      marcadores: { type: "object", additionalProperties: true },
      niveles: { type: "array", items: { type: "object", additionalProperties: true } },
      reglas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            descripcion: { type: "string" },
            umbral: { description: "Numero, o texto cuando el limite viene de cada nivel." },
            severidad: { type: "string", enum: ["bloqueante", "advertencia"] },
            fuente: { type: "string" },
            parametros: { type: "object", additionalProperties: true },
            origen: { type: "string", enum: ["literatura", "instrumento"] },
          },
        },
      },
      banco: { type: "array", items: { type: "object", additionalProperties: true } },
      fundamentosLengua: { type: "array", items: { type: "object", additionalProperties: true } },
    },
  },
};

const CUERPO_VALIDAR = {
  required: true,
  content: contenidoJson(
    {
      type: "object",
      required: ["items"],
      properties: {
        items: { type: "array", minItems: 1, items: ref("Item") },
        banco: { type: "array", items: { type: "string" }, description: "Enunciados ya existentes contra los que se compara `independencia-banco`." },
        catalogo: { ...CUERPO_CATALOGO, description: "Catalogo que se verifica y se usa en lugar del activo." },
      },
    },
    { items: [{ ...ITEM_EJEMPLO, modelo: "generador-x" }], banco: ["Cuando trabajas en equipo, ¿que prefieres hacer primero?"] },
  ),
};

const CUERPO_BANCO = {
  required: true,
  content: contenidoJson(
    {
      type: "object",
      required: ["items"],
      properties: {
        items: { type: "array", minItems: 1, items: ref("ItemBanco") },
        catalogo: { ...CUERPO_CATALOGO, description: "Catalogo que se verifica y se usa en lugar del activo." },
      },
    },
    {
      items: [
        { dimensionDeclarada: "V", opciones: [{ dimension: "V" }, { dimension: "V" }, { dimension: "A" }, { dimension: "K" }] },
        { dimensionDeclarada: "K", opciones: [{ dimension: "K" }, { dimension: "K" }, { dimension: "V" }, { dimension: "A" }] },
      ],
    },
  ),
};

export const ESPECIFICACION_OPENAPI: Objeto = {
  openapi: "3.0.3",
  info: {
    title: "mvi",
    version: "0.1.0",
    description:
      "Motor de validacion de items de cuestionarios VAK en espanol. Cada item se evalua contra nueve reglas de construccion con respaldo bibliografico y una comprobacion de composicion de dimensiones; un endpoint aparte analiza la distribucion posicional de un banco. Los items no tienen respuesta correcta.\n\n" +
      "Para probar los endpoints protegidos, pulsa **Authorize** y pega el valor de `MVI_TOKEN`. Todo error tiene la forma `{ \"error\": { \"codigo\", \"mensaje\", \"detalles\"? } }`.",
  },
  servers: [{ url: "/" }],
  tags: [
    { name: "Servicio", description: "Estado y documentacion, sin autenticacion." },
    { name: "Validacion", description: "Evaluacion de items y bancos." },
    { name: "Catalogo", description: "Descripcion y verificacion del catalogo de calibracion." },
  ],
  paths: {
    "/salud": {
      get: {
        tags: ["Servicio"],
        summary: "Estado del servicio",
        description: "Sin autenticacion, para el monitoreo de la plataforma.",
        security: [],
        responses: {
          "200": {
            description: "Servicio activo.",
            content: contenidoJson(ref("RespuestaSalud"), {
              estado: "ok",
              versionCatalogo: "prueba",
              reglasActivas: { reglas: 9, comprobacionesInstrumento: 1, verificacionesBanco: 1 },
              tiempoActivoSegundos: 1,
            }),
          },
          "500": ERROR_500,
        },
      },
    },
    "/reglas": {
      get: {
        tags: ["Catalogo"],
        summary: "Describe el catalogo activo",
        description: "Reglas, umbrales, niveles, marcadores y fundamentos de la lengua, para auditar cada rechazo.",
        security: SEGURIDAD_BEARER,
        responses: {
          "200": { description: "Catalogo activo.", content: contenidoJson(ref("DescripcionReglas")) },
          "401": ERROR_401,
          "500": ERROR_500,
        },
      },
    },
    "/validar": {
      post: {
        tags: ["Validacion"],
        summary: "Valida un lote de items",
        description:
          "Cada item se evalua contra las nueve reglas y la composicion. `independencia-banco` compara el enunciado con el banco y con los items anteriores del lote, asi que el resultado depende del orden. Los resultados vuelven en el orden de los items.",
        security: SEGURIDAD_BEARER,
        requestBody: CUERPO_VALIDAR,
        responses: {
          "200": {
            description: "Resultado por item y resumen.",
            content: contenidoJson(ref("RespuestaValidar"), {
              resultados: [
                {
                  id: "q1",
                  indice: 0,
                  aprobado: false,
                  violaciones: [
                    {
                      reglaId: "vocabulario-nivel",
                      mensaje: "11 palabra(s) fuera del vocabulario del nivel 6 (tolerancia 2): \"como\", \"prefieres\", \"un\", ...",
                      valorMedido: 11,
                      umbral: 2,
                      severidad: "bloqueante",
                    },
                  ],
                },
              ],
              resumen: {
                total: 1,
                aprobados: 0,
                rechazados: 1,
                porRegla: { "vocabulario-nivel": { bloqueantes: 1, advertencias: 0 }, "longitud-enunciado": { bloqueantes: 0, advertencias: 0 } },
              },
              avisos: [{ ruta: "items[0].modelo", mensaje: "campo desconocido, se ignora" }],
              versionCatalogo: "prueba",
            }),
          },
          ...ERRORES_CUERPO,
          "401": ERROR_401,
          "500": ERROR_500,
        },
      },
    },
    "/catalogo/verificar": {
      post: {
        tags: ["Catalogo"],
        summary: "Verifica un catalogo sin evaluar items",
        description: "Analisis estatico del catalogo enviado en el cuerpo. Siempre responde 200 con `{ valido, hallazgos }`; solo un cuerpo que no es JSON da 400.",
        security: SEGURIDAD_BEARER,
        requestBody: { required: true, content: contenidoJson(CUERPO_CATALOGO) },
        responses: {
          "200": {
            description: "Resultado del analisis.",
            content: contenidoJson(ref("RespuestaCatalogoVerificar"), {
              valido: false,
              hallazgos: [
                {
                  tipo: "regla-inalcanzable",
                  ruta: "reglas[6].umbral",
                  severidad: "error",
                  detalle: "la similitud nunca supera 1; un umbral de 1.5 no puede dispararse",
                },
              ],
            }),
          },
          ...ERRORES_CUERPO,
          "401": ERROR_401,
          "500": ERROR_500,
        },
      },
    },
    "/banco/verificar": {
      post: {
        tags: ["Validacion"],
        summary: "Analiza la distribucion posicional de un banco",
        description:
          "Matriz de conteos y proporciones por posicion, alertas (proporcion mayor que el umbral) y valor esperado bajo orden aleatorio. Los items con otro numero de opciones que el del catalogo se excluyen y se reportan en `excluidos`.",
        security: SEGURIDAD_BEARER,
        requestBody: CUERPO_BANCO,
        responses: {
          "200": {
            description: "Distribucion posicional.",
            content: contenidoJson(ref("RespuestaBancoVerificar"), {
              total: 12,
              analizados: 12,
              excluidos: [],
              suficiente: true,
              minimoItems: 10,
              umbral: 0.5,
              declaraciones: { V: 0.3333, A: 0.3333, K: 0.3333 },
              esperado: { V: 0.3333, A: 0.3333, K: 0.3333 },
              referencia: 0.3333,
              matriz: [{ posicion: 4, V: { conteo: 0, proporcion: 0 }, A: { conteo: 0, proporcion: 0 }, K: { conteo: 12, proporcion: 1 } }],
              alertas: [{ dimension: "K", posicion: 4, proporcion: 1, esperado: 0.3333, umbral: 0.5, severidad: "advertencia" }],
              mensaje: "1 alerta(s) de distribucion posicional sobre 12 items",
              avisos: [],
              versionCatalogo: "prueba",
            }),
          },
          ...ERRORES_CUERPO,
          "401": ERROR_401,
          "500": ERROR_500,
        },
      },
    },
    "/openapi.json": {
      get: {
        tags: ["Servicio"],
        summary: "Especificacion OpenAPI",
        description: "Este documento. Sin autenticacion.",
        security: [],
        responses: {
          "200": { description: "Documento OpenAPI 3.", content: contenidoJson({ type: "object", additionalProperties: true }) },
          "500": ERROR_500,
        },
      },
    },
    "/docs": {
      get: {
        tags: ["Servicio"],
        summary: "Interfaz Swagger UI",
        description: "Pagina HTML que muestra esta especificacion. Sin autenticacion; el navegador carga Swagger UI desde cdn.jsdelivr.net.",
        security: [],
        responses: {
          "200": { description: "Pagina HTML.", content: { "text/html": { schema: { type: "string" } } } },
          "500": ERROR_500,
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", description: "Valor de `MVI_TOKEN`." },
    },
    schemas: ESQUEMAS,
  },
};
