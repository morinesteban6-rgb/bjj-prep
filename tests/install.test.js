const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

test('installation : quelle aide montrer', () => {
  const { installMode } = loadScripts(['install.js'], ['installMode']);
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Version/17.2 Mobile/15E148 Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.2 Safari/605.1.15';
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
  assert.strictEqual(installMode({ ua: iphone, standalone: true }), 'installed');
  assert.strictEqual(installMode({ ua: iphone }), 'ios');
  assert.strictEqual(installMode({ ua: ipad, touch: 5 }), 'ios', 'iPad se présente comme un Mac');
  assert.strictEqual(installMode({ ua: ipad, touch: 0 }), 'other', 'vrai Mac');
  assert.strictEqual(installMode({ ua: android, prompt: true }), 'prompt');
  assert.strictEqual(installMode({ ua: android }), 'other');
});
