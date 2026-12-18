const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'mat.js', 'cards.js'];
const C = () => loadScripts(FILES, ['techniqueCards', 'cardRarity', 'cardFamily', 'cardEvents', 'cardCelebrations', 'CARD_RARITIES']);
const mat = (date, notes) => ({ id: date + notes, date, startedAt: Date.parse(date), minutes: 60, type: 'cours', notes });

test('rareté selon le nombre d\'entraînements où la technique est notée', () => {
  const { cardRarity } = C();
  assert.strictEqual(cardRarity(1).id, 'commune');
  assert.strictEqual(cardRarity(2).id, 'commune');
  assert.strictEqual(cardRarity(3).id, 'rare');
  assert.strictEqual(cardRarity(6).id, 'epique');
  assert.strictEqual(cardRarity(10).id, 'legendaire');
  assert.strictEqual(cardRarity(50).id, 'legendaire');
});

test('famille devinée d\'après le nom, sans accents ni majuscules', () => {
  const { cardFamily } = C();
  assert.strictEqual(cardFamily('Kimura').id, 'soumission');
  assert.strictEqual(cardFamily('Étranglement en croix').id, 'soumission');
  assert.strictEqual(cardFamily('Passage toreando').id, 'passage');
  assert.strictEqual(cardFamily('Balayage ciseaux').id, 'balayage');
  assert.strictEqual(cardFamily('Garde De la Riva').id, 'garde');
  assert.strictEqual(cardFamily('Single leg').id, 'projection');
  assert.strictEqual(cardFamily('Prise de dos').id, 'controle');
  assert.strictEqual(cardFamily('Sortie de montée').id, 'sortie');
  assert.strictEqual(cardFamily('Truc bizarre').id, 'technique');
});

test('cartes : une par technique, avec la prochaine rareté à atteindre', () => {
  const { techniqueCards } = C();
  const cards = techniqueCards([mat('2026-12-01', 'Kimura, triangle'), mat('2026-12-03', 'kimura'), mat('2026-12-05', 'Kimura')]);
  const k = cards.find((c) => c.key === 'kimura');
  assert.strictEqual(k.count, 3);
  assert.strictEqual(k.rarity.id, 'rare');
  assert.strictEqual([k.next.label, k.next.remaining].join(), 'Épique,3');
  const t = cards.find((c) => c.key === 'triangle');
  assert.strictEqual(t.rarity.id, 'commune');
  assert.strictEqual(t.next.remaining, 2);
  const top = techniqueCards(Array.from({ length: 10 }, (_, i) => mat(`2026-11-${String(i + 1).padStart(2, '0')}`, 'Armbar')))[0];
  assert.strictEqual(top.rarity.id, 'legendaire');
  assert.strictEqual(top.next, null);
});

test('à fêter après un entraînement : nouvelles cartes et cartes qui montent de rareté', () => {
  const { techniqueCards, cardEvents } = C();
  const before = [mat('2026-12-01', 'Kimura'), mat('2026-12-02', 'Kimura')];
  const after = [...before, mat('2026-12-03', 'Kimura, Triangle')];
  const ev = cardEvents(techniqueCards(before), techniqueCards(after));
  assert.strictEqual(ev.map((e) => `${e.type}:${e.card.key}`).sort().join(), 'new:triangle,up:kimura');
  assert.strictEqual(cardEvents(techniqueCards(after), techniqueCards(after)).length, 0);
});

test('fêtes de cartes : une seule fenêtre, les nouvelles cartes regroupées, les montées de rareté nommées', () => {
  const { techniqueCards, cardEvents, cardCelebrations } = C();
  const before = [mat('2026-12-01', 'Kimura'), mat('2026-12-02', 'Kimura')];
  const one = cardCelebrations(cardEvents(techniqueCards(before), techniqueCards([...before, mat('2026-12-03', 'Kimura, Triangle')])));
  assert.strictEqual(one.length, 2);
  assert.strictEqual(one[0].kind, 'card');
  assert.strictEqual(one[0].title, 'Carte Rare\u00a0!');
  assert.match(one[0].text, /Kimura/);
  assert.strictEqual(one[1].title, 'Nouvelle carte\u00a0!');
  assert.match(one[1].text, /Triangle/);
  assert.match(one[1].text, /Soumission/);
  const many = cardCelebrations(cardEvents([], techniqueCards([mat('2026-12-03', 'Kimura, Triangle, Armbar')])));
  assert.strictEqual(many.length, 1);
  assert.strictEqual(many[0].title, '3 nouvelles cartes\u00a0!');
  assert.strictEqual(cardCelebrations([]).length, 0);
});
