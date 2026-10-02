import { createHash } from "node:crypto";
import type { Ruta } from "../enrutador.js";

// Version exacta de swagger-ui-dist que carga el navegador desde el CDN. Subirla
// es un cambio de codigo revisable; no se usa "latest" ni un rango.
export const VERSION_SWAGGER_UI = "5.33.1";

const CDN = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${VERSION_SWAGGER_UI}`;

const SCRIPT_INICIO = `
      window.ui = SwaggerUIBundle({
        url: "/openapi.json",
        dom_id: "#swagger-ui",
        persistAuthorization: true,
      });
    `;

const HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>mvi - documentacion de la API</title>
    <link rel="stylesheet" href="${CDN}/swagger-ui.css">
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${CDN}/swagger-ui-bundle.js"></script>
    <script>${SCRIPT_INICIO}</script>
  </body>
</html>
`;

// El script de inicio es en linea y se autoriza por hash en lugar de
// 'unsafe-inline'; los estilos si necesitan 'unsafe-inline' porque Swagger UI
// los inserta desde JavaScript. Ver ADR-0024.
const HASH_SCRIPT = createHash("sha256").update(SCRIPT_INICIO).digest("base64");

const POLITICA_CSP = [
  "default-src 'none'",
  `script-src 'self' https://cdn.jsdelivr.net 'sha256-${HASH_SCRIPT}'`,
  "style-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'",
  "img-src 'self' data: https://cdn.jsdelivr.net",
  "font-src 'self' data: https://cdn.jsdelivr.net",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export function rutaDocs(): Ruta {
  return {
    metodo: "GET",
    ruta: "/docs",
    autenticada: false,
    manejador: () => ({
      estado: 200,
      texto: HTML,
      tipoContenido: "text/html; charset=utf-8",
      cabeceras: { "Content-Security-Policy": POLITICA_CSP },
    }),
  };
}
