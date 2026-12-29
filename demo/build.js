'use strict';
// Buduje statyczne demo do katalogu dist/ (GitHub Pages).  Uruchom: npm run build:demo
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const shim = (name) => path.join(__dirname, 'shims', name + '.js');
const SHIMS = {
  express: 'express', 'node:sqlite': 'sqlite', fs: 'fs', path: 'path', crypto: 'crypto', jsonwebtoken: 'jsonwebtoken',
  pg: 'unavailable', nodemailer: 'unavailable',
};

// Zmiany w plikach interfejsu. Brak dopasowania przerywa budowanie, żeby demo nie zepsuło się po cichu.
const EDITS = {
  'app.js': [["'serviceWorker' in navigator && window.isSecureContext", 'false'], ['src="/icon.svg"', 'src="icon.svg"']],
  'actions.js': [['<img src="${url}"', '<img data-src="${url}"']],
  'views/assets.js': [['src="/api/', 'data-src="/api/']],
};
function edit(text, pairs, file) {
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error(`demo/build.js: nie znaleziono w ${file}: ${from}`);
    text = text.replaceAll(from, to);
  }
  return text;
}

const plugin = {
  name: 'demo',
  setup(build) {
    build.onResolve({ filter: /^[a-z:]+$/ }, (args) => {
      if (Object.hasOwn(SHIMS, args.path) && !args.importer.includes('node_modules')) return { path: shim(SHIMS[args.path]) };
    });
    build.onLoad({ filter: /public[\\/]js[\\/].*\.js$/ }, (args) => {
      const file = path.relative(path.join(root, 'public/js'), args.path).replace(/\\/g, '/');
      return { contents: edit(fs.readFileSync(args.path, 'utf8'), EDITS[file] || [], file), loader: 'js' };
    });
  },
};

const options = {
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  define: { __dirname: '"/server"' },
  inject: [shim('globals')],
  external: ['fs', 'path', 'crypto', 'node:*'], // odwołania sql.js używane tylko w Node.js
  plugins: [plugin],
};

async function build(out = path.join(root, 'dist')) {
  fs.rmSync(out, { recursive: true, force: true });
  await esbuild.build({ ...options, entryPoints: [path.join(__dirname, 'main.js')], outdir: path.join(out, 'js'), splitting: true });
  const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(out, to));
  copy('public/css/app.css', 'css/app.css');
  copy('demo/demo.css', 'css/demo.css');
  copy('public/icon.svg', 'icon.svg');
  copy('public/js/theme.js', 'js/theme.js');
  copy('node_modules/sql.js/dist/sql-wasm.wasm', 'sql-wasm.wasm');
  const html = edit(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').replace(/\r\n/g, '\n'), [
    ['  <link rel="manifest" href="/manifest.webmanifest">\n', ''],
    ['  <script src="/js/print.js" defer></script>\n', ''],
    ['<title>Invento</title>', `<title>Invento - demo</title>
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'">`],
    ['<link rel="stylesheet" href="/css/app.css">', '<link rel="stylesheet" href="css/app.css">\n  <link rel="stylesheet" href="css/demo.css">'],
    ['<div id="root"></div>', `<div id="demo-bar"><span><b>Demo</b> z fikcyjnymi danymi. Zmiany znikają po odświeżeniu strony.</span>
    <label>Rola:<select aria-label="Rola"></select></label><a href="https://github.com/kkamilll/Inventory">Kod na GitHubie</a></div>
  <div id="root"><div class="demo-loading">Uruchamianie demo…</div></div>`],
    ['src="/js/app.js"', 'src="js/main.js"'],
    ['href="/', 'href="'],
    ['src="/', 'src="'],
  ], 'index.html');
  fs.writeFileSync(path.join(out, 'index.html'), html);
}

module.exports = { options, build };
if (require.main === module) build().then(() => console.log('Demo gotowe w katalogu dist/'));
