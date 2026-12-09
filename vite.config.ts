import { defineConfig, type Plugin } from 'vite';

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com https://drive.google.com https://www.googleapis.com",
  "media-src 'self' blob: https://www.googleapis.com https://drive.google.com https://*.googleusercontent.com",
  "connect-src 'self' https://www.googleapis.com https://*.googleapis.com https://accounts.google.com https://oauth2.googleapis.com",
  'frame-src https://accounts.google.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function securityHeadersPlugin(): Plugin {
  return {
    name: 'inject-prod-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [securityHeadersPlugin()],
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    sourcemap: false,
  },
  server: { port: 5173, strictPort: true },
});
