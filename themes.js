'use strict';

/*
  Thèmes de l'appli : d'autres couleurs pour tout l'écran (fond, cartes, boutons, anneaux).
  L'or reste celui des récompenses. Les objets (nom, rareté, prix) sont dans chests.js (kind 'theme').
  Tous les thèmes sont sombres et vérifiés pour la lisibilité (tests/themes.test.js).
*/

const THEMES = {
  // Colorés
  theme_cerise: { bg: '#1a0d12', surface: '#26121a', surface2: '#3a1a26', line: '#552436', text: '#fbeff3', muted: '#d6a9b7', accent: '#d42a50', accentText: '#ffffff', ring: '#ff7a98' },
  theme_menthe: { bg: '#0b1a16', surface: '#11241f', surface2: '#18342c', line: '#22473d', text: '#eefbf6', muted: '#a3cdbf', accent: '#12805a', accentText: '#ffffff', ring: '#5be0a8' },
  theme_ocean: { bg: '#08142a', surface: '#0e1d3a', surface2: '#162a52', line: '#213a6b', text: '#eef4ff', muted: '#a6bbdc', accent: '#2f6fd6', accentText: '#ffffff', ring: '#6fb1ff' },
  theme_ardoise: { bg: '#121417', surface: '#1b1e23', surface2: '#262a31', line: '#343a44', text: '#f1f3f6', muted: '#aab2bf', accent: '#3f6fd0', accentText: '#ffffff', ring: '#9bb7f0' },
  // Saisonniers
  theme_automne: { bg: '#170f0a', surface: '#231711', surface2: '#33221a', line: '#4a3022', text: '#fbf1ea', muted: '#d3b8a4', accent: '#b8521a', accentText: '#ffffff', ring: '#f2a65a' },
  theme_hiver: { bg: '#0c1624', surface: '#132034', surface2: '#1c2e4a', line: '#2a4166', text: '#f0f6ff', muted: '#adc0da', accent: '#2a72c9', accentText: '#ffffff', ring: '#bfe6ff' },
  theme_printemps: { bg: '#160f1a', surface: '#221628', surface2: '#30203a', line: '#463054', text: '#fcf0f7', muted: '#d2b3cf', accent: '#c13d7e', accentText: '#ffffff', ring: '#ffa3cf' },
  // Spéciaux
  theme_minuit: { bg: '#000000', surface: '#0c0c10', surface2: '#17171f', line: '#26262f', text: '#f4f4f8', muted: '#a9a9bb', accent: '#6f4ef2', accentText: '#ffffff', ring: '#b9a6ff' },
  theme_neon: { bg: '#0d0518', surface: '#170a2a', surface2: '#241040', line: '#3a1a63', text: '#f6efff', muted: '#bba6d8', accent: '#d61c78', accentText: '#ffffff', ring: '#3df5ff' },
  theme_or: { bg: '#0e0c08', surface: '#1a160e', surface2: '#282114', line: '#3d321c', text: '#fbf6ea', muted: '#cdbf9c', accent: '#d8a93c', accentText: '#1a1208', ring: '#f0c46c' },
};

const THEME_VARS = { bg: ['--bg', '--ink'], surface: ['--surface'], surface2: ['--surface-2'], line: ['--line'], text: ['--text'], muted: ['--muted'], accent: ['--accent'], accentText: ['--accent-text'], ring: ['--ring', '--blue'] };
const ALL_THEME_VARS = [...Object.values(THEME_VARS).flat(), '--accent-press'];

// Variables CSS d'un thème ({} pour le thème classique ou inconnu).
function themeVars(id) {
  const t = THEMES[id];
  if (!t) return {};
  const out = {};
  for (const [k, names] of Object.entries(THEME_VARS)) for (const n of names) out[n] = t[k];
  out['--accent-press'] = `color-mix(in srgb, ${t.accent} 84%, #000)`;
  return out;
}

// Applique le thème à toute l'appli (et à la barre du navigateur).
function applyTheme(id) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const n of ALL_THEME_VARS) root.style.removeProperty(n);
  const vars = themeVars(id);
  for (const [n, v] of Object.entries(vars)) root.style.setProperty(n, v);
  if (THEMES[id]) root.dataset.theme = id;
  else delete root.dataset.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEMES[id] ? THEMES[id].bg : '#0f1022');
}

// Aperçu dans la boutique : un mini écran aux couleurs du thème.
function themeSwatch(id, label = '') {
  const t = THEMES[id];
  if (!t) return '';
  return `<div class="theme-swatch" role="img" aria-label="${label}" style="background:${t.bg}">`
    + `<span class="theme-sw-card" style="background:${t.surface};border-color:${t.line}"><span class="theme-sw-ring" style="border-color:${t.ring}"></span>`
    + `<span class="theme-sw-lines"><span style="background:${t.text}"></span><span style="background:${t.muted}"></span></span></span>`
    + `<span class="theme-sw-btn" style="background:${t.accent};color:${t.accentText}">Go</span></div>`;
}

if (typeof document !== 'undefined' && typeof loadChests === 'function') applyTheme(loadChests().theme);
