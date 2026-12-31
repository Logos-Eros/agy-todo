import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

async function build() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  // 1. Bundle MCP server as a self-contained ESM file (Node built-ins stay external).
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'mcp-server.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    outfile: path.join(distDir, 'mcp-server.mjs'),
    banner: {
      js: `import { createRequire as __agyCreateRequire } from 'node:module';\nconst require = __agyCreateRequire(import.meta.url);\n`,
    },
    logLevel: 'info',
  });

  // 2. Bundle UI script in memory and inline CSS + JS into a single CSP-safe HTML file.
  const uiResult = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'ui', 'app.ts')],
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'esm',
    minify: true,
    write: false,
    logLevel: 'info',
  });

  const bundledJs = uiResult.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'styles.css'), 'utf8');
  const template = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'template.html'), 'utf8');

  const finalHtml = template
    .replace('/*__INLINE_CSS__*/', () => css)
    .replace('/*__INLINE_JS__*/', () => bundledJs);

  const htmlOut = path.join(distDir, 'app.html');
  fs.writeFileSync(htmlOut, finalHtml, 'utf8');

  const serverSizeKb = (fs.statSync(path.join(distDir, 'mcp-server.mjs')).size / 1024).toFixed(1);
  const htmlSizeKb = (fs.statSync(htmlOut).size / 1024).toFixed(1);
  console.log(`[build] dist/mcp-server.mjs (${serverSizeKb} KB), dist/app.html (${htmlSizeKb} KB)`);
}

build().catch((err) => {
  console.error('[build] Failed:', err);
  process.exit(1);
});
