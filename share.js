'use strict';

/* « Partager ma semaine » : une image faite dans le téléphone, envoyée par le menu de partage. */

const beltText = (b) => `${b.beltLabel}${b.stripes ? ` · ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}` : ''}`;

// Ce que montre l'image : la semaine en cours (du lundi à aujourd'hui).
function shareWeekData(state, history, mats, today) {
  const wk = weekKey(today);
  const w = weekActivity(wk, history, mats, []);
  const monday = mondayOf(today);
  const t = matStats(w.mats);
  return {
    weekLabel: `Semaine du ${monday.getDate()} ${MONTHS[monday.getMonth()]}`,
    belt: beltText(state.belt),
    beltKey: state.belt.belt,
    stripes: state.belt.stripes,
    streak: state.streak.current,
    preps: w.history.length,
    mats: w.mats.length,
    matMinutes: t.minutes,
    rounds: t.rounds,
    subsFor: t.subsFor,
  };
}

const SHARE_W = 1080;
const SHARE_H = 1350;

function drawShareImage(canvas, d) {
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const c = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  const display = (size, weight = 800) => `${weight} ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const text = (size, weight = 600) => `${weight} ${size}px "Barlow", system-ui, sans-serif`;
  const M = 90;

  c.fillStyle = v('--bg');
  c.fillRect(0, 0, SHARE_W, SHARE_H);
  c.textBaseline = 'alphabetic';

  // En-tête
  c.fillStyle = v('--bone');
  c.font = display(44, 700);
  c.fillText('BJJ PREP', M, 120);
  c.fillStyle = v('--accent');
  c.fillRect(M, 140, 120, 12);
  c.fillStyle = v('--text');
  c.font = display(130);
  c.fillText(trad('MA SEMAINE'), M, 300);
  c.fillStyle = v('--muted');
  c.font = text(46, 400);
  c.fillText(trad(d.weekLabel), M, 370);

  // Ceinture : bande de couleur, partie noire à barrettes au bout
  const bx = M, by = 430, bw = SHARE_W - 2 * M, bh = 110;
  c.fillStyle = v('--surface-2');
  c.fillRect(bx - 24, by - 24, bw + 48, bh + 48);
  c.fillStyle = v('--belt-' + d.beltKey) || v('--belt-blanche');
  c.fillRect(bx, by, bw, bh);
  const tipW = 260, tipX = bx + bw - tipW - 80;
  c.fillStyle = d.beltKey === 'noire' ? v('--accent') : v('--belt-noire');
  c.fillRect(tipX, by, tipW, bh);
  c.strokeStyle = v('--line');
  c.lineWidth = 4;
  c.strokeRect(tipX + 2, by + 2, tipW - 4, bh - 4);
  c.fillStyle = v('--belt-blanche');
  for (let i = 0; i < d.stripes; i++) c.fillRect(tipX + 30 + i * 55, by, 22, bh);
  c.fillStyle = v('--text');
  c.font = display(70);
  c.fillText(trad(d.belt).toUpperCase(), M, 640);

  // Chiffres de la semaine, 2 × 2
  const figures = [
    [String(d.preps), d.preps > 1 ? 'séances de prépa' : 'séance de prépa'],
    [String(d.mats), d.mats > 1 ? 'entraînements de JJB' : 'entraînement de JJB'],
    [fmtMinutes(d.matMinutes), 'sur le tatami'],
    [String(d.rounds), d.rounds > 1 ? 'rounds' : 'round'],
  ];
  figures.forEach(([value, label], i) => {
    const x = M + (i % 2) * 460;
    const y = 840 + Math.floor(i / 2) * 230;
    c.fillStyle = v('--text');
    c.font = display(140);
    c.fillText(trad(value), x, y);
    c.fillStyle = v('--muted');
    c.font = text(40, 400);
    c.fillText(trad(label), x, y + 56);
  });

  // Série
  c.fillStyle = v('--accent');
  c.fillRect(M, 1190, 12, 70);
  c.fillStyle = v('--text');
  c.font = display(60, 700);
  c.fillText(trad(`${d.streak} semaine${d.streak > 1 ? 's' : ''} d'affilée`), M + 36, 1248);
}

async function shareWeek() {
  try { await document.fonts.load(`800 100px "Barlow Condensed"`); await document.fonts.load(`400 40px "Barlow"`); } catch { /* police par défaut */ }
  const today = new Date();
  const history = loadHistory();
  const mats = loadMats();
  const data = shareWeekData(gameState(settings, history, mats, today, loadWeights()), history, mats, today);
  const canvas = document.createElement('canvas');
  drawShareImage(canvas, data);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) { toast('Image impossible à créer'); return; }
  const name = `bjj-prep-semaine-${dateKey(today)}.png`;
  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: trad('Ma semaine BJJ Prep') });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
