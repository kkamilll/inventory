// Start demo: uruchamia serwer w przeglądarce, kieruje do niego zapytania /api i wczytuje zwykły interfejs.
import { start, handle } from './backend.js';

const ACCOUNTS = [
  ['admin@firma.pl', 'admin123', 'Administrator'], ['it@firma.pl', 'it123456', 'Kierownik / IT'], ['ksiegowosc@firma.pl', 'ksieg123', 'Księgowość'],
  ['spis@firma.pl', 'spis1234', 'Inwentaryzator'], ['podglad@firma.pl', 'podglad1', 'Podgląd'],
];
const isApi = (url) => typeof url === 'string' && url.startsWith('/api/');
const nativeFetch = window.fetch.bind(window);
const nativeOpen = window.open.bind(window);

window.fetch = async (url, opts = {}) => {
  if (!isApi(url)) return nativeFetch(url, opts);
  const body = opts.body instanceof Blob ? new Uint8Array(await opts.body.arrayBuffer()) : opts.body;
  const res = await handle(opts.method || 'GET', url, { headers: opts.headers, body });
  return new Response(res.body, { status: res.status, headers: res.headers });
};

const blobUrl = (res) => URL.createObjectURL(new Blob([res.body], { type: res.headers['content-type'] }));

// Wydruki (etykiety, protokoły, arkusze) otwierają się w nowym oknie.
function showPrint(win, url, html) {
  win.document.open();
  win.document.write(html.replace(/<script[^>]*><\/script>/g, ''));
  win.document.close();
  win.document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-print]')) win.print();
    const link = e.target.closest('a[href^="?"]');
    if (!link) return;
    e.preventDefault();
    const next = url.split('?')[0] + link.getAttribute('href');
    showPrint(win, next, (await handle('GET', next)).body);
  });
}

async function openApi(url) {
  const win = nativeOpen('', '_blank'); // od razu, bo później przeglądarka uzna to za wyskakujące okno
  const res = await handle('GET', url);
  const type = res.headers['content-type'] || '';
  if (/^attachment/.test(res.headers['content-disposition'] || '')) { win?.close(); return save(res); }
  if (!win) return;
  if (type.startsWith('text/html')) showPrint(win, url, res.body);
  else win.location = blobUrl(res);
}

function save(res) {
  const name = /filename\*?=(?:UTF-8'')?"?([^"]+)/.exec(res.headers['content-disposition'] || '')?.[1] || 'plik';
  const a = Object.assign(document.createElement('a'), { href: blobUrl(res), download: decodeURIComponent(name) });
  a.click();
}

window.open = (url, ...rest) => (isApi(url) ? void openApi(url) : nativeOpen(url, ...rest));
document.addEventListener('click', async (e) => {
  const link = e.target.closest?.('a[href^="/api/"]');
  if (!link) return;
  e.preventDefault();
  const url = link.getAttribute('href');
  if (link.target === '_blank') openApi(url);
  else save(await handle('GET', url));
});

// Obrazy z API: demo/build.js zamienia w nich src na data-src.
new MutationObserver(() => {
  for (const img of document.querySelectorAll('img[data-src]')) {
    const url = img.dataset.src;
    img.removeAttribute('data-src');
    handle('GET', url).then((res) => { img.src = blobUrl(res); });
  }
}).observe(document.documentElement, { childList: true, subtree: true });

function drawBar(current) {
  const bar = document.getElementById('demo-bar');
  bar.querySelector('select').append(...ACCOUNTS.map(([email, , label]) => new Option(label, email, false, email === current)));
  bar.querySelector('select').onchange = (e) => {
    sessionStorage.setItem('demo-account', e.target.value);
    location.hash = '';
    location.reload();
  };
}

(async () => {
  const root = document.getElementById('root');
  try {
    const wasm = await nativeFetch('sql-wasm.wasm');
    if (!wasm.ok) throw new Error('nie wczytano bazy danych');
    await start(await wasm.arrayBuffer());
    const [email, password] = ACCOUNTS.find(([a]) => a === sessionStorage.getItem('demo-account')) || ACCOUNTS[0];
    await handle('POST', '/api/auth/login', { headers: { 'X-Requested-With': 'inventory' }, body: JSON.stringify({ email, password }) });
    drawBar(email);
    await import('../public/js/app.js');
  } catch (e) {
    console.error(e);
    root.textContent = `Nie udało się uruchomić demo: ${e.message}`;
  }
})();
