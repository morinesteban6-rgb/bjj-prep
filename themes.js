'use strict';

/*
  Thèmes de l'appli : d'autres couleurs pour tout l'écran (fond, cartes, boutons, anneaux).
  L'or reste celui des récompenses. Les objets (nom, rareté, prix) sont dans chests.js (kind 'theme').
  Tous les thèmes sont sombres et vérifiés pour la lisibilité (tests/themes.test.js).
*/

const THEMES = {
  // Colorés
  theme_cerise: { bg: '#1a0d12', surface: '#26121a', surface2: '#3a1a26', line: '#552436', text: '#fbeff3', muted: '#dfbcc7', accent: '#d42a50', accentText: '#ffffff', ring: '#ff7a98', w0: '#3b121d', w1: '#d42a50', w2: '#75172c' },
  theme_menthe: { bg: '#0b1a16', surface: '#11241f', surface2: '#18342c', line: '#22473d', text: '#eefbf6', muted: '#b1d5c9', accent: '#12805a', accentText: '#ffffff', ring: '#5be0a8', w0: '#0c2c22', w1: '#117855', w2: '#0a4632' },
  theme_ocean: { bg: '#08142a', surface: '#0e1d3a', surface2: '#162a52', line: '#213a6b', text: '#eef4ff', muted: '#c0cee6', accent: '#2f6fd6', accentText: '#ffffff', ring: '#6fb1ff', w0: '#0f2449', w1: '#2c68c9', w2: '#1a3d76' },
  theme_ardoise: { bg: '#121417', surface: '#1b1e23', surface2: '#262a31', line: '#343a44', text: '#f1f3f6', muted: '#cbd0d8', accent: '#3f6fd0', accentText: '#ffffff', ring: '#9bb7f0', w0: '#1a2438', w1: '#3762b8', w2: '#233d72' },
  // Saisonniers
  theme_automne: { bg: '#170f0a', surface: '#231711', surface2: '#33221a', line: '#4a3022', text: '#fbf1ea', muted: '#dac3b2', accent: '#b8521a', accentText: '#ffffff', ring: '#f2a65a', w0: '#341b0d', w1: '#ad4d18', w2: '#652d0e' },
  theme_hiver: { bg: '#0c1624', surface: '#132034', surface2: '#1c2e4a', line: '#2a4166', text: '#f0f6ff', muted: '#c0cee2', accent: '#2a72c9', accentText: '#ffffff', ring: '#bfe6ff', w0: '#112742', w1: '#276bbd', w2: '#173f6f' },
  theme_printemps: { bg: '#160f1a', surface: '#221628', surface2: '#30203a', line: '#463054', text: '#fcf0f7', muted: '#d9bfd7', accent: '#c13d7e', accentText: '#ffffff', ring: '#ffa3cf', w0: '#35172c', w1: '#b53976', w2: '#6a2245' },
  // Spéciaux
  theme_minuit: { bg: '#000000', surface: '#0c0c10', surface2: '#17171f', line: '#26262f', text: '#f4f4f8', muted: '#c6c6d2', accent: '#6f4ef2', accentText: '#ffffff', ring: '#b9a6ff', w0: '#140e2c', w1: '#6849e3', w2: '#3d2b85' },
  theme_neon: { bg: '#0d0518', surface: '#170a2a', surface2: '#241040', line: '#3a1a63', text: '#f6efff', muted: '#cec0e3', accent: '#d61c78', accentText: '#ffffff', ring: '#3df5ff', w0: '#310929', w1: '#d61c78', w2: '#760f42' },
  theme_or: { bg: '#0e0c08', surface: '#1a160e', surface2: '#282114', line: '#3d321c', text: '#fbf6ea', muted: '#ede7da', accent: '#d8a93c', accentText: '#1a1208', ring: '#f0c46c', w0: '#322811', w1: '#7c6123', w2: '#775d21' },
  // Fonds premium (étape 134) : des couleurs vives sous le verre.
  theme_aurore: { bg: '#0b1a24', surface: '#1a2831', surface2: '#28353e', line: '#3c4850', text: '#f4f4fa', muted: '#d0d3ea', accent: '#6a3df0', accentText: '#ffffff', ring: '#1fd1a5', w0: '#0e3537', w1: '#13775f', w2: '#6a3df0' },
  theme_lave: { bg: '#1a0806', surface: '#281715', surface2: '#352624', line: '#483938', text: '#f4f4fa', muted: '#d0d3ea', accent: '#b0141f', accentText: '#ffffff', ring: '#ff5a1f', w0: '#3c140a', w1: '#bb4217', w2: '#8a0f1a' },
  theme_glacier: { bg: '#0a1626', surface: '#192433', surface2: '#273240', line: '#3b4551', text: '#f4f4fa', muted: '#d0d3ea', accent: '#2a6fd6', accentText: '#ffffff', ring: '#7fd8ff', w0: '#1c3347', w1: '#406e81', w2: '#2768c9' },
  theme_amethyste: { bg: '#160a26', surface: '#241933', surface2: '#322740', line: '#453b51', text: '#f4f4fa', muted: '#d0d3ea', accent: '#7a2fd0', accentText: '#ffffff', ring: '#b45cff', w0: '#2e1647', w1: '#8c47c7', w2: '#5a1fa0' },
  theme_emeraude: { bg: '#06140e', surface: '#15221c', surface2: '#24302b', line: '#38433e', text: '#f4f4fa', muted: '#d0d3ea', accent: '#0f7a4c', accentText: '#ffffff', ring: '#1fbf6a', w0: '#0a2e1c', w1: '#157c45', w2: '#0c5a3a' },
  theme_holo: { bg: '#1a1030', surface: '#281e3c', surface2: '#352d49', line: '#484059', text: '#f4f4fa', muted: '#d0d3ea', accent: '#b04993', accentText: '#ffffff', ring: '#ff6ad5', w0: '#3c1e49', w1: '#a5458a', w2: '#1d7579' },
  theme_champagne: { bg: '#1a120c', surface: '#28201b', surface2: '#352e29', line: '#48413d', text: '#f4f4fa', muted: '#d0d3ea', accent: '#89703e', accentText: '#ffffff', ring: '#f0c46c', w0: '#3a2d1a', w1: '#796337', w2: '#945866' },
  theme_cosmos: { bg: '#070818', surface: '#161726', surface2: '#252634', line: '#393946', text: '#f4f4fa', muted: '#d0d3ea', accent: '#3b2bff', accentText: '#ffffff', ring: '#6153ff', w0: '#0f0d3b', w1: '#3b2bff', w2: '#c73078' },
};

