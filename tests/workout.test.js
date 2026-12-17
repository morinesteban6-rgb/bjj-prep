const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

test('chrono de séance : temps écoulé lisible', () => {
  const { elapsedText } = loadScripts(['settings.js', 'workout.js'], ['elapsedText']);
  assert.strictEqual(elapsedText(0), '0:00');
  assert.strictEqual(elapsedText(65_400), '1:05');
  assert.strictEqual(elapsedText(59 * 60_000 + 59_999), '59:59');
  assert.strictEqual(elapsedText(3_723_000), '1:02:03');
  assert.strictEqual(elapsedText(-5000), '0:00');
});
