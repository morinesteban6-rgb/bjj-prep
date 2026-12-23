// Garde une copie de l'appli dans le téléphone pour qu'elle marche sans internet.
// À chaque nouvelle version de l'appli, changer CACHE pour forcer la mise à jour.
const CACHE = 'bjj-prep-v0.145.1';

// Les planches du perso 3D ne changent presque jamais : gardées à part, elles survivent aux mises à jour.
// Changer ce nom seulement si on refait les images (tools/blender).
const CACHE_3D = 'bjj-prep-3d-1';

const FILES = [
  './',
  'index.html',
  'cgv.html',
  'confidentialite.html',
  'styles.css',
  'i18n-en.js',
  'i18n.js',
  'icons.js',
  'fonts/barlow-latin-400.woff2',
  'fonts/barlow-latin-600.woff2',
  'fonts/barlow-condensed-latin-700.woff2',
  'fonts/barlow-condensed-latin-800.woff2',
  'settings.js',
  'exercises.js',
  'generator.js',
  'weight.js',
  'summary.js',
  'exnotes.js',
  'mat.js',
  'expicker.js',
  'templates.js',
  'ranks.js',
  'strength.js',
  'plates.js',
  'rewards.js',
  'streak.js',
  'chests.js',
  'banners.js',
  'frames.js',
  'themes.js',
  'hold.js',
  'tabpill.js',
  'motion.js',
  'daywatch.js',
  'cards.js',
  'recap.js',
  'ring.js',
  'profile.js',
  'belt.js',
  'foods.js',
  'nutrition.js',
  'nutrients.js',
  'nutritips.js',
  'scan.js',
  'data/ciqual.json',
  'data/ciqual-en.json',
  'figure.js',
  'perso3d-data.js',
  'perso3d.js',
  'exinfo.js',
  'mascot.js',
  'workout.js',
  'rounds.js',
  'history.js',
  'share.js',
  'backup.js',
  'install.js',
  'account.js',
  'social.js',
  'pay.js',
  'premium.js',
  'preview.js',
  'onboard.js',
  'app.js',
  'native.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== CACHE_3D).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord (pour avoir la dernière version), copie locale si pas de connexion.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Le serveur des comptes (Supabase) n'est jamais mis en cache : toujours la donnée du moment.
  if (new URL(event.request.url).origin !== self.location.origin) return;
  const { pathname } = new URL(event.request.url);
  if (/\/assets\/(perso3d|mascotte)\//.test(pathname)) {
    // Rangées sous leur adresse simple (sans « ?essai= »). Téléphone plein : on affiche quand même, sans garder.
    const get = async () => {
      const c = await caches.open(CACHE_3D).catch(() => null);
      const kept = c && await c.match(pathname).catch(() => null);
      if (kept) return kept;
      const res = await fetch(event.request);
      if (res.ok && c) c.put(pathname, res.clone()).catch(() => {});
      return res;
    };
    event.respondWith(get());
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })
        .then((r) => r || caches.match('index.html'))),
  );
});
