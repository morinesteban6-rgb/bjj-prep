'use strict';

/*
  Icônes de l'appli, dessinées pour BJJ Prep (pas de bibliothèque).
  Grille 24 × 24, un seul trait épais à bouts ronds : c'est la « main » de l'appli.
  Dans le HTML : un <span class="ico"> avec l'attribut data-icon, rempli par hydrateIcons().
  Dans le JS : icon(nom) renvoie l'élément <svg>.
*/

const ICONS = {
  // Onglets
  accueil: '<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5.5h4V20"/>',
  nutrition: '<path d="M12 7.5c-1.2-1.3-3-1.8-4.6-1.2C5 7.2 4.3 10 5 13c.8 3.6 3.2 7.2 5.4 7.2.7 0 1-.4 1.6-.4s.9.4 1.6.4c2.2 0 4.6-3.6 5.4-7.2.7-3-.1-5.8-2.4-6.7-1.6-.6-3.4-.1-4.6 1.2z"/><path d="M12 7.5c0-2 .8-3.6 2.6-4.5"/>',
  perso: '<circle cx="12" cy="8.5" r="4.5"/><path d="M4 21c.6-4.3 3.9-7 8-7s7.4 2.7 8 7"/>',
  seance: '<path d="M8.5 9V7.5a3.5 3.5 0 0 1 7 0V9"/><circle cx="12" cy="15" r="6"/>',
  historique: '<path d="M4 4v16h16"/><path d="M7.5 15l3.5-4 3 2.5 5-6"/>',
  profil: '<path d="M2 6.5h7.5M14.5 6.5H22M2 10.5h7.5M14.5 10.5H22"/><rect x="9.5" y="4.5" width="5" height="8" rx="1"/><path d="M10.5 12.5L7.5 20.5l3 .5 1.5-5.5M13.5 12.5l3 8-3 .5-1.5-5.5"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8"/><path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  like: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  amis: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><circle cx="17" cy="8.5" r="2.8"/><path d="M16.8 13.5c2.8.2 4.7 2.6 4.7 5.5"/>',
  reglages: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',

  // Tatami et progression
  kimono: '<path d="M8 3.5L3 8l2.5 3L8 9v11.5h8V9l2.5 2 2.5-3-5-4.5"/><path d="M8 3.5l4 6.5 4-6.5M12 10l-2.5 3"/><path d="M8 15h8"/>',
  flamme: '<path d="M12 3c.8 3.6 5 5.2 5 10a5 5 0 0 1-10 0c0-2.6 1.4-3.6 2.4-5.2.5 1.5 1.4 2.2 2.6 2.4C11 7.6 11.6 5.2 12 3z"/>',
  monde: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5M12 3.5C9.4 5.9 8.2 8.7 8.2 12s1.2 6.1 3.8 8.5"/>',
  photo: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M8.5 6l1.5-2.5h4L15.5 6"/><circle cx="12" cy="13" r="3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  poubelle: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  points: '<circle cx="12" cy="5.5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="18.5" r="1.4" fill="currentColor"/>',
  drapeau: '<path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11"/>',
  coffre: '<path d="M3.5 10.5V8.5a4.5 4.5 0 0 1 4.5-4.5h8a4.5 4.5 0 0 1 4.5 4.5v2"/><rect x="3.5" y="10.5" width="17" height="9.5" rx="1"/><rect x="10" y="9" width="4" height="5" rx="1"/>',
  medaille: '<path d="M7 3l3.5 7M17 3l-3.5 7"/><circle cx="12" cy="15" r="5.5"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>',
  cadenas: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  record: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5A2.5 2.5 0 0 0 7 9.5M17 6h2.5A2.5 2.5 0 0 1 17 9.5"/><path d="M12 14v4M8 20.5h8"/>',
  force: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  fete: '<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="2.5"/>',

  // Actions
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  retour: '<path d="M15 5l-7 7 7 7"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  passer: '<path d="M5.5 6l8 6-8 6z" fill="currentColor"/><path d="M18 6v12"/>',
  suivant: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  melange: '<path d="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3"/><path d="M18 5l2 2-2 2M18 15l2 2-2 2"/>',
  repeter: '<path d="M4.5 11A7.5 7.5 0 0 1 18 7M19.5 3.5V7.5h-4M19.5 13A7.5 7.5 0 0 1 6 17M4.5 20.5v-4h4"/>',
  alterner: '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  chrono: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3h4M18 6.5l1.5-1.5"/>',
  sauvegarde: '<rect x="3" y="4" width="18" height="5" rx="1.2"/><path d="M5 9v11h14V9M10 13h4"/>',
  export: '<path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5"/>',
  import: '<path d="M12 4v11M7 10l5 5 5-5M4 15v5h16v-5"/>',
  bibliotheque: '<path d="M5 4v15M9 4v15M13.5 5.5l4 13.5M3 20.5h18"/>',

  // Messages
  attention: '<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  blessure: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M10.6 10.6h.1M13.4 13.4h.1M13.4 10.6h.1M10.6 13.4h.1"/>',
  interdit: '<circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/>',
  stats: '<path d="M5 20v-6M12 20V9M19 20V4"/>',

  // Catégories d'exercices
  mobilite: '<path d="M4 20V5M4 20l14-8"/><path d="M4 10.5a9.5 9.5 0 0 1 8.3 5.2"/>',
  jambes: '<path d="M8 3.5l7 7.5-4 8.5h6"/>',
  poussee: '<path d="M20 4v16M4 12h11M11 8l4 4-4 4"/>',
  tirage: '<path d="M4 4v16M20 12H9M13 8l-4 4 4 4"/>',
  gainage: '<rect x="6" y="3.5" width="12" height="17" rx="4"/><path d="M6 12h12M12 3.5v17"/>',
  grip: '<path d="M3 6h18"/><path d="M7 6v5a5 5 0 0 0 10 0V6M10.3 6v5.5M13.7 6v5.5"/>',
  puissance: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  cardio: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
};

const ICON_SVG_NS = 'http://www.w3.org/2000/svg';

// Icône sous forme d'élément <svg>. Un nom inconnu donne un <svg> vide, sans erreur.
function icon(name, cls) {
  const svg = document.createElementNS(ICON_SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
  svg.innerHTML = ICONS[name] || '';
  return svg;
}

// Remplit chaque élément [data-icon] encore vide.
function hydrateIcons(root) {
  for (const holder of root.querySelectorAll('[data-icon]')) {
    if (!holder.querySelector('svg')) holder.prepend(icon(holder.dataset.icon));
  }
}

// Remplace le contenu d'un élément par une icône suivie d'un texte.
function setIconText(elm, name, text) {
  const holder = document.createElement('span');
  holder.className = 'ico';
  holder.append(icon(name));
  elm.replaceChildren(holder, document.createTextNode(text));
  return elm;
}

// Nouvel'élément « icône + texte ».
function iconEl(tag, cls, name, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return setIconText(e, name, text);
}
