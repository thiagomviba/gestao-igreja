/* Guarda os ficheiros da app para ela abrir sem internet. Não toca nos dados. */
const VERSAO = '5a5468accb73';
const FICHEIROS = [
  "./",
  "css/estilo.css",
  "fontes/atkinson-400.woff2",
  "fontes/atkinson-700.woff2",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "index.html",
  "js/app.js",
  "js/dados/base.js",
  "js/dados/pasta_backup.js",
  "js/dados/repositorio_igreja.js",
  "js/dados/trabalhador.js",
  "js/modulos/acesso.js",
  "js/modulos/backup.js",
  "js/modulos/backup_servico.js",
  "js/modulos/configuracoes.js",
  "js/modulos/inicio.js",
  "js/nucleo/datas.js",
  "js/nucleo/dom.js",
  "lib/sqlite3mc/sqlite3.js",
  "lib/sqlite3mc/sqlite3.wasm",
  "manifest.webmanifest",
  "sql/base_v1.sql",
  "sql/local_v1.sql"
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(`app-${VERSAO}`).then((c) => c.addAll(
    FICHEIROS.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (nome.startsWith('app-') && nome !== `app-${VERSAO}`) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (ev) => { if (ev.data === 'ativar') self.skipWaiting(); });

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET' || new URL(ev.request.url).origin !== location.origin) return;
  ev.respondWith((async () => {
    const guardados = await caches.open(`app-${VERSAO}`);
    const resposta = await guardados.match(ev.request, { ignoreSearch: true });
    return resposta ?? fetch(ev.request);
  })());
});
