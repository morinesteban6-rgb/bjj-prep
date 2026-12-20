'use strict';

/*
  Bannières de profil : des décors dessinés (SVG 320 × 120) derrière le personnage, dans le Profil et la
  fiche vue par les amis. Les objets eux-mêmes (nom, rareté, prix) sont dans chests.js (kind 'banner').
*/

let bannerUid = 0;

// Petits points placés « au hasard » mais toujours au même endroit (étoiles, pétales, flocons, confettis).
function bannerDots(seed, n, fn) {
  const rand = seededRandom('banniere#' + seed);
  return Array.from({ length: n }, () => fn(rand() * 320, rand() * 120, rand())).join('');
}

const BANNER_ART = {
  ban_aube: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".55" stop-color="#ffc178"/><stop offset="1" stop-color="#ffe3b0"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/><circle cx="230" cy="70" r="26" fill="#fff4d6"/>`
    + '<path d="M0 82h320v38H0z" fill="#3f7d5a"/><path d="M0 82h320" stroke="#2c5c41" stroke-width="2"/>'
    + [40, 100, 160, 220, 280].map((x) => `<path d="M${x} 82 ${x - 30 + (x - 160) * 0.6} 120" stroke="#2c5c41" stroke-width="2"/>`).join('')
    + '<path d="M0 98h320" stroke="#2c5c41" stroke-width="2"/>',
  ban_nuit: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1238"/><stop offset="1" stop-color="#2b2a6e"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + bannerDots('nuit', 40, (x, y, r) => `<circle cx="${x.toFixed(1)}" cy="${(y * 0.6).toFixed(1)}" r="${(0.6 + r).toFixed(1)}" fill="#fff" opacity="${(0.4 + r * 0.6).toFixed(2)}"/>`)
    + '<circle cx="260" cy="30" r="14" fill="#f6f0c4"/><circle cx="266" cy="26" r="12" fill="#1a1f52"/>'
    + '<path d="M70 120V86h120v34z" fill="#141433"/><path d="M50 88 130 62l80 26z" fill="#1d1d45" stroke="#0a0a22" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M60 74 130 52l70 22" fill="none" stroke="#0a0a22" stroke-width="3"/><rect x="118" y="96" width="24" height="24" fill="#ffcf6b" opacity=".85"/>'
    + '<path d="M0 112h320v8H0z" fill="#0a0a22"/>',
  ban_vagues: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeaff"/><stop offset="1" stop-color="#8fc7f0"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + [[60, '#2f6fd6'], [80, '#1f4fa8'], [100, '#123a80']].map(([y, c], k) => `<path d="M0 ${y} ${Array.from({ length: 9 }, (_, i) => `Q${i * 40 + 20} ${y - 18 + k * 4} ${i * 40 + 40} ${y}`).join(' ')} V120H0z" fill="${c}" stroke="#0b2456" stroke-width="2"/>`).join('')
    + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 40 + 12} 58q8-10 16-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`).join(''),
  ban_cerisiers: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6f0"/><stop offset="1" stop-color="#ffc7dc"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + '<path d="M320 18C250 30 220 50 170 46M250 32c-10 14-30 22-48 22M300 22c-6 20-2 34-14 50" fill="none" stroke="#5a3a3a" stroke-width="5" stroke-linecap="round"/>'
    + bannerDots('cerisier-fleurs', 26, (x, y) => `<circle cx="${(160 + x / 2).toFixed(1)}" cy="${(14 + y / 2.4).toFixed(1)}" r="6" fill="#ff8fb8" stroke="#e0638f" stroke-width="1.5"/>`)
    + bannerDots('cerisier-petales', 24, (x, y, r) => `<ellipse cx="${(x * 0.8).toFixed(1)}" cy="${y.toFixed(1)}" rx="3.5" ry="2" fill="#ff9cc2" transform="rotate(${Math.round(r * 180)} ${(x * 0.8).toFixed(1)} ${y.toFixed(1)})"/>`),
  ban_montagne: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a48f5"/><stop offset=".6" stop-color="#ff7aa8"/><stop offset="1" stop-color="#ffc178"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/><circle cx="160" cy="84" r="30" fill="#ffe7a8" opacity=".9"/>`
    + '<path d="M0 120 70 52l40 34 50-58 60 62 40-30 60 60z" fill="#3b2a7a" stroke="#1d1442" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M146 44l14-16 14 16-8-2-6 6-6-6z" fill="#fff"/>'
    + '<path d="M0 120 60 92l50 18 60-26 70 24 80-16v28z" fill="#24184f"/>',
  ban_hiver: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2f66"/><stop offset="1" stop-color="#5a7fc4"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + '<path d="M0 96Q80 70 170 92T320 86V120H0z" fill="#eef5ff"/><path d="M0 108Q120 92 220 108T320 104V120H0z" fill="#d6e6ff"/>'
    + [[40, 90], [62, 96], [250, 84], [276, 92]].map(([x, y]) => `<path d="M${x} ${y - 30}l12 20h-6l10 14H${x - 16}l10-14h-6z" fill="#1f4d3a" stroke="#123326" stroke-width="2" stroke-linejoin="round"/>`).join('')
    + bannerDots('hiver', 34, (x, y, r) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1 + r * 1.6).toFixed(1)}" fill="#fff" opacity=".9"/>`),
  ban_neon: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140a33"/><stop offset="1" stop-color="#3a1060"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/><circle cx="160" cy="120" r="70" fill="#ff4fa3" opacity=".25"/>`
    + [[0, 60, 46], [40, 40, 34], [80, 70, 38], [122, 30, 30], [156, 64, 42], [202, 44, 36], [242, 76, 40], [286, 52, 34]].map(([x, top, w], k) => `<rect x="${x}" y="${top}" width="${w}" height="${120 - top}" fill="#1c0f3f" stroke="${k % 2 ? '#3df5ff' : '#ff4fa3'}" stroke-width="2"/>`
      + Array.from({ length: Math.floor((110 - top) / 14) }, (_, j) => `<rect x="${x + 7}" y="${top + 8 + j * 14}" width="${w - 14}" height="4" fill="${(j + k) % 3 ? '#ffe14d' : '#3df5ff'}" opacity=".7"/>`).join('')).join(''),
  ban_orage: (u) => `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20223a"/><stop offset="1" stop-color="#4b4f73"/></linearGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + '<path d="M0 34q30-26 60-6 20-22 50-4 30-20 60 2 30-18 60 4 30-14 50 0 30-8 40 4V0H0z" fill="#121426"/>'
    + '<path d="M96 30 80 66h16l-10 40 34-50h-18l12-26z" fill="#ffe14d" stroke="#fff6a8" stroke-width="2" stroke-linejoin="round"/>'
    + '<path d="M236 36l-12 26h12l-8 30 26-38h-14l10-18z" fill="#9d86ff" stroke="#e1d8ff" stroke-width="2" stroke-linejoin="round"/>'
    + bannerDots('orage', 30, (x, y) => `<path d="M${x.toFixed(1)} ${(40 + y / 1.6).toFixed(1)}l-4 9" stroke="#9fb4ff" stroke-width="1.6" opacity=".6"/>`),
  ban_podium: (u) => `<defs><radialGradient id="sky${u}" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".5" stop-color="#f0c46c"/><stop offset="1" stop-color="#8a5a12"/></radialGradient></defs>`
    + `<rect width="320" height="120" fill="url(#sky${u})"/>`
    + Array.from({ length: 12 }, (_, i) => { const a = Math.PI * (i / 11); return `<path d="M160 120 ${(160 + Math.cos(a) * 260).toFixed(0)} ${(120 - Math.sin(a) * 260).toFixed(0)}" stroke="#fff6d6" stroke-width="10" opacity=".22"/>`; }).join('')
    + '<path d="M118 86h84v34h-84zM70 98h48v22H70zM202 104h48v16h-48z" fill="#2b2550" stroke="#140f2e" stroke-width="3"/>'
    + '<text x="160" y="110" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="18" fill="#f0c46c">1</text>'
    + bannerDots('podium', 36, (x, y, r) => `<rect x="${x.toFixed(1)}" y="${(y * 0.7).toFixed(1)}" width="5" height="3" fill="${['#ff4fa3', '#3df5ff', '#6a48f5', '#fff'][Math.floor(r * 4)]}" transform="rotate(${Math.round(r * 360)} ${x.toFixed(1)} ${(y * 0.7).toFixed(1)})"/>`),
};

// Le SVG d'une bannière, ou '' si l'identifiant est inconnu.
function bannerSvg(id, label = '') {
  const art = BANNER_ART[id];
  if (!art) return '';
  const u = 'b' + (bannerUid++);
  return `<svg class="banner-svg" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${art(u)}</svg>`;
}