// --surface-2 et --line restent translucides (verre) : un fond ne les touche pas.
const THEME_VARS = { bg: ['--bg', '--ink'], surface: ['--surface'], w0: ['--w0'], w1: ['--w1'], w2: ['--w2'], text: ['--text'], muted: ['--muted'], accent: ['--accent'], accentText: ['--accent-text'], ring: ['--ring', '--blue'] };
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
  if (meta) meta.setAttribute('content', THEMES[id] ? THEMES[id].bg : '#10131a');
}

// Aperçu dans la boutique : un mini écran avec le fond d'écran flou et une carte en verre.
function themeSwatch(id, label = '') {
  const t = THEMES[id];
  if (!t) return '';
  const wall = `radial-gradient(70% 45% at 25% 15%, ${t.w1}, transparent 75%), radial-gradient(65% 45% at 85% 70%, ${t.w2}, transparent 75%), ${t.w0}`;
  return `<div class="theme-swatch" role="img" aria-label="${label}" style="background:${wall}">`
    + `<span class="theme-sw-card"><span class="theme-sw-ring" style="border-color:${t.ring}"></span>`
    + `<span class="theme-sw-lines"><span style="background:${t.text}"></span><span style="background:${t.muted}"></span></span></span>`
    + `<span class="theme-sw-btn" style="background:${t.accent};color:${t.accentText}">Go</span></div>`;
}

if (typeof document !== 'undefined' && typeof loadChests === 'function') applyTheme(loadChests().theme);
