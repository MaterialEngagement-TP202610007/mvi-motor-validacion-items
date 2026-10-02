# ADR-0024: Documentacion OpenAPI y Swagger UI en el mismo servicio

Estado: aceptada.

## Contexto

El contrato de la API vivia solo en la prosa del README, lo que dificulta que quien integra el servicio (el backend de MathE) lo explore y lo pruebe. Se quiere una especificacion legible por maquinas y una interfaz interactiva, sin romper la restriccion de cero dependencias de produccion ni la tabla de enrutado de [ADR-0015](0015-enrutado-y-orden-de-peticion.md).

## Decision

- `GET /openapi.json` devuelve una especificacion OpenAPI 3.0.3 escrita a mano como constante de TypeScript (`src/http/rutas/especificacion.ts`); no se lee ni se parsea JSON en `src/`. El servidor es relativo (`/`), por lo que funciona en cualquier puerto y en Render.
- `GET /docs` devuelve una pagina HTML que monta Swagger UI contra `/openapi.json`, con `persistAuthorization: true` para que el token Bearer sobreviva a las recargas.
- Ambas rutas estan en el mismo puerto y son publicas (`autenticada: false`): la especificacion no contiene secretos y los endpoints protegidos siguen exigiendo el token cuando se invocan desde la interfaz. El orden de la peticion (ruta, autenticacion, cuerpo) no cambia.
- Los assets de Swagger UI se cargan en el navegador desde `cdn.jsdelivr.net` con la version exacta `swagger-ui-dist@5.33.1` (constante `VERSION_SWAGGER_UI`); subirla es un cambio de codigo revisable.
- La tabla de rutas se construye en un solo lugar (`crearRutas`). Una prueba comprueba que cada metodo y ruta registrados aparece en `paths`, que no hay operaciones sin ruta registrada y que una operacion exige `bearer` si y solo si su ruta es `autenticada`. Otra prueba compara `info.version` con la de `package.json`.
- El modelo de respuesta de las rutas admite, ademas de JSON, un texto con su tipo de contenido y cabeceras propias (`RespuestaTexto`). Las cabeceras comunes (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Id-Peticion`) se envian en todos los casos.
- `/docs` envia `Content-Security-Policy` con `default-src 'none'`; scripts solo de `'self'`, el CDN y el hash sha256 del script de inicio (calculado en codigo con `node:crypto`, cuya declaracion minima se agrega a `tipos/node.d.ts`); estilos de `'self'`, el CDN y `'unsafe-inline'`; `connect-src 'self'`; `frame-ancestors 'none'`. Los estilos necesitan `'unsafe-inline'` porque Swagger UI los inserta desde JavaScript; los scripts no.

## Alternativas descartadas

- Paquete `swagger-ui-dist` o `swagger-ui-express` desde npm: viola la regla de cero dependencias de produccion (`test/proyecto.test.ts`).
- Copiar los assets de Swagger UI al repositorio (vendoring): aumenta el repositorio con cientos de KB minificados y obliga a mantenerlos; se prefiere la version fijada en el CDN.
- Generar la especificacion desde el codigo: exigiria un modelo de esquemas que el proyecto no tiene; la prueba de deriva da la misma garantia sobre rutas y seguridad con una especificacion explicita.
- `'unsafe-inline'` en `script-src` o un nonce por peticion: el hash fijo permite una pagina estatica y una politica estricta.
- Un segundo puerto o proceso para la documentacion: complica el despliegue en Render, que expone un solo `PORT`.
- Proteger `/docs` y `/openapi.json` con token: impediria abrirlos en un navegador sin herramientas y no protege nada sensible.

## Consecuencias

- `/docs` necesita que el navegador tenga acceso a internet (al CDN); `/openapi.json` funciona sin conexion.
- La especificacion se mantiene a mano: un cambio de contrato exige actualizarla. La prueba de deriva detecta rutas y seguridad desalineadas, no diferencias en los esquemas de cuerpo.
- Una ruta nueva debe registrarse en `crearRutas` y documentarse, o la prueba falla.
